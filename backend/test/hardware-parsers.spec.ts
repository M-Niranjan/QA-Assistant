import { parseLscpuJson } from '../src/hardware/parsers/cpu.parser';
import {
  evaluateRamUpgrade,
  parseDmidecodeMemory,
  parseFreeBytes,
  parseProcMeminfo,
} from '../src/hardware/parsers/memory.parser';
import { parseLsblkJson } from '../src/hardware/parsers/storage.parser';
import { parseLspciGpuOutput } from '../src/hardware/parsers/gpu.parser';
import { parseSysfsBattery } from '../src/hardware/parsers/battery.parser';
import { parseSensorsJson } from '../src/hardware/parsers/thermal.parser';

describe('Hardware Parsers', () => {
  it('parses lscpu -J output accurately including caches and core topology', () => {
    const fixture = JSON.stringify({
      lscpu: [
        { field: 'Architecture:', data: 'x86_64' },
        { field: 'CPU(s):', data: '16' },
        { field: 'Thread(s) per core:', data: '2' },
        { field: 'Core(s) per socket:', data: '8' },
        { field: 'Socket(s):', data: '1' },
        { field: 'Vendor ID:', data: 'AuthenticAMD' },
        { field: 'Model name:', data: 'AMD Ryzen 7 PRO 7840U' },
        { field: 'CPU max MHz:', data: '5132.0000' },
        { field: 'CPU min MHz:', data: '400.0000' },
        { field: 'Virtualization:', data: 'AMD-V' },
        { field: 'L1d cache:', data: '256 KiB (8 instances)' },
        { field: 'L2 cache:', data: '8 MiB (8 instances)' },
        { field: 'L3 cache:', data: '16 MiB (1 instance)' },
        { field: 'Flags:', data: 'fpu vme de avx2' },
      ],
    });

    const parsed = parseLscpuJson(fixture);
    expect(parsed).not.toBeNull();
    expect(parsed?.physicalCores).toBe(8);
    expect(parsed?.logicalThreads).toBe(16);
    expect(parsed?.l1dKb).toBe(256);
    expect(parsed?.l2Kb).toBe(8192);
    expect(parsed?.l3Kb).toBe(16384);
    expect(parsed?.flags).toEqual(['fpu', 'vme', 'de', 'avx2']);
  });

  it('parses /proc/meminfo and free -b consistently', () => {
    const meminfo = `
MemTotal:       16384000 kB
MemFree:         2048000 kB
MemAvailable:    8192000 kB
Cached:          4096000 kB
SwapTotal:       4096000 kB
SwapFree:        4000000 kB
`;
    const parsedProc = parseProcMeminfo(meminfo);
    expect(parsedProc.totalBytes).toBe(16384000 * 1024);
    expect(parsedProc.availableBytes).toBe(8192000 * 1024);

    const freeOut = `
               total        used        free      shared  buff/cache   available
Mem:     16777216000  6000000000  2000000000   100000000  8777216000  9500000000
Swap:     4194304000   100000000  4094304000
`;
    const parsedFree = parseFreeBytes(freeOut);
    expect(parsedFree?.totalBytes).toBe(16777216000);
    expect(parsedFree?.availableBytes).toBe(9500000000);
    expect(parsedFree?.swapUsedBytes).toBe(100000000);
  });

  it('parses dmidecode memory and evaluates RAM upgradeability conservatively', () => {
    const dmiFixture = `
Handle 0x0010, DMI type 16, 23 bytes
Physical Memory Array
\tLocation: System Board Or Motherboard
\tError Correction Type: None
\tMaximum Capacity: 64 GB
\tNumber Of Devices: 2

Handle 0x0011, DMI type 17, 92 bytes
Memory Device
\tTotal Width: 64 bits
\tData Width: 64 bits
\tSize: 16 GB
\tForm Factor: SODIMM
\tLocator: DIMM 0
\tType: DDR5
\tSpeed: 5600 MT/s
\tManufacturer: SK Hynix
\tPart Number: HMCG78MEBSA095N

Handle 0x0012, DMI type 17, 92 bytes
Memory Device
\tSize: No Module Installed
\tForm Factor: SODIMM
\tLocator: DIMM 1
`;
    const parsed = parseDmidecodeMemory(dmiFixture);
    expect(parsed.numberOfSlots).toBe(2);
    expect(parsed.arrayMaxCapacityBytes).toBe(64 * 1024 ** 3);
    expect(parsed.modules).toHaveLength(2);
    expect(parsed.modules[0].populated).toBe(true);
    expect(parsed.modules[1].populated).toBe(false);

    const upgrade = evaluateRamUpgrade({
      installedBytes: { value: 16 * 1024 ** 3, state: 'verified', source: 'free -b' },
      maxCapacityBytes: { value: parsed.arrayMaxCapacityBytes, state: 'verified', source: 'dmidecode' },
      totalSlots: { value: 2, state: 'verified', source: 'dmidecode' },
      occupiedSlots: { value: 1, state: 'verified', source: 'dmidecode' },
      availableSlots: { value: 1, state: 'verified', source: 'dmidecode' },
      modules: parsed.modules,
      permissionRequired: false,
      evidence: [],
      inspectedAt: new Date().toISOString(),
    });

    expect(upgrade.upgradePossible).toBe('yes');
    expect(upgrade.isLikelySoldered).toBe(false);
    expect(upgrade.limitations[0]).toContain('does not guarantee OEM BIOS support');
  });

  it('detects soldered RAM and permission-required SMBIOS cleanly', () => {
    const soldered = evaluateRamUpgrade({
      installedBytes: { value: 16 * 1024 ** 3, state: 'verified', source: 'free -b' },
      maxCapacityBytes: { value: 16 * 1024 ** 3, state: 'verified', source: 'dmidecode' },
      totalSlots: { value: 1, state: 'verified', source: 'dmidecode' },
      occupiedSlots: { value: 1, state: 'verified', source: 'dmidecode' },
      availableSlots: { value: 0, state: 'verified', source: 'dmidecode' },
      modules: [
        {
          locator: 'Controller0-ChannelA',
          bankLocator: null,
          populated: true,
          sizeBytes: 16 * 1024 ** 3,
          type: 'LPDDR5',
          speedMtPerSec: 6400,
          configuredSpeedMtPerSec: 6400,
          formFactor: 'Row of Chips',
          manufacturer: 'Micron',
          partNumber: null,
          state: 'verified',
        },
      ],
      permissionRequired: false,
      evidence: [],
      inspectedAt: new Date().toISOString(),
    });
    expect(soldered.upgradePossible).toBe('no');
    expect(soldered.isLikelySoldered).toBe(true);

    const permDenied = evaluateRamUpgrade({
      installedBytes: { value: 16 * 1024 ** 3, state: 'verified', source: 'free -b' },
      maxCapacityBytes: { value: null, state: 'permission_required', source: 'dmidecode' },
      totalSlots: { value: null, state: 'permission_required', source: 'dmidecode' },
      occupiedSlots: { value: null, state: 'permission_required', source: 'dmidecode' },
      availableSlots: { value: null, state: 'permission_required', source: 'dmidecode' },
      modules: [],
      permissionRequired: true,
      evidence: [],
      inspectedAt: new Date().toISOString(),
    });
    expect(permDenied.upgradePossible).toBe('permission_required');
  });

  it('parses lsblk, lspci, battery sysfs, and sensors JSON', () => {
    const lsblk = JSON.stringify({
      blockdevices: [
        { name: 'loop0', type: 'loop', size: 1000 },
        {
          name: 'nvme0n1',
          type: 'disk',
          size: 1000204886016,
          model: 'Samsung SSD 980 PRO',
          tran: 'nvme',
          rota: false,
          children: [
            {
              name: 'nvme0n1p1',
              type: 'part',
              size: 999000000000,
              mountpoint: '/',
              fstype: 'ext4',
              fsavail: 500000000000,
              fsused: 450000000000,
              'fsuse%': '47%',
            },
          ],
        },
      ],
    });
    const disks = parseLsblkJson(lsblk);
    expect(disks).toHaveLength(1);
    expect(disks[0].isNvme).toBe(true);
    expect(disks[0].partitions[0].usePercent).toBe(47);

    const lspci = `00:02.0 VGA compatible controller [0300]: Intel Corporation Raptor Lake-P [Iris Xe Graphics] [8086:a7a0] (rev 04)\n\tKernel driver in use: i915\n01:00.0 3D controller [0302]: NVIDIA Corporation GA107M [GeForce RTX 3050 Mobile] [10de:25a0] (rev a1)\n\tKernel driver in use: nvidia`;
    const gpus = parseLspciGpuOutput(lspci);
    expect(gpus).toHaveLength(2);
    expect(gpus[0].deviceType).toBe('integrated');
    expect(gpus[1].deviceType).toBe('dedicated');
    expect(gpus[1].driver).toBe('nvidia');

    const bat = parseSysfsBattery({
      capacity: '84',
      status: 'Discharging',
      energyFullDesign: '52500000',
      energyFull: '47250000',
      cycleCount: '42',
      acOnline: '0',
    });
    expect(bat.percent).toBe(84);
    expect(bat.healthPercent).toBe(90);
    expect(bat.acConnected).toBe(false);

    const sensors = parseSensorsJson(
      JSON.stringify({
        'coretemp-isa-0000': {
          'Package id 0': { temp1_input: 52.5, temp1_max: 85.0, temp1_crit: 100.0 },
        },
      }),
    );
    expect(sensors).toHaveLength(1);
    expect(sensors[0].currentCelsius).toBe(52.5);
  });
});
