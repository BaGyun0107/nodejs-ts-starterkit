import { Request, Response, NextFunction } from 'express';

// 비동기 라우트 핸들러를 감싸서 Promise 거절(Rejection) 에러를 캐치하는 유틸리티
export const asyncErrorWrapper = (fn: (req: Request, res: Response, next: NextFunction) => Promise<any> | void) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
