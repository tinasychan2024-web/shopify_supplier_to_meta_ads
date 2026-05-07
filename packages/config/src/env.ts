import { z } from "zod";

const boolFromString = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
  .transform((v) => v === true || v === "true" || v === "1");

// Treats empty strings (the typical state of an unset row in `.env`) as
// undefined so optional fields don't fail their type-specific validators.
const emptyToUndefined = (v: unknown): unknown =>
  typeof v === "string" && v.trim() === "" ? undefined : v;

const optionalUrl = () =>
  z.preprocess(emptyToUndefined, z.string().url().optional());

const optionalString = () =>
  z.preprocess(emptyToUndefined, z.string().optional());

const csv = (schema: z.ZodTypeAny) =>
  z
    .string()
    .transform((s) => s.split(",").map((part) => part.trim()).filter(Boolean))
    .pipe(z.array(schema));

const SupplierCfg = (prefix: string) =>
  z.object({
    enabled: boolFromString.default(false),
    apiBaseUrl: optionalUrl(),
    email: optionalString(),
    apiKey: optionalString(),
    clientId: optionalString(),
    clientSecret: optionalString(),
    prefix: z.literal(prefix).default(prefix),
  });

export const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),

  APP_BASE_URL: z.string().url(),
  ADMIN_WEB_BASE_URL: z.string().url(),
  API_HOST: z.string().default("0.0.0.0"),
  API_PORT: z.coerce.number().int().positive().default(3000),

  DATABASE_URL: z.string().url(),
  DATABASE_SHADOW_URL: optionalUrl(),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),

  REDIS_URL: z.string().url(),
  QUEUE_PREFIX: z.string().default("ssa"),
  QUEUE_DEFAULT_ATTEMPTS: z.coerce.number().int().positive().default(5),
  QUEUE_DEFAULT_BACKOFF_MS: z.coerce.number().int().positive().default(15_000),

  SECRET_ENCRYPTION_KEYS: csv(z.string().min(20)),

  SHOPIFY_API_KEY: optionalString(),
  SHOPIFY_API_SECRET: optionalString(),
  SHOPIFY_API_VERSION: z.string().default("2025-01"),
  SHOPIFY_APP_SCOPES: z.string().default(""),
  SHOPIFY_APP_URL: z.string().url(),
  SHOPIFY_REDIRECT_PATH: z.string().default("/auth/shopify/callback"),
  SHOPIFY_WEBHOOK_SECRET: optionalString(),

  META_APP_ID: optionalString(),
  META_APP_SECRET: optionalString(),
  META_GRAPH_API_VERSION: z.string().default("v21.0"),
  META_OAUTH_REDIRECT_URL: z.string().url(),
  META_OAUTH_SCOPES: z.string().default(""),

  // Phase 4: defaults for the dev shop's connected Page / IG account / token.
  // Per-shop values eventually live in OAuthToken + PublishTarget; these are
  // bootstrap defaults so dev can publish without finishing OAuth.
  META_PAGE_ID: optionalString(),
  META_PAGE_ACCESS_TOKEN: optionalString(),
  META_IG_USER_ID: optionalString(),
  META_USER_ACCESS_TOKEN: optionalString(),
  PUBLIC_MEDIA_BASE_URL: optionalUrl(),
  IG_PUBLISH_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(5000),
  IG_PUBLISH_MAX_WAIT_MS: z.coerce.number().int().positive().default(120_000),
  JOB_MAX_RETRIES: z.coerce.number().int().nonnegative().default(3),

  // Phase 5: Marketing API ad account. Without this the ads adapter runs in
  // dev-mode (synthetic IDs).
  META_AD_ACCOUNT_ID: optionalString(),
  META_ADS_ACCESS_TOKEN: optionalString(),

  SUPPLIER_MOCK_ENABLED: boolFromString.default(true),

  SUPPLIER_CJ_ENABLED: boolFromString.default(false),
  SUPPLIER_CJ_API_BASE_URL: optionalUrl(),
  SUPPLIER_CJ_EMAIL: optionalString(),
  SUPPLIER_CJ_API_KEY: optionalString(),

  SUPPLIER_SPOCKET_ENABLED: boolFromString.default(false),
  SUPPLIER_SPOCKET_API_BASE_URL: optionalUrl(),
  SUPPLIER_SPOCKET_API_KEY: optionalString(),

  SUPPLIER_AUTODS_ENABLED: boolFromString.default(false),
  SUPPLIER_AUTODS_API_BASE_URL: optionalUrl(),
  SUPPLIER_AUTODS_CLIENT_ID: optionalString(),
  SUPPLIER_AUTODS_CLIENT_SECRET: optionalString(),

  SUPPLIER_ZENDROP_ENABLED: boolFromString.default(false),
  SUPPLIER_ZENDROP_API_BASE_URL: optionalUrl(),
  SUPPLIER_ZENDROP_API_KEY: optionalString(),

  SUPPLIER_ALIEXPRESS_ENABLED: boolFromString.default(false),
  SUPPLIER_ALIEXPRESS_API_BASE_URL: optionalUrl(),
  SUPPLIER_ALIEXPRESS_APP_KEY: optionalString(),
  SUPPLIER_ALIEXPRESS_APP_SECRET: optionalString(),
  SUPPLIER_ALIEXPRESS_ACCESS_TOKEN: optionalString(),

  SENTRY_DSN: optionalString(),
  OTEL_EXPORTER_OTLP_ENDPOINT: optionalString(),
  OTEL_SERVICE_NAME: z.string().default("ssa-api"),
  PINO_PRETTY: boolFromString.default(false),

  ADS_DEFAULT_STATUS: z.literal("PAUSED").default("PAUSED"),
  IMPORTS_DEFAULT_STATUS: z.enum(["DRAFT", "ACTIVE"]).default("DRAFT"),
});

