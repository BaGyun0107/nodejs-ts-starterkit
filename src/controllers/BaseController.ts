import { Request, Response } from 'express';
import { logger } from '@/utils/logger';

export abstract class BaseController {
  /**
   * 발생한 처리 내역의 에러를 표준화된 JSON 형식으로 반환하며 상세 내용을 Pino 로거에 기록합니다.
   * 운영 환경(production)에서는 내부 서버 오류(500)의 상세 스택 트레이스 등의 노출을 방지합니다.
   * 
   * @param error - 발생한 에러 객체 (Error 인스턴스 또는 unknown)
   * @param res - Express Response 객체
   * @param req - HTTP Request 객체 (로그에 쿼리, 파라미터, 바디 등을 기록하기 위해 사용)
   * @param context - 에러가 발생한 주요 작업 맥락 (예: 'createUser', 'findPost')
   * @param statusCode - 반환할 HTTP 상태 코드 (기본값: 500)
   */
  protected handleError(error: unknown, res: Response, req: Request, context: string, statusCode = 500): void {
    const traceId = res.locals?.traceId || req.id || 'unknown_trace';

    logger.error({
      method: req.method,
      path: req.originalUrl,
      status: statusCode,
      duration: Date.now() - (res.locals.startTime || Date.now()),
      traceId: traceId,
      userId: req.user?.userId,
      query: req.query,
      params: req.params,
      body: req.body,
      operation: context,
      error_details: {
        message: error instanceof Error ? error.message : 'An error occurred',
        stack: error instanceof Error ? error.stack : undefined
      }
    });

    res.status(statusCode).json({
      success: false,
      status: statusCode,
      error: {
        code: statusCode === 500 ? 'internal_server_error' : 'request_error',
        message: error instanceof Error ? error.message : '서버 내부 오류가 발생했습니다.',
        timestamp: new Date().toISOString(),
        traceId: traceId
      }
    });
  }

  /**
   * API 요청이 정상적으로 처리되었을 때, 표준화된 Response Envelope (성공 Wrapper) 형식으로 응답합니다.
   * 
   * @param res - Express Response 객체
   * @param data - 클라이언트에 반환할 핵심 데이터 페이로드
   * @param message - 부가적인 성공 메시지 (선택 사항)
   * @param statusCode - HTTP 상태 코드 (기본값: 200)
   */
  protected handleSuccess<T>(res: Response, data: T, message?: string, statusCode = 200): void {
    res.status(statusCode).json({
      success: true,
      status: statusCode,
      ...(message && { message }),
      data
    });
  }

  /**
   * 클라이언트가 전송한 요청(Request) 데이터 내에 필수 키(Required Fields)가 존재하는지 검증합니다.
   * 
   * 누락된 필드가 하나라도 존재할 경우:
   * 1. 400 Bad Request 응답과 함께 누락된 모든 필드 정보를 JSON 상세 에러로 반환합니다.
   * 2. Pino 로거를 통해 누락된 정보에 대한 Warning 로그를 기록합니다.
   * 
   * @param required - 반드시 포함되어야 할 최상위 필드명 배열
   * @param actual - 검증할 실제 데이터 객체 (예: req.body, req.query)
   * @param res - 에러 응답 처리를 위한 Express Response 객체
   * @param req - 로깅 목적으로 활용될 HTTP Request 객체
   * @returns 모든 필수 항목이 존재하면 true, 하나라도 누락되었다면 false 반환
   */
  protected validateRequest(required: string[], actual: Record<string, any>, res: Response, req: Request): boolean {
    const missing = required.filter(field => !actual[field]);

    if (missing.length > 0) {
      const traceId = res.locals?.traceId || req.id;

      logger.warn(
        {
          method: req.method,
          path: req.originalUrl,
          traceId: traceId,
          status: 400,
          duration: Date.now() - (res.locals.startTime || Date.now()),
          missing_fields: missing,
          query: req.query,
          params: req.params,
          body: req.body
        },
        'Missing required fields in request'
      );

      res.status(400).json({
        success: false,
        status: 400,
        error: {
          code: 'validation_error',
          message: '필수 요청 파라미터가 누락되었습니다.',
          timestamp: new Date().toISOString(),
          details: missing.map(field => ({
            field,
            message: `${field} 필드를 제공해야 합니다.`,
            code: 'missing_field'
          }))
        }
      });
      return false;
    }
    return true;
  }
}

