# HardwareIQ AI — REST & Streaming API Documentation

Interactive Swagger documentation is available at `http://127.0.0.1:3001/api/docs` when the NestJS backend is running.

## Authentication Headers

- `x-hardwareiq-key`: Required when `LOCAL_API_KEY` is configured in `backend/.env`.
- `Authorization: Bearer <firebase-id-token>`: Required on cloud-authenticated routes (`/api/auth/me`).

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Backend service status, OS platform, uptime, and Ollama connectivity |
| `GET` | `/api/hardware/overview` | Aggregated CPU, RAM, storage, GPU, battery, thermal, OS, and uptime telemetry |
| `GET` | `/api/hardware/cpu` | Verified processor specifications and live per-core utilization |
| `GET` | `/api/hardware/memory` | Physical RAM usage, SMBIOS DIMM slot layout, and conservative RAM upgradeability analysis |
| `GET` | `/api/hardware/storage` | Physical disks (`NVMe`/`SATA`/`HDD`), partitions, mount space, and SMART/sysfs health |
| `GET` | `/api/hardware/gpu` | Integrated and dedicated GPU adapters, PCI IDs, drivers, and telemetry |
| `GET` | `/api/hardware/battery` | Battery charge, AC status, design vs full-charge Wh, cycle count, and estimated health |
| `GET` | `/api/hardware/thermal` | `lm-sensors` and `/sys/class/thermal` temperature readings |
| `GET` | `/api/hardware/system` | OS distribution, kernel, motherboard/BIOS DMI info, and uptime |
| `GET` | `/api/tools/activity` | Registered tool list and recent tool execution / blocked-request audit log |
| `DELETE` | `/api/tools/activity` | Clears the in-memory tool activity audit buffer |
| `GET` | `/api/ai/models` | Lists locally installed Ollama models and highlights tool-calling Qwen models |
| `POST` | `/api/chat` | Conversational hardware Q&A with tool calling (`stream: true` emits SSE events: `status`, `tool_start`, `tool_result`, `token`, `done`, `error`) |
| `POST` | `/api/diagnostics` | Runs a read-only utility, permission, and subsystem diagnostic sweep |
| `GET` | `/api/diagnostics` | Returns the latest diagnostic report and recent history |
| `GET` | `/api/auth/status` | Reports whether Firebase Admin token verification is enabled |
| `GET` | `/api/auth/me` | Verifies a Firebase ID token and returns user claims |
