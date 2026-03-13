import { z } from 'zod';
import { loadEnvFile } from 'process';

// .env 파일이 존재하는 경우 로드합니다.
try {
  loadEnvFile();
} catch (e) {
  // 파일이 없으면 무시합니다.
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(8080),
  DATABASE_URL: z.string().url().optional(),
  
  // Authentication & Authorization (Double Submit Cookie)
  ACCESS_TOKEN_SECRET: z.string().min(10).default('default-access-secret-change-in-prod'),
  REFRESH_TOKEN_SECRET: z.string().min(10).default('default-refresh-secret-change-in-prod'),
  CSRF_TOKEN_SECRET: z.string().min(10).default('default-csrf-secret-change-in-prod'),
  COOKIE_DOMAIN: z.string().default('localhost'),
  JWT_EXPIRES_IN: z.string().default('10m'), // Access token: 10m
  REFRESH_EXPIRES_IN: z.string().default('7d'), // Refresh token: 7d or 365d depending on autoLogin
  
  LOG_LEVEL: z.string().default('info'),
  
  // Rate Limit & Slowdown 설정
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(15 * 60 * 1000), // 기본 15분
  RATE_LIMIT_MAX: z.coerce.number().default(100), // 기본 100회
  SLOWDOWN_WINDOW_MS: z.coerce.number().default(15 * 60 * 1000), // 기본 15분
  SLOWDOWN_DELAY_AFTER: z.coerce.number().default(50), // 50회 이후부터 지연 발생
  SLOWDOWN_DELAY_MS: z.coerce.number().default(500), // 매 요청마다 500ms씩 추가 지연
  
  // Timeout 및 Private API Key 설정
  REQUEST_TIMEOUT_MS: z.coerce.number().default(30000), // 기본 30초
  PRIVATE_API_KEY: z.string().default('dev-private-api-key-change-me'), // 서버 대 서버 통신용
});

const env = envSchema.parse(process.env);

export const config = {
  env: env.NODE_ENV,
  server: {
    port: env.PORT,
    timeoutMs: env.REQUEST_TIMEOUT_MS,
  },
  db: {
    url: env.DATABASE_URL,
  },
  auth: {
    accessTokenSecret: env.ACCESS_TOKEN_SECRET,
    refreshTokenSecret: env.REFRESH_TOKEN_SECRET,
    csrfTokenSecret: env.CSRF_TOKEN_SECRET,
    cookieDomain: env.COOKIE_DOMAIN,
    jwtExpiresIn: env.JWT_EXPIRES_IN,
    refreshExpiresIn: env.REFRESH_EXPIRES_IN,
    privateApiKey: env.PRIVATE_API_KEY,
  },
  logging: {
    level: env.LOG_LEVEL,
  },
  rateLimit: {
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
  },
  slowdown: {
    windowMs: env.SLOWDOWN_WINDOW_MS,
    delayAfter: env.SLOWDOWN_DELAY_AFTER,
    delayMs: env.SLOWDOWN_DELAY_MS,
  }
};

