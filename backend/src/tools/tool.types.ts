import { z } from 'zod';
import { ToolActivityEntry, ToolExecutionStatus } from '../common/types/hardware.types';

export const EmptyToolInputSchema = z.object({}).strict();

export type ApprovedToolName =
  | 'get_cpu_info'
  | 'get_cpu_usage'
  | 'get_memory_info'
  | 'get_memory_slots'
  | 'get_ram_upgrade_info'
  | 'get_storage_info'
  | 'get_storage_health'
  | 'get_gpu_info'
  | 'get_battery_info'
  | 'get_temperature_info'
  | 'get_motherboard_info'
  | 'get_system_info'
  | 'get_system_uptime';

export interface OllamaToolSchema {
  type: 'function';
  function: {
    name: ApprovedToolName;
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, unknown>;
      required: string[];
    };
  };
}

export interface RegisteredTool<TOutput = unknown> {
  name: ApprovedToolName;
  description: string;
  inputSchema: z.ZodTypeAny;
  permissionRequirements: string;
  timeoutMs: number;
  dataSource: string;
  approvedCommand: string;
  execute: (args: Record<string, unknown>) => Promise<TOutput>;
}

export interface ToolExecutionOutcome {
  toolName: string;
  status: ToolExecutionStatus;
  durationMs: number;
  dataSource: string;
  approvedCommand: string;
  result: unknown;
  activityEntry: ToolActivityEntry;
}
