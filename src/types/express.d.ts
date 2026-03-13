export interface TokenPayload {
  userId: string;
  role?: string;
  [key: string]: any;
}

declare global {
  namespace Express {
    export interface Request {
      user?: TokenPayload;
    }
  }
}
