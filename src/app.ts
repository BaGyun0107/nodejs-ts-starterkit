import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import slowDown from 'express-slow-down';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { apiReference } from '@scalar/express-api-reference';
import { errorBoundary } from '@/middleware/errorBoundary';
import { logger } from '@/utils/logger';
import { config } from '@/config/unifiedConfig';

export const app: Express = express();

// 보안 및 유틸리티 미들웨어
app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// 고유 요청 ID 발급 및 로깅 (pino-http)
app.use(pinoHttp({ 
  logger, 
  autoLogging: false,
  genReqId: function (req, res) {
    const id = req.headers['x-request-id'] || req.id || crypto.randomUUID();
    return id;
  }
}));

// 글로벌 시스템 타임아웃 미들웨어
app.use((req, res, next) => {
  req.setTimeout(config.server.timeoutMs, () => {
    logger.warn({ path: req.path }, 'Request timeout reached');
    res.status(408).json({
      error: { code: 'request_timeout', message: '요청 시간이 초과되었습니다.' },
    });
  });
  next();
});

// 점진적 백오프 (DDoS/스팸용 지연 방어)
const speedLimiter = slowDown({
  windowMs: config.slowdown.windowMs,
  delayAfter: config.slowdown.delayAfter, // n회 요청 이후부터 지연 시작
  delayMs: (hits) => (hits - config.slowdown.delayAfter) * config.slowdown.delayMs, // 초과 요청당 일정 ms만큼 점진적 증가
});
app.use(speedLimiter);

// 글로벌 Rate Limiting 설정
const globalLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  limit: config.rateLimit.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      code: 'rate_limit_exceeded',
      message: '요청 한도를 초과했습니다. 잠시 후 다시 시도해주세요.',
    }
  }
});
app.use(globalLimiter);

// 기본 상태 검사 (Health Check)
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API 문서화 포인트 (Swagger/OpenAPI)
app.use(
  '/docs',
  apiReference({
    spec: {
      content: {
        openapi: '3.1.0',
        info: {
          title: 'Starter API',
          version: '1.0.0',
        },
        paths: {},
      },
    },
  })
);

// 애플리케이션 라우터 등록
// app.use('/api/v1', v1Routes);

// 전역 에러 핸들러 - 가장 마지막에 등록 필수
app.use(errorBoundary);
