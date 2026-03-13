import { Request, Response, NextFunction } from 'express';
import { logger } from '@/utils/logger';

// 처리되지 않은 시스템 에러를 전역적으로 잡아주는 프레임워크 경계(Boundary)
export const errorBoundary = (err: any, req: Request, res: Response, next: NextFunction) => {
  const traceId = req.id || 'unknown'; // pino-http 등에 의해 생성된 고유 요청 ID
  
  logger.error({ err, path: req.path, method: req.method, traceId }, 'Unhandled error caught by boundary');

  const statusCode = err.status || err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  res.status(statusCode).json({
    error: {
      code: err.code || 'internal_error',
      message: statusCode === 500 && process.env.NODE_ENV === 'production' ? 'Internal Server Error' : message,
      traceId,
    },
  });
};
