import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

function parseBool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return String(value).toLowerCase() === 'true';
}

function parseNum(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

const jwtAccessSecret =
  process.env.JWT_ACCESS_SECRET ||
  (nodeEnv === 'production' ? '' : 'vsms-dev-access-secret-change-in-prod-32');
const jwtRefreshSecret =
  process.env.JWT_REFRESH_SECRET ||
  (nodeEnv === 'production' ? '' : 'vsms-dev-refresh-secret-change-in-prod-32');

if (nodeEnv === 'production') {
  if (!jwtAccessSecret || jwtAccessSecret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must be at least 32 characters in production');
  }
  if (!jwtRefreshSecret || jwtRefreshSecret.length < 32) {
    throw new Error('JWT_REFRESH_SECRET must be at least 32 characters in production');
  }
}

export const env = {
  nodeEnv,
  isProd: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port: parseNum(process.env.PORT, 4000),
  entryMode: process.env.ENTRY_MODE || 'all',
  storageDriver: process.env.STORAGE_DRIVER || 'memory',
  seedDemoData: parseBool(process.env.SEED_DEMO_DATA, nodeEnv !== 'production'),
  mongodbPlatformUri: process.env.MONGODB_PLATFORM_URI || 'mongodb://localhost:27017/vsms_platform',
  mongodbTenantUri: process.env.MONGODB_TENANT_URI || 'mongodb://localhost:27017/vsms_tenant',
  redisUrl: process.env.REDIS_URL || '',
  jwtAccessSecret,
  jwtRefreshSecret,
  accessTokenTtlSeconds: parseNum(process.env.ACCESS_TOKEN_TTL_SECONDS, 900),
  refreshTokenTtlDays: parseNum(process.env.REFRESH_TOKEN_TTL_DAYS, 7),
  inactivityTimeoutMinutes: parseNum(process.env.INACTIVITY_TIMEOUT_MINUTES, 30),
  otpTtlMinutes: parseNum(process.env.OTP_TTL_MINUTES, 10),
  resetTokenTtlMinutes: parseNum(process.env.RESET_TOKEN_TTL_MINUTES, 30),
  exposeDevOtp: nodeEnv !== 'production' && parseBool(process.env.EXPOSE_DEV_OTP, true),
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  authRateLimitMax: parseNum(process.env.AUTH_RATE_LIMIT_MAX, 10),
  authRateLimitWindowMs: parseNum(process.env.AUTH_RATE_LIMIT_WINDOW_MS, 60_000),
  apiRateLimitMax: parseNum(process.env.API_RATE_LIMIT_MAX, 300),
  apiRateLimitWindowMs: parseNum(process.env.API_RATE_LIMIT_WINDOW_MS, 60_000),
  bookingRescheduleCutoffHours: parseNum(process.env.BOOKING_RESCHEDULE_CUTOFF_HOURS, 2),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseNum(process.env.SMTP_PORT, 587),
    secure: parseBool(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'VSMS Platform <no-reply@vsms.local>',
  },
  featureAiChatbot: parseBool(process.env.FEATURE_AI_CHATBOT, true),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
};
