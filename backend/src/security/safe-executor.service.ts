import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execFile } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import {
  APPROVED_COMMANDS,
  APPROVED_PROC_FILES,
  APPROVED_SYSFS_PREFIXES,
  ApprovedCommandId,
  SENSITIVE_SYSFS_BASENAMES,
} from './command-allowlist';

export interface SafeCommandResult {
  commandId: ApprovedCommandId;
  commandDisplay: string;
  status: 'ok' | 'permission_required' | 'missing' | 'unsupported' | 'timeout' | 'error';
  stdout: string;
  stderr: string;
  durationMs: number;
  errorMessage?: string;
}

export interface SafeFileReadResult {
  status: 'ok' | 'permission_required' | 'missing' | 'blocked' | 'error';
  content: string;
  errorMessage?: string;
}

@Injectable()
export class SafeExecutorService {
  private readonly logger = new Logger(SafeExecutorService.name);
  private readonly maxConcurrent = 4;
  private activeCount = 0;
  private readonly waitQueue: Array<() => void> = [];

  constructor(private readonly configService: ConfigService) {}

  isLinux(): boolean {
    return process.platform === 'linux';
  }

  private async acquireSlot(): Promise<void> {
    if (this.activeCount < this.maxConcurrent) {
      this.activeCount += 1;
      return;
    }
    await new Promise<void>((resolve) => {
      this.waitQueue.push(() => {
        this.activeCount += 1;
        resolve();
      });
    });
  }

  private releaseSlot(): void {
    this.activeCount = Math.max(0, this.activeCount - 1);
    const next = this.waitQueue.shift();
    if (next) {
      next();
    }
  }

  resolveApprovedBinary(commandId: ApprovedCommandId): string | null {
    const spec = APPROVED_COMMANDS[commandId];
    if (!spec) {
      return null;
    }
    for (const candidate of spec.candidatePaths) {
      try {
        fs.accessSync(candidate, fs.constants.X_OK);
        return candidate;
      } catch {
        // Continue checking candidate paths
      }
    }
    return null;
  }

  async executeApprovedCommand(commandId: ApprovedCommandId): Promise<SafeCommandResult> {
    const spec = APPROVED_COMMANDS[commandId];
    const commandDisplay = `${spec.binary} ${spec.args.join(' ')}`.trim();
    const start = Date.now();

    if (!this.isLinux()) {
      return {
        commandId,
        commandDisplay,
        status: 'unsupported',
        stdout: '',
        stderr: '',
        durationMs: Date.now() - start,
        errorMessage: `Linux hardware command '${spec.binary}' is unavailable on ${process.platform}.`,
      };
    }

    const binaryPath = this.resolveApprovedBinary(commandId);
    if (!binaryPath) {
      return {
        commandId,
        commandDisplay,
        status: 'missing',
        stdout: '',
        stderr: '',
        durationMs: Date.now() - start,
        errorMessage: `Approved utility '${spec.binary}' is not installed in standard system paths.`,
      };
    }

    const timeoutMs = this.configService.get<number>('commandTimeoutMs') ?? 5000;
    const maxBuffer = this.configService.get<number>('commandMaxOutputBytes') ?? 262144;

    await this.acquireSlot();
    try {
      const result = await new Promise<SafeCommandResult>((resolve) => {
        execFile(
          binaryPath,
          [...spec.args],
          {
            shell: false,
            timeout: timeoutMs,
            maxBuffer,
            env: {
              PATH: '/usr/sbin:/usr/bin:/sbin:/bin',
              LC_ALL: 'C',
              LANG: 'C',
            },
          },
          (error, stdout, stderr) => {
            const durationMs = Date.now() - start;
            const outStr = this.redactSensitiveTokens(String(stdout ?? ''));
            const errStr = this.redactSensitiveTokens(String(stderr ?? ''));

            if (!error) {
              resolve({
                commandId,
                commandDisplay,
                status: 'ok',
                stdout: outStr,
                stderr: errStr,
                durationMs,
              });
              return;
            }

            const errAny = error as NodeJS.ErrnoException & { killed?: boolean; signal?: string };
            if (errAny.killed || errAny.signal === 'SIGTERM') {
              resolve({
                commandId,
                commandDisplay,
                status: 'timeout',
                stdout: outStr,
                stderr: errStr,
                durationMs,
                errorMessage: `Command timed out after ${timeoutMs}ms.`,
              });
              return;
            }

            const combined = `${errStr} ${error.message}`.toLowerCase();
            if (
              combined.includes('permission denied') ||
              combined.includes('operation not permitted') ||
              combined.includes('/dev/mem') ||
              combined.includes('are you root') ||
              errAny.code === 'EACCES' ||
              errAny.code === 'EPERM'
            ) {
              resolve({
                commandId,
                commandDisplay,
                status: 'permission_required',
                stdout: outStr,
                stderr: errStr,
                durationMs,
                errorMessage: `Elevated privileges required to run '${commandDisplay}'.`,
              });
              return;
            }

            if (errAny.code === 'ENOENT') {
              resolve({
                commandId,
                commandDisplay,
                status: 'missing',
                stdout: '',
                stderr: errStr,
                durationMs,
                errorMessage: `Utility '${spec.binary}' could not be found.`,
              });
              return;
            }

            // Some utilities (like sensors when no sensors exist) exit non-zero gracefully
            resolve({
              commandId,
              commandDisplay,
              status: 'error',
              stdout: outStr,
              stderr: errStr,
              durationMs,
              errorMessage: `Command '${spec.binary}' exited with an error.`,
            });
          },
        );
      });
      return result;
    } finally {
      this.releaseSlot();
    }
  }

