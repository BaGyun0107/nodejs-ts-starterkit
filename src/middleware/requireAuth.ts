import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '@/config/unifiedConfig';
import { logger } from '@/utils/logger';
import { TokenPayload } from '@/types/express';
import { generateAccessToken, generateRefreshToken, generateCSRFToken, setAuthCookies } from '@/utils/token';

const STATE_CHANGING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

/**
 * 클라이언트의 요청이 유효한 인증 상태인지 검증하는 미들웨어입니다.
 * 
 * 1. Double Submit CSRF 로직: 
 *    - 상태를 변경하는 HTTP 메서드(POST, PUT, PATCH, DELETE)에 대해
 *      요청 헤더(`x-csrf-token`)와 쿠키(`CSRFToken`) 값이 정확히 일치하는지 확인합니다.
 * 2. Access Token 검증:
 *    - 토큰 서명이 유효한 경우 요청(req.user)에 페이로드를 주입하고 반환합니다.
 * 3. Silent Refresh (조용한 갱신):
 *    - Access Token이 만료되고 올바른 Refresh Token을 가지고 있는 경우,
 *      새로운 Token 3종 세트(Access, Refresh, CSRF)를 갱신 발급해 쿠키로 다시 설정하고 작업을 이어갑니다.
 *
 * @param req - Express Request
 * @param res - Express Response
 * @param next - 다음 경로로 요청을 넘기는 콜백
 */
export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  const { accessToken, refreshToken, CSRFToken: cookieCsrfToken } = req.cookies;

  // 1. CSRF Verification (상태 변경 요청 시 Double Submit 검증)
  if (STATE_CHANGING_METHODS.includes(req.method)) {
    const headerCsrfToken = req.headers['x-csrf-token'];
    
    if (!headerCsrfToken || !cookieCsrfToken || headerCsrfToken !== cookieCsrfToken) {
      logger.warn({ path: req.path, ip: req.ip }, 'CSRF validation failed');
      return res.status(403).json({
        error: { code: 'csrf_invalid', message: 'CSRF 검증에 실패했습니다.' }
      });
    }
  }

  // 2. Access Token 검증
  if (accessToken) {
    try {
      const decoded = jwt.verify(accessToken, config.auth.accessTokenSecret) as TokenPayload;
      req.user = decoded;
      return next();
    } catch (err: any) {
      if (err.name !== 'TokenExpiredError') {
        logger.warn({ path: req.path, err: err.message }, 'Invalid access token');
        return res.status(401).json({ error: { code: 'unauthorized', message: '유효하지 않은 토큰입니다.' }});
      }
      // 토큰이 만료된 경우 아래 Refresh Token 로직으로 넘어감
    }
  }

  // 3. Silent Refresh (Access Token이 없거나 만료된 경우)
  if (refreshToken) {
    try {
      const decoded = jwt.verify(refreshToken, config.auth.refreshTokenSecret) as any;
      
      // 재발급: Access Token은 완전히 새로 발급하지만, Refresh Token은 최초 생성 시점의 절대 만료일(exp) 값을 그대로 유지하여 무한 연장을 방지합니다.
      const accessPayload: TokenPayload = { userId: decoded.userId, role: decoded.role };
      const refreshPayload = { userId: decoded.userId, role: decoded.role, exp: decoded.exp };
      
      const newAccessToken = generateAccessToken(accessPayload);
      const newRefreshToken = generateRefreshToken(refreshPayload, false); 
      const newCsrfToken = generateCSRFToken();

      // 쿠키 갱신 시 남은 절대 만료 시간(exp)을 전달해 쿠키 maxAge도 토큰 만료일과 동기화
      setAuthCookies(res, newAccessToken, newRefreshToken, newCsrfToken, decoded.exp);
      
      req.user = accessPayload;
      logger.info({ userId: accessPayload.userId, path: req.path }, 'Silent refresh successful');
      return next();
    } catch (err: any) {
      logger.warn({ path: req.path, err: err.message }, 'Invalid or expired refresh token');
      return res.status(401).json({ error: { code: 'session_expired', message: '세션이 만료되었습니다. 다시 로그인해주세요.' }});
    }
  }

  // 둘 다 없는 경우
  logger.warn({ path: req.path, ip: req.ip }, 'Unauthorized attempt: Missing tokens');
  return res.status(401).json({
    error: { code: 'unauthorized', message: '인증 토큰이 없습니다. 로그인이 필요합니다.' }
  });
};

