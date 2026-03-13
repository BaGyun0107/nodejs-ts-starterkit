export interface PaginationMeta {
  page: number;
  take: number;
  itemCount: number;
  pageCount: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  status: number;
  message?: string;
  data?: T;
  meta?: PaginationMeta;
}

export interface FieldError {
  field: string;
  message: string;
  code?: string;
  stack?: string;
}

export interface ApiError {
  success: false;
  status: number;
  error: {
    code: string;
    message: string;
    timestamp?: string;
    traceId?: string;
    details?: FieldError[];
  };
}
