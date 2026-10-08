import type { Context } from 'elysia';

export interface ValidationIssue {
  path?: Array<string | number>;
  message?: string;
  [key: string]: unknown;
}

/** 422. Shape is fixed by AGENTS.md: `{ error: { code, message, issues } }`. */
export function validationError(set: Context['set'], message: string, issues?: unknown) {
  set.status = 422;
  return {
    error: {
      code: 'VALIDATION_ERROR',
      message,
      ...(issues ? { issues } : {}),
    },
  };
}

export function notFound(set: Context['set'], resource: string, id: string) {
  set.status = 404;
  return {
    error: {
      code: 'NOT_FOUND',
      message: `${resource} with ID "${id}" was not found`,
    },
  };
}

export function internalError(set: Context['set'], message = 'Failed to process request') {
  set.status = 500;
  return {
    error: {
      code: 'INTERNAL_ERROR',
      message,
    },
  };
}
