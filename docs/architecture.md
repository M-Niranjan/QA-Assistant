# HardwareIQ AI — System Architecture

## Overview

HardwareIQ AI is a full-stack hardware intelligence platform designed to answer natural-language questions about a Linux laptop using **verified, read-only system inspection** rather than hallucinated estimates.

```
React + Vite Frontend (Netlify / Localhost)
  ├── Online Demo Mode ──▶ Deterministic Demo Tool Engine & Realistic Sample Fixtures
  └── Live Hardware Mode ──▶ http://127.0.0.1:3001 (NestJS Local Backend)
                                ├── Security Layer (Allow-list execFile, Zod, Injection Guard)
                                ├── Hardware Engine (systeminformation + Linux CLI/sysfs parsers)
                                ├── Tool Registry (13 Strongly-Typed Read-Only Tools)
                                ├── AI Orchestrator ──▶ Local Ollama (qwen2.5:7b-instruct)
                                └── Optional Firebase Admin (ID Token Verification)
```

## Layers

1. **Frontend Presentation Layer (`frontend/src/`)**
   - Persistent `AppLayout` shell with collapsible sidebar, top telemetry bar, theme switcher (`dark`, `light`, `system`), and route-level lazy loading.
   - TanStack Query manages independent subsystem caching and polling intervals; Zustand persists user preferences and chat sessions locally.
   - Strict separation between `Live Hardware Mode` and `Online Demo Mode` — live connection failures never silently substitute demo fixtures.

2. **NestJS API Layer (`backend/src/`)**
   - Modular NestJS architecture (`CpuModule`, `MemoryModule`, `StorageModule`, `GpuModule`, `BatteryModule`, `ThermalModule`, `HardwareModule`, `ToolsModule`, `OllamaModule`, `AiModule`, `ChatModule`, `DiagnosticsModule`, `HealthModule`, `AuthModule`, `FirebaseModule`, `SecurityModule`).
   - Bound to `127.0.0.1` by default, protected by Helmet, strict CORS origin checking, Throttler rate limiting, optional `x-hardwareiq-key` pairing guard, and sanitized HTTP exception filtering.

3. **Hardware Inspection & Data Normalization Engine (`backend/src/hardware/`)**
   - Combines cross-platform `systeminformation` with Linux-native read-only inspection (`lscpu -J`, `free -b`, `lsblk -J`, `lspci -nn -k`, `dmidecode`, `sensors -j`, `uname`, `/proc/meminfo`, `/proc/loadavg`, `/sys/class/power_supply/*`, `/sys/class/thermal/*`, `/sys/devices/virtual/dmi/id/*`).
   - Every metric carries an explicit `DataState`: `verified`, `estimated`, `unavailable`, `permission_required`, `unsupported`, or `stale`.

4. **AI Tool-Calling Orchestrator (`backend/src/ai/` & `backend/src/tools/`)**
   - Registers 13 strongly-typed tools with Zod input schemas, timeouts, and execution auditing.
   - Bounded iterative tool-calling loop (`MAX_TOOL_ITERATIONS = 5`) with Server-Sent Events (SSE) streaming to `/api/chat`.
