import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  formatters: {
    level: (label) => {
      // 로그 레벨을 표시할 포맷 지정
      return { level: label };
    },
  },
  redact: {
    // 민감한 개인정보(PII) 마스킹 대상 지정
    paths: [
      'password',
      'token',
      'authorization',
      'cookie',
      'secret',
      '*.password',
      '*.token',
      '*.authorization',
      '*.cookie',
      '*.secret'
    ],
    // 마스킹 텍스트 설정
    censor: '[REDACTED]',
  },
});

