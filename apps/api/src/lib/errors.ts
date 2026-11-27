export interface ApiFieldError {
  field: string;
  message: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly errors?: ApiFieldError[];
  public readonly details?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    options?: { errors?: ApiFieldError[]; details?: Record<string, unknown> },
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = options?.errors;
    this.details = options?.details;
  }
}

export const Errors = {
  badRequest: (msg: string, errors?: ApiFieldError[], details?: Record<string, unknown>) =>
    new AppError(400, 'BAD_REQUEST', msg, { errors, details }),
  unauthorized: (msg = 'Authentication required') => new AppError(401, 'UNAUTHORIZED', msg),
  forbidden: (msg = 'Insufficient permissions for this action') => new AppError(403, 'FORBIDDEN', msg),
  notFound: (entity: string, id?: string) =>
    new AppError(404, 'NOT_FOUND', id ? `${entity} (${id}) not found` : `${entity} not found`),
  conflict: (msg: string, details?: Record<string, unknown>) =>
    new AppError(409, 'CONFLICT', msg, { details }),
  locked: (msg: string) => new AppError(423, 'ACCOUNT_LOCKED', msg),
  unprocessable: (msg: string, errors?: ApiFieldError[], details?: Record<string, unknown>) =>
    new AppError(422, 'VALIDATION_FAILED', msg, { errors, details }),
};