  isApprovedSysfsOrProcPath(targetPath: string): boolean {
    if (!targetPath || targetPath.includes('\0') || targetPath.includes('..')) {
      return false;
    }
    const normalized = path.posix.normalize(targetPath);
    if (normalized !== targetPath && normalized !== targetPath.replace(/\/+$/, '')) {
      return false;
    }
    const baseName = path.posix.basename(normalized);
    if (SENSITIVE_SYSFS_BASENAMES.has(baseName)) {
      return false;
    }
    if (APPROVED_PROC_FILES.has(normalized)) {
      return true;
    }
    return APPROVED_SYSFS_PREFIXES.some((prefix) => normalized.startsWith(prefix));
  }

  async readApprovedSystemFile(targetPath: string): Promise<SafeFileReadResult> {
    if (!this.isApprovedSysfsOrProcPath(targetPath)) {
      this.logger.warn(`Blocked unapproved system path read attempt: ${targetPath}`);
      return {
        status: 'blocked',
        content: '',
        errorMessage: 'Access to requested system path is not in the approved allow-list.',
      };
    }

    if (!this.isLinux()) {
      return {
        status: 'missing',
        content: '',
        errorMessage: `System file '${targetPath}' is only available on Linux.`,
      };
    }

    const maxBytes = this.configService.get<number>('commandMaxOutputBytes') ?? 262144;
    try {
      const handle = await fs.promises.open(targetPath, 'r');
      try {
        const buffer = Buffer.alloc(Math.min(maxBytes, 65536));
        const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
        return {
          status: 'ok',
          content: this.redactSensitiveTokens(buffer.subarray(0, bytesRead).toString('utf8')),
        };
      } finally {
        await handle.close();
      }
    } catch (error) {
      const err = error as NodeJS.ErrnoException;
      if (err.code === 'ENOENT' || err.code === 'ENODEV' || err.code === 'ENODATA') {
        return { status: 'missing', content: '', errorMessage: 'System attribute not present.' };
      }
      if (err.code === 'EACCES' || err.code === 'EPERM') {
        return {
          status: 'permission_required',
          content: '',
          errorMessage: 'Insufficient permissions to read system attribute.',
        };
      }
      return {
        status: 'error',
        content: '',
        errorMessage: 'Unable to read system attribute.',
      };
    }
  }

  async listApprovedSysfsDir(dirPath: string): Promise<string[]> {
    if (!this.isApprovedSysfsOrProcPath(dirPath) || !this.isLinux()) {
      return [];
    }
    try {
      const entries = await fs.promises.readdir(dirPath);
      return entries.filter((entry) => !entry.startsWith('.') && !entry.includes('..'));
    } catch {
      return [];
    }
  }

  redactSensitiveTokens(raw: string): string {
    return raw
      .replace(/(Serial Number\s*:\s*).+/gi, '$1[REDACTED]')
      .replace(/(UUID\s*:\s*).+/gi, '$1[REDACTED]')
      .replace(/(Asset Tag\s*:\s*).+/gi, '$1[REDACTED]');
  }
}
