import type { Set } from 'elysia';

export interface ValidationIssue {
  path?: Array<string | number>;
  message?: string;
  [key: string]: unknown;
}

/** 422. Shape is fixed by AGENTS.md: `{ error: { code, message, issues } }`. */
export function validationError(set: Set, message: string, issues?: ValidationIssue[]): void {
  set.status = 422;
  set.body = { error: { code: 'VALIDATION_ERROR', message, ...(issues ? { issues } : {}) } };
}

export function notFound(set: Set, resource: string, id: string): void {
  set.status = 404;
  set.body = { error: { code: 'NOT_FOUND', message: `${resource} with ID "${id}" was not found` } };
}

export function internalError(set: Set, message = 'Failed to process request'): void {
  set.status = 500;
  set.body = { error: { code: 'INTERNAL_ERROR', message } };
}
