export type OperatingMode = 'live' | 'demo';

export type ThemeMode = 'dark' | 'light' | 'system';

export type AccentColor = 'theme' | 'violet' | 'blue' | 'indigo' | 'cyan' | 'emerald';

export type DataState =
  | 'verified'
  | 'estimated'
  | 'unavailable'
  | 'permission_required'
  | 'unsupported'
  | 'stale';

export interface InspectionEvidence {
  source: string;
  command?: string;
  state: DataState;
  collectedAt: string;
  note?: string;
}

export interface TrackedValue<T> {
  value: T | null;
  state: DataState;
  source: string;
  reason?: string;
}

export interface CpuInfo {
  manufacturer: TrackedValue<string>;
  brand: TrackedValue<string>;
  architecture: TrackedValue<string>;
  physicalCores: TrackedValue<number>;
  logicalThreads: TrackedValue<number>;
  baseSpeedGhz: TrackedValue<number>;
  maxSpeedGhz: TrackedValue<number>;
  minSpeedGhz: TrackedValue<number>;
  l1dCacheKb: TrackedValue<number>;
  l1iCacheKb: TrackedValue<number>;
  l2CacheKb: TrackedValue<number>;
  l3CacheKb: TrackedValue<number>;
  virtualization: TrackedValue<string>;
  flags: string[];
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface CpuCoreLoad {
  core: number;
  loadPercent: number;
}

export interface CpuUsage {
  currentLoadPercent: TrackedValue<number>;
  userLoadPercent: TrackedValue<number>;
  systemLoadPercent: TrackedValue<number>;
  idlePercent: TrackedValue<number>;
  currentSpeedGhz: TrackedValue<number>;
  loadAverage1m: TrackedValue<number>;
  loadAverage5m: TrackedValue<number>;
  loadAverage15m: TrackedValue<number>;
  perCore: CpuCoreLoad[];
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface MemoryInfo {
  totalBytes: TrackedValue<number>;
  availableBytes: TrackedValue<number>;
  usedBytes: TrackedValue<number>;
  freeBytes: TrackedValue<number>;
  cachedBytes: TrackedValue<number>;
  swapTotalBytes: TrackedValue<number>;
  swapUsedBytes: TrackedValue<number>;
  utilizationPercent: TrackedValue<number>;
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface MemorySlotModule {
  locator: string;
  bankLocator: string | null;
  populated: boolean;
  sizeBytes: number | null;
  type: string | null;
  speedMtPerSec: number | null;
  configuredSpeedMtPerSec: number | null;
  formFactor: string | null;
  manufacturer: string | null;
  partNumber: string | null;
  state: DataState;
}

export interface MemorySlotsInfo {
  totalSlots: TrackedValue<number>;
  occupiedSlots: TrackedValue<number>;
  availableSlots: TrackedValue<number>;
  maxCapacityBytes: TrackedValue<number>;
  errorCorrection: TrackedValue<string>;
  modules: MemorySlotModule[];
  permissionRequired: boolean;
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface RamUpgradeInfo {
  upgradePossible: 'yes' | 'no' | 'uncertain' | 'permission_required';
  confidence: 'high' | 'medium' | 'low';
  installedBytes: TrackedValue<number>;
  maxSupportedBytes: TrackedValue<number>;
  totalSlots: TrackedValue<number>;
  occupiedSlots: TrackedValue<number>;
  availableSlots: TrackedValue<number>;
  detectedMemoryType: TrackedValue<string>;
  detectedFormFactor: TrackedValue<string>;
  isLikelySoldered: boolean | null;
  summary: string;
  limitations: string[];
  recommendations: string[];
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface StoragePartition {
  name: string;
  mountPoint: string | null;
  fsType: string | null;
  sizeBytes: number | null;
  usedBytes: number | null;
  availableBytes: number | null;
  usePercent: number | null;
}

export interface StorageDevice {
  name: string;
  devicePath: string;
  model: string | null;
  vendor: string | null;
  mediaType: 'SSD' | 'HDD' | 'NVMe' | 'Unknown';
  interfaceType: 'NVMe' | 'SATA' | 'USB' | 'MMC' | 'VirtIO' | 'Unknown';
  isNvme: boolean;
  isRotational: boolean | null;
  sizeBytes: number | null;
  partitions: StoragePartition[];
  state: DataState;
}

export interface StorageInfo {
  devices: StorageDevice[];
  totalCapacityBytes: TrackedValue<number>;
  totalAvailableBytes: TrackedValue<number>;
  totalUsedBytes: TrackedValue<number>;
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface StorageHealthDevice {
  device: string;
  status: 'healthy' | 'warning' | 'critical' | 'unavailable' | 'permission_required' | 'unsupported';
  state: DataState;
  temperatureCelsius: number | null;
  wearLevelPercent: number | null;
  notes: string;
}

export interface StorageHealthInfo {
  supported: boolean;
  devices: StorageHealthDevice[];
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface GpuDevice {
  id: string;
  vendor: string;
  model: string;
  bus: string | null;
  pciId: string | null;
  deviceType: 'integrated' | 'dedicated' | 'virtual' | 'unknown';
  driver: string | null;
  vramTotalMb: TrackedValue<number>;
  utilizationPercent: TrackedValue<number>;
  temperatureCelsius: TrackedValue<number>;
  state: DataState;
}

export interface GpuInfo {
  devices: GpuDevice[];
  primaryGpu: string | null;
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface BatteryInfo {
  hasBattery: boolean;
  state: DataState;
  percent: TrackedValue<number>;
  status: TrackedValue<'charging' | 'discharging' | 'full' | 'not_charging' | 'unknown'>;
  acConnected: TrackedValue<boolean>;
  designCapacityWh: TrackedValue<number>;
  fullChargeCapacityWh: TrackedValue<number>;
  healthPercent: TrackedValue<number>;
  cycleCount: TrackedValue<number>;
  voltageVolts: TrackedValue<number>;
  powerWatts: TrackedValue<number>;
  timeRemainingMinutes: TrackedValue<number>;
  manufacturer: TrackedValue<string>;
  technology: TrackedValue<string>;
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface TemperatureSensor {
  id: string;
  label: string;
  adapter: string;
  currentCelsius: number;
  highCelsius: number | null;
  criticalCelsius: number | null;
  state: DataState;
}

export interface ThermalInfo {
  sensors: TemperatureSensor[];
  cpuPackageCelsius: TrackedValue<number>;
  maxCelsius: TrackedValue<number>;
  state: DataState;
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface MotherboardInfo {
  manufacturer: TrackedValue<string>;
  model: TrackedValue<string>;
  version: TrackedValue<string>;
  biosVendor: TrackedValue<string>;
  biosVersion: TrackedValue<string>;
  biosDate: TrackedValue<string>;
  chassisType: TrackedValue<string>;
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface SystemInfo {
  osPlatform: string;
  distro: TrackedValue<string>;
  release: TrackedValue<string>;
  kernel: TrackedValue<string>;
  arch: string;
  hostname: TrackedValue<string>;
  virtualization: TrackedValue<string>;
  isLinux: boolean;
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface SystemUptime {
  uptimeSeconds: number;
  formattedUptime: string;
  bootTimeIso: string | null;
  evidence: InspectionEvidence[];
  inspectedAt: string;
}

export interface HardwareOverview {
  mode: OperatingMode;
  platform: string;
  isLinux: boolean;
  cpu: CpuInfo;
  cpuUsage: CpuUsage;
  memory: MemoryInfo;
  storage: StorageInfo;
  gpu: GpuInfo;
  battery: BatteryInfo;
  thermal: ThermalInfo;
  system: SystemInfo;
  uptime: SystemUptime;
  inspectedAt: string;
}

export type ToolExecutionStatus =
  | 'success'
  | 'partial'
  | 'permission_required'
  | 'blocked'
  | 'error'
  | 'timeout';

export interface ToolActivityEntry {
  id: string;
  toolName: string;
  reason: string;
  dataSource: string;
  approvedCommand: string;
  status: ToolExecutionStatus;
  durationMs: number;
  timestamp: string;
  sanitizedResultSummary: string;
  rawResult?: unknown;
  errorMessage?: string;
}

export interface DiagnosticCheckItem {
  id: string;
  category: 'utility' | 'permission' | 'hardware' | 'ai' | 'platform';
  name: string;
  status: 'available' | 'missing' | 'permission_required' | 'unsupported' | 'warning' | 'healthy';
  detail: string;
  source: string;
}

export interface DiagnosticReport {
  id: string;
  generatedAt: string;
  durationMs: number;
  platform: string;
  isLinux: boolean;
  ollamaAvailable: boolean;
  checks: DiagnosticCheckItem[];
  availableTools: string[];
  missingUtilities: string[];
  permissionRestrictions: string[];
  unsupportedFeatures: string[];
  summary: string;
}

export interface BackendHealth {
  status: string;
  service: string;
  version: string;
  platform: string;
  isLinux: boolean;
  arch: string;
  uptimeSeconds: number;
  aiProvider?: 'ollama' | 'gemini';
  aiReady?: boolean;
  gemini?: {
    available: boolean;
    defaultModel: string;
  };
  ollama: {
    available: boolean;
    baseUrl: string;
    defaultModel: string;
    modelCount: number;
    error: string | null;
  };
  timestamp: string;
}

export interface OllamaModelInfo {
  name: string;
  sizeBytes: number;
  modifiedAt: string;
  family?: string;
  parameterSize?: string;
  toolCallingRecommended: boolean;
}

export interface OllamaModelsResponse {
  available: boolean;
  baseUrl: string;
  defaultModel: string;
  models: OllamaModelInfo[];
  error?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  mode: OperatingMode;
  model?: string;
  toolActivity?: ToolActivityEntry[];
  error?: string;
  isStreaming?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}
