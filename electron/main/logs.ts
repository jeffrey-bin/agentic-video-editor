import { randomUUID } from 'node:crypto';
import type { LogEntry, LogLevel } from '@shared/project/types';

export class MainLogger {
  private entries: LogEntry[] = [];

  log(level: LogLevel, event: string, message: string, context?: Record<string, unknown>, runId?: string): LogEntry {
    const entry: LogEntry = {
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      level,
      event,
      message,
      context,
      runId
    };
    this.entries = [...this.entries.slice(-999), entry];
    return entry;
  }

  info(event: string, message: string, context?: Record<string, unknown>, runId?: string): LogEntry {
    return this.log('info', event, message, context, runId);
  }

  warn(event: string, message: string, context?: Record<string, unknown>, runId?: string): LogEntry {
    return this.log('warn', event, message, context, runId);
  }

  error(event: string, message: string, context?: Record<string, unknown>, runId?: string): LogEntry {
    return this.log('error', event, message, context, runId);
  }

  read(): LogEntry[] {
    return this.entries;
  }
}

export const mainLogger = new MainLogger();