export type Env = z.infer<typeof EnvSchema>;

let cached: Env | undefined;

export const loadEnv = (overrides?: NodeJS.ProcessEnv): Env => {
  const source = overrides ?? process.env;
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
};

export const getEnv = (): Env => {
  if (!cached) {
    return loadEnv();
  }
  return cached;
};

// Test-only helper.
export const __resetEnvCache = (): void => {
  cached = undefined;
};

// Helpers for the supplier configs as a plain object.
export const SupplierEnv = (env: Env) => ({
  mock: { enabled: env.SUPPLIER_MOCK_ENABLED },
  cj: {
    enabled: env.SUPPLIER_CJ_ENABLED,
    apiBaseUrl: env.SUPPLIER_CJ_API_BASE_URL,
    email: env.SUPPLIER_CJ_EMAIL,
    apiKey: env.SUPPLIER_CJ_API_KEY,
  },
  spocket: {
    enabled: env.SUPPLIER_SPOCKET_ENABLED,
    apiBaseUrl: env.SUPPLIER_SPOCKET_API_BASE_URL,
    apiKey: env.SUPPLIER_SPOCKET_API_KEY,
  },
  autods: {
    enabled: env.SUPPLIER_AUTODS_ENABLED,
    apiBaseUrl: env.SUPPLIER_AUTODS_API_BASE_URL,
    clientId: env.SUPPLIER_AUTODS_CLIENT_ID,
    clientSecret: env.SUPPLIER_AUTODS_CLIENT_SECRET,
  },
  zendrop: {
    enabled: env.SUPPLIER_ZENDROP_ENABLED,
    apiBaseUrl: env.SUPPLIER_ZENDROP_API_BASE_URL,
    apiKey: env.SUPPLIER_ZENDROP_API_KEY,
  },
  aliexpress: {
    enabled: env.SUPPLIER_ALIEXPRESS_ENABLED,
    apiBaseUrl: env.SUPPLIER_ALIEXPRESS_API_BASE_URL,
    appKey: env.SUPPLIER_ALIEXPRESS_APP_KEY,
    appSecret: env.SUPPLIER_ALIEXPRESS_APP_SECRET,
    accessToken: env.SUPPLIER_ALIEXPRESS_ACCESS_TOKEN,
  },
});

// Discourage accidental import of unused alias.
export type _SupplierCfg = z.infer<ReturnType<typeof SupplierCfg>>;
