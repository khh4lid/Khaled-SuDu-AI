/** An expected failure, with everything the client needs to know about it. */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string> | undefined;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const invalidInput = (fields: Record<string, string>) =>
  new AppError(400, 'INVALID_INPUT', Object.values(fields)[0] ?? 'Check the values you sent.', fields);

export const unauthorized = (message = 'Sign in to continue.') => new AppError(401, 'UNAUTHORIZED', message);

export const notFound = (message: string) => new AppError(404, 'NOT_FOUND', message);

export const conflict = (message: string) => new AppError(409, 'CONFLICT', message);
