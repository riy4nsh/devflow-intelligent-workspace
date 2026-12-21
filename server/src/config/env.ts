import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_ENV_PATH = path.resolve(__dirname, '../../../.env');

dotenv.config({ path: ROOT_ENV_PATH, override: false });

const DURATION_REGEX = /^\d+[smhd]$/;
const DB_NAME_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const PLACEHOLDER_URI_PATTERN = /<username>|<password>|<cluster|replace-with/i;
const WEAK_SECRET_PATTERN =
  /replace-with|placeholder|changeme|devflow-local|example|your-|secret-key|<[^>]+>/i;

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    APP_URL: z.string().url().default('http://localhost:5000'),

    MONGODB_URI: z
      .string()
      .min(1, 'MONGODB_URI is required')
      .refine(
        (uri) => uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://'),
        'MONGODB_URI must start with mongodb:// or mongodb+srv://',
      ),
    MONGODB_DB_NAME: z
      .string()
      .regex(DB_NAME_REGEX, 'MONGODB_DB_NAME must be 1-64 alphanumeric, hyphen, or underscore chars')
      .default('devflow_dev'),

    JWT_ACCESS_SECRET: z
      .string()
      .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
    ACCESS_TOKEN_TTL: z
      .string()
      .regex(DURATION_REGEX, 'ACCESS_TOKEN_TTL must use duration format such as 15m or 1h')
      .default('15m'),
    REFRESH_TOKEN_TTL: z
      .string()
      .regex(DURATION_REGEX, 'REFRESH_TOKEN_TTL must use duration format such as 7d or 24h')
      .default('7d'),

    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    CORS_ORIGIN: z.string().min(1, 'CORS_ORIGIN is required').default('http://localhost:5173'),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
    RATE_LIMIT_MAX: z.coerce.number().int().min(10).default(300),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(5).default(30),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),

    CLIENT_URL: z.string().url().default('http://localhost:5173'),
    API_BASE_URL: z.string().min(1).default('http://localhost:5000/api/v1'),
  })
  .superRefine((data, ctx) => {
    if (PLACEHOLDER_URI_PATTERN.test(data.MONGODB_URI)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGODB_URI'],
        message:
          'MONGODB_URI contains placeholder values. Set your actual MongoDB Atlas URI in root .env',
      });
    }

    if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET must be distinct from JWT_ACCESS_SECRET',
      });
    }

    if (data.COOKIE_SAME_SITE === 'none' && !data.COOKIE_SECURE) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true when COOKIE_SAME_SITE is none',
      });
    }

    const origins = data.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);

    if (origins.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGIN'],
        message: 'CORS_ORIGIN must include at least one allowed origin',
      });
    }

    for (const origin of origins) {
      try {
        const parsedUrl = new URL(origin);
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['CORS_ORIGIN'],
            message: `Invalid CORS origin protocol: ${origin}`,
          });
        }
        if (data.NODE_ENV === 'production') {
          if (parsedUrl.protocol !== 'https:') {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['CORS_ORIGIN'],
              message: `Production CORS_ORIGIN must use HTTPS: ${origin}`,
            });
          }
          if (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1') {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['CORS_ORIGIN'],
              message: `Production CORS_ORIGIN cannot allow localhost: ${origin}`,
            });
          }
        }
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGIN'],
          message: `Malformed CORS origin URL: ${origin}`,
        });
      }
    }

    if (data.NODE_ENV === 'production') {
      if (!data.COOKIE_SECURE) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['COOKIE_SECURE'],
          message: 'COOKIE_SECURE must be true in production',
        });
      }
      if (WEAK_SECRET_PATTERN.test(data.JWT_ACCESS_SECRET)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message: 'JWT_ACCESS_SECRET cannot use a placeholder or development secret in production',
        });
      }
      if (WEAK_SECRET_PATTERN.test(data.JWT_REFRESH_SECRET)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'JWT_REFRESH_SECRET cannot use a placeholder or development secret in production',
        });
      }
      if (!data.APP_URL.startsWith('https://')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['APP_URL'],
          message: 'APP_URL must use HTTPS in production',
        });
      }
      if (!data.CLIENT_URL.startsWith('https://')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CLIENT_URL'],
          message: 'CLIENT_URL must use HTTPS in production',
        });
      }
    }
  });

export type EnvConfig = z.infer<typeof envSchema>;
export type LogLevel = EnvConfig['LOG_LEVEL'];

let cachedEnv: EnvConfig | null = null;

export function getEnv(): EnvConfig {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}

export function getCorsOrigins(): string[] {
  return getEnv()
    .CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

const DEV_LOCALHOST_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function isAllowedOrigin(origin: string): boolean {
  if (getCorsOrigins().includes(origin)) {
    return true;
  }
  // Local dev mein Vite agar 5174 ya 127.0.0.1 par khule to preflight block na ho; prod/test mein strict allowlist
  if (getEnv().NODE_ENV === 'development' && DEV_LOCALHOST_ORIGIN.test(origin)) {
    return true;
  }
  return false;
}

export function isCookieSecure(): boolean {
  const env = getEnv();
  return env.COOKIE_SECURE || env.NODE_ENV === 'production';
}

export function getLogLevel(): LogLevel {
  if (cachedEnv) {
    return cachedEnv.LOG_LEVEL;
  }
  const raw = process.env.LOG_LEVEL;
  if (raw === 'debug' || raw === 'info' || raw === 'warn' || raw === 'error' || raw === 'silent') {
    return raw;
  }
  return 'info';
}
