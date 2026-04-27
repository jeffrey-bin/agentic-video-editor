import type { ErrorCategory, ErrorRecord } from '../project/types';

export class ErrorStore {
  private errors: ErrorRecord[] = [];

  capture(category: ErrorCategory, error: unknown, context?: Record<string, unknown>): ErrorRecord {
    const normalized = error instanceof Error ? error : new Error(String(error));
    const record: ErrorRecord = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      category,
      message: normalized.message,
      stack: normalized.stack,
      context
    };
    this.errors = [...this.errors.slice(-199), record];
    return record;
  }

  read(): ErrorRecord[] {
    return this.errors;
  }
}

export const rendererErrorStore = new ErrorStore();
