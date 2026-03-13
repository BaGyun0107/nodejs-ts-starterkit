import { Request } from 'express';

/**
 * Express Request 객체로부터 클라이언트의 실제 IP 주소를 추출합니다.
 * 
 * L4/L7 로드밸런서(AWS ALB, Nginx 등)나 프록시(Cloudflare)를 통과한 경우,
 * 실제 클라이언트 IP는 `x-forwarded-for` 같은 헤더에 담기게 됩니다.
 * Express 내부 설정(`app.set('trust proxy', true)`)이 되어있다면 `req.ip`로 잡히지만,
 * 직접 명시적으로 추출해야 할 경우를 대비한 유틸리티입니다.
 * 
 * @param req Express Request 객체
 * @returns 클라이언트 IP 문자열 (추출 실패 시 'unknown')
 */
export const getClientIp = (req: Request): string => {
  // 1. x-forwarded-for 헤더 확인 (프록시 환경)
  const xForwardedFor = req.headers['x-forwarded-for'];
  if (xForwardedFor) {
    // x-forwarded-for가 여러 IP의 배열(문자열 쉼표 구분)로 들어온 경우 첫 번째 IP 선택
    const ipList = typeof xForwardedFor === 'string' ? xForwardedFor.split(',') : xForwardedFor;
    return ipList[0].trim();
  }

  // 2. CF-Connecting-IP (Cloudflare) 등 써드파티 프록시 헤더 확인
  const cfConnectingIp = req.headers['cf-connecting-ip'];
  if (cfConnectingIp && typeof cfConnectingIp === 'string') {
    return cfConnectingIp.trim();
  }

  // 3. 기본 req.ip 사용 (app.set('trust proxy', true)가 된 경우에 정상 작동)
  if (req.ip) {
    return req.ip;
  }

  // 4. 최후의 수단으로 socket 정보 도출
  if (req.socket && req.socket.remoteAddress) {
    return req.socket.remoteAddress;
  }

  return 'unknown';
};
