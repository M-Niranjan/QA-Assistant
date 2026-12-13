# HardwareIQ AI — Security Architecture

## Core Threat Model & Mitigations

1. **No Arbitrary Shell Execution**
   - `SafeExecutorService` exclusively invokes Node.js `child_process.execFile` with `shell: false`, fixed executable candidate paths (`/usr/bin`, `/bin`, `/usr/sbin`, `/sbin`), and static argument arrays from `APPROVED_COMMANDS`.
   - User input and LLM outputs are never interpolated into command strings or argument arrays.

2. **Sysfs & Procfs Path Allow-Listing**
   - File reads are restricted to explicit `/proc/*` files (`/proc/meminfo`, `/proc/cpuinfo`, `/proc/uptime`, `/proc/loadavg`) and approved `/sys/class/*` / `/sys/block/*` / `/sys/devices/virtual/dmi/id/*` prefixes.
   - Path traversal (`..`), null bytes, and sensitive serial/UUID sysfs attributes (`product_serial`, `board_serial`, `product_uuid`) are blocked.

3. **Unprivileged Execution First**
   - The backend does not execute `sudo`, request administrator passwords, or run unrestricted as root.
   - When commands such as `dmidecode -t memory` or `smartctl` return `EACCES`/`EPERM`, HardwareIQ returns an explicit `permission_required` state and continues with available unprivileged data.

4. **Prompt Injection & Tool Hijacking Defense**
   - `PromptInjectionGuardService` screens user prompts for shell metacharacters, command chaining, and instruction-override attempts before reaching Ollama.
   - All registered tools validate inputs with strict Zod schemas (`EmptyToolInputSchema`). Unregistered tool requests from the LLM are rejected and logged with status `blocked`.
   - Hardware strings returned by tools are sanitized before being fed back into the LLM context.

5. **Network, CORS, Rate Limiting & Privacy**
   - Local backend binds to `127.0.0.1` by default, applies Helmet headers, enforces an explicit `ALLOWED_ORIGINS` CORS allow-list, and throttles API/chat requests.
   - Serial numbers, UUIDs, and asset tags are redacted in command outputs.
   - Firestore Security Rules (`firebase/firestore.rules`) deny all access by default and isolate user data strictly by `request.auth.uid == userId`. Cloud sync is strictly opt-in.
