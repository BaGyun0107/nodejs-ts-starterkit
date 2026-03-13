import { app } from './app';
import { config } from '@/config/unifiedConfig';
import { logger } from '@/utils/logger';

const PORT = config.server.port;

const server = app.listen(PORT, () => {
  logger.info(`서버 구동 완료: http://localhost:${PORT}`);
  logger.info(`API 문서: http://localhost:${PORT}/docs`);
});

const gracefulShutdown = () => {
  logger.info('서버 종료 시그널(SIGTERM/SIGINT) 수신, 안전하게 종료를 시도합니다...');
  server.close(() => {
    logger.info('모든 활성 연결이 정상적으로 닫혔습니다.');
    process.exit(0);
  });

  // 타임아웃 10초 내에 종료되지 않으면 강제 종료
  setTimeout(() => {
    logger.error('강제 종료: 정해진 시간 내에 연결을 닫지 못했습니다.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);
