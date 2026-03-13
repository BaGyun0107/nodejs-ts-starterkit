import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError, Method } from 'axios';
import { logger } from '@/utils/logger';

interface RequestOptions {
  headers?: Record<string, string>;
  data?: any;
}

/**
 * 기본 환경이 구성된 Axios 인스턴스를 생성합니다.
 * 서비스 외부(S2S, Third-party) API 호출을 할 때 사용합니다.
 */
const httpClient: AxiosInstance = axios.create({
  timeout: 30000, // 기본 타임아웃 30초
  headers: {
    'Content-Type': 'application/json',
  },
});

// 요청 인터셉터: 외부로 나가는 요청에 대한 공통 처리 로그
httpClient.interceptors.request.use(
  (config) => {
    logger.debug({ 
      url: config.url, 
      method: config.method, 
      headers: config.headers 
    }, 'External API Request');
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// 응답 인터셉터: 외부 API 실패 시 일관된 에러 처리 포맷팅
httpClient.interceptors.response.use(
  (response: AxiosResponse) => {
    // 필요시 응답 포맷팅 (예: response.data에 status 주입 등)
    if (response.data && typeof response.data === 'object' && !response.data.status) {
      response.data.status = response.status;
    }
    return response;
  },
  (error: AxiosError | any) => {
    // 1. 타임아웃이나 Socket 연결 끊김 (ECONNABORTED, ECONNRESET)
    if (error.code === 'ECONNABORTED' || error.code === 'ECONNRESET') {
      const err = new Error('외부 서버의 응답이 지연되거나 혼잡합니다. 잠시 후 다시 시도해주세요.') as any;
      err.status = 504; // Gateway Timeout
      err.originalError = error;
      
      logger.error({ url: error.config?.url, code: error.code }, 'External API Timeout / Connection Reset');
      return Promise.reject(err);
    }

    // 2. 외부 API에서 명시적인 에러 응답(4xx, 5xx)을 준 경우
    if (error.response) {
      const status = error.response.status;
      // 외부 서버가 보내준 에러 메시지 추출 시도
      const message = error.response.data?.message || error.message;

      const err = new Error(message) as any;
      err.status = status;
      err.originalError = error;
      err.data = error.response.data;

      logger.error({
        url: error.config?.url,
        status,
        message,
        data: error.response.data
      }, 'External API Response Error');

      return Promise.reject(err);
    }

    // 3. 그 외 알 수 없는 에러 (네트워크 단절 등)
    const err = new Error(error.message || '알 수 없는 에러가 발생했습니다.') as any;
    err.status = 500;
    err.originalError = error;
    
    logger.error({ url: error.config?.url, message: err.message }, 'External API Unknown Error');
    return Promise.reject(err);
  }
);

/**
 * httpClient 확장 유틸리티
 */
export default Object.assign(httpClient, {
  /**
   * HTTP 메소드에 따라 자동으로 `data`와 `params`를 매핑해주는 만능 요청 래퍼입니다.
   * 기존 NestJS 유틸리티의 request() 패턴을 계승합니다.
   * 
   * @param url - 요청 URL
   * @param method - HTTP 메소드 (기본 GET)
   * @param options - 추가 헤더 및 요청 데이터
   * @returns AxiosResponse
   */
  async request(
    url: string,
    method: string = 'GET',
    options: RequestOptions = {}
  ): Promise<AxiosResponse> {
    if (!url) throw new Error('URL이 필요합니다.');
    if (!method) throw new Error('HTTP Method가 필요합니다.');

    const { headers, data } = options;
    const upperMethod = method.toUpperCase() as Method;

    const config: AxiosRequestConfig = {
      method: upperMethod,
      url,
      headers: headers || undefined,
      // GET 방식이면 query string(params)으로, 그 외엔 body(data)로 자동 분기
      ...(upperMethod === 'GET' ? { params: data } : { data })
    };

    try {
      return await httpClient(config);
    } catch (error) {
      // 인터셉터에서 이미 에러 로깅/포맷팅을 거쳐옴
      throw error;
    }
  }
});
