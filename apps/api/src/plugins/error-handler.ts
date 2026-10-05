import { Elysia } from 'elysia';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const errorHandlerPlugin = new Elysia({ name: 'plugin.error-handler' }).onError(
  { as: 'global' },
  ({ code, error, set }) => {
    if (error instanceof ZodError) {
      set.status = 422;
      return {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
        },
        issues: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      };
    }

    if (code === 'VALIDATION') {
      set.status = 422;
      return {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
        },
        issues: (error as any).all?.map((err: any) => ({
          path: err.path,
          message: err.message,
        })) || [{ path: '', message: error.message }],
      };
    }

    if (code === 'NOT_FOUND') {
      set.status = 404;
      return {
        error: {
          code: 'NOT_FOUND',
          message: error.message || 'Route not found',
        },
      };
    }

    if (error instanceof AppError) {
      set.status = error.statusCode;
      return {
        error: {
          code: error.code,
          message: error.message,
        },
      };
    }

    const statusCode = typeof set.status === 'number' && set.status >= 400 ? set.status : 500;
    set.status = statusCode;

    const errorObj = error as Record<string, unknown>;
    const errorMessage =
      typeof errorObj?.message === 'string' ? errorObj.message : 'Internal server error';
    const errorCode =
      typeof errorObj?.code === 'string' ? errorObj.code : 'INTERNAL_SERVER_ERROR';

    return {
      error: {
        code: errorCode,
        message: errorMessage,
      },
    };
  }
);
