import { Request, Response, NextFunction } from 'express';
import { config } from '@/config/unifiedConfig';
import { logger } from '@/utils/logger';

// Server-to-Server(S2S) API 접근을 위한 API Key 검증 미들웨어
export const requireApiKey = (req: Request, res: Response, next: NextFunction) => {
  const apiKey = req.headers['x-api-key'] || req.query.api_key;
  
  if (!apiKey || apiKey !== config.auth.privateApiKey) {
    logger.warn({ path: req.path, ip: req.ip }, 'Unauthorized attempt to access Private API with invalid/missing API Key');
    
    return res.status(401).json({
      error: {
        code: 'unauthorized',
        message: 'Invalid or missing API Key',
      }
    });
  }

  next();
};
