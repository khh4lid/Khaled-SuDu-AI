import type { ErrorRequestHandler } from 'express';
import type { ApiErrorBody } from '../../../shared/contracts.ts';
import { AppError } from '../errors.ts';
import type { Log } from './requestLog.ts';

/** The one place where failures become responses, so every error has the same shape. */
export function errorHandler(log: Log): ErrorRequestHandler {
  return (error, _req, res, next) => {
    if (res.headersSent) return next(error);

    const { status, code, message, fields } = toAppError(error);
    const requestId = res.locals.requestId as string;
    // Details of unexpected failures go to the log, never to the client.
    if (status >= 500) log({ level: 'error', requestId, error: String(error?.stack ?? error) });

    const body: ApiErrorBody = { error: { code, message, ...(fields && { fields }), requestId } };
    res.status(status).json(body);
  };
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  // Express marks the errors that a request caused, such as broken JSON or a malformed address.
  const { type, status = 500 } = (error ?? {}) as { type?: string; status?: number };
  if (type === 'entity.parse.failed') return new AppError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  if (type === 'entity.too.large') return new AppError(413, 'TOO_LARGE', 'The request body is too large.');
  if (status >= 400 && status < 500)
    return new AppError(status, 'BAD_REQUEST', 'The server could not read this request.');

  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong on the server. Try again in a moment.');
}
