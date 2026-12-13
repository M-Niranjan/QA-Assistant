export interface AppConfiguration {
  nodeEnv: string;
  port: number;
  host: string;
  localApiKey: string;
  allowedOrigins: string[];
  rateLimitTtlMs: number;
  rateLimitMax: number;
  ollamaBaseUrl: string;
  ollamaModel: string;
  ollamaTimeoutMs: number;
  aiProvider: string;
  geminiApiKey: string;
  geminiModel: string;
  maxToolIterations: number;
  commandTimeoutMs: number;
  commandMaxOutputBytes: number;
  hardwareCacheTtlMs: number;
  firebaseProjectId: string;
  firebaseClientEmail: string;
  firebasePrivateKey: string;
  firebaseRequireAuth: boolean;
}

export default (): AppConfiguration => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3001', 10),
  host: process.env.HOST ?? '127.0.0.1',
  localApiKey: process.env.LOCAL_API_KEY ?? '',
  allowedOrigins: (
    process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  rateLimitTtlMs: parseInt(process.env.RATE_LIMIT_TTL_MS ?? '60000', 10),
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX ?? '120', 10),
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? 'http://127.0.0.1:11434',
  ollamaModel: process.env.OLLAMA_MODEL ?? 'qwen2.5:7b-instruct',
  ollamaTimeoutMs: parseInt(process.env.OLLAMA_TIMEOUT_MS ?? '45000', 10),
  aiProvider: process.env.AI_PROVIDER ?? 'auto',
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite',
  maxToolIterations: parseInt(process.env.MAX_TOOL_ITERATIONS ?? '5', 10),
  commandTimeoutMs: parseInt(process.env.COMMAND_TIMEOUT_MS ?? '5000', 10),
  commandMaxOutputBytes: parseInt(process.env.COMMAND_MAX_OUTPUT_BYTES ?? '262144', 10),
  hardwareCacheTtlMs: parseInt(process.env.HARDWARE_CACHE_TTL_MS ?? '30000', 10),
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID ?? '',
  firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL ?? '',
  firebasePrivateKey: (process.env.FIREBASE_PRIVATE_KEY ?? '').replace(/\\n/g, '\n'),
  firebaseRequireAuth: process.env.FIREBASE_REQUIRE_AUTH === 'true',
});
