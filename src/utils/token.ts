import jwt from 'jsonwebtoken';
import { Response } from 'express';
import { config } from '@/config/unifiedConfig';
import { TokenPayload } from '@/types/express';
import crypto from 'crypto';

/**
 * 페이로드를 기반으로 짧은 수명(기본 10분)의 Access Token을 발급합니다.
 * @param payload - JWT에 포함할 사용자 식별 정보 (userId, role 등)
 * @returns 서명된 Access Token 문자열
 */
export const generateAccessToken = (payload: TokenPayload): string => {
  return jwt.sign(payload, config.auth.accessTokenSecret, {
    expiresIn: config.auth.jwtExpiresIn as any, // e.g. '10m'
  });
};

/**
 * 페이로드를 기반으로 긴 수명(기본 7일, autoLogin 시 365일)의 Refresh Token을 발급합니다.
 * 백엔드 가이드의 "무한 갱신 방지"를 위해 페이로드에 이미 exp(만료시간)가 포함되어 있다면 해당 만료일을 유지합니다.
 * 
 * @param payload - JWT에 포함할 사용자 식별 정보 (exp가 포함될 수 있음)
 * @param autoLogin - 자동 로그인 유지 여부 (true면 365일, false면 7일)
 * @returns 서명된 Refresh Token 문자열
 */
export const generateRefreshToken = (payload: any, autoLogin: boolean = false): string => {
  const signPayload = { ...payload };
  delete signPayload.iat; // 재발급 시점 갱신을 위해 iat는 제거

  // 기존 토큰의 절대 만료 시간(exp)을 보존하는 경우
  if (signPayload.exp) {
    return jwt.sign(signPayload, config.auth.refreshTokenSecret);
  }

  // 최초 로그인 시 발급하는 경우
  return jwt.sign(signPayload, config.auth.refreshTokenSecret, {
    expiresIn: autoLogin ? '365d' : '7d',
  });
};

/**
 * 악의적인 사이트간 요청 위조(CSRF) 공격을 방지하기 위한 암호학적 난수 토큰을 반환합니다.
 * @returns 32바이트(64글자) hex 문자열
 */
export const generateCSRFToken = (): string => {
  // 간단한 난수 기반 토큰 (서버에서 추가 서명을 하거나 단순 검증 용도)
  return crypto.randomBytes(32).toString('hex');
};

/**
 * Express 응답 객체에 Access, Refresh, CSRF 세 가지 인증 쿠키를 설정합니다. (Double Submit Cookie 패턴)
 * 
 * - Access Token: HttpOnly (XSS 방지), 10분 만료
 * - Refresh Token: HttpOnly, 7일(또는 365일) 만료 (또는 기존 절대 만료일 유지)
 * - CSRF Token: JavaScript 접근 허용 (HttpOnly: false)
 * 
 * @param res - Express Response 객체
 * @param accessToken - 발급된 Access Token 문자열
 * @param refreshToken - 발급된 Refresh Token 문자열
 * @param csrfToken - 발급된 CSRF 난수 토큰 문자열
 * @param refreshTokenExpSeconds - (선택적) 쿠키 수명 제한을 위한 남은 만료 시간 (초 단위 절대시간)
 */
export const setAuthCookies = (
  res: Response, 
  accessToken: string, 
  refreshToken: string, 
  csrfToken: string,
  refreshTokenExpSeconds?: number
): void => {
  const isProd = config.env === 'production';
  const domain = config.auth.cookieDomain;

  // Access Token (HttpOnly, 10m)
  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    domain,
    maxAge: 10 * 60 * 1000,
  });

  // Refresh/CSRF Token의 기본 남은 수명을 7일로 가정
  let maxAgeMs = 7 * 24 * 60 * 60 * 1000;
  
  // 만약 첫 로그인 시에 정해진 절대 만료시간(exp) 값이 전달되었다면, 남은 만료 시간까지만 쿠키를 유지
  if (refreshTokenExpSeconds) {
    const remainingMs = (refreshTokenExpSeconds * 1000) - Date.now();
    maxAgeMs = Math.max(remainingMs, 0); // 최소 0 보장
  }

  // Refresh Token (HttpOnly)
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    domain,
    maxAge: maxAgeMs,
  });

  // CSRF Token (Not HttpOnly - 클라이언트 JS 접근 허용)
  res.cookie('CSRFToken', csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    domain,
    maxAge: maxAgeMs,
  });
};

/**
 * 로그아웃 처리 시 클라이언트에 설정된 모든 인증 쿠키(accessToken, refreshToken, CSRFToken)를 삭제합니다.
 * @param res - Express Response 객체
 */
export const clearAuthCookies = (res: Response): void => {
  const domain = config.auth.cookieDomain;
  res.clearCookie('accessToken', { domain });
  res.clearCookie('refreshToken', { domain });
  res.clearCookie('CSRFToken', { domain });
};

