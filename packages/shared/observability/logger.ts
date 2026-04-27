import type { LogEntry, LogLevel } from '../project/types';

export class Logger {
  private entries: LogEntry[] = [];

  log(level: LogLevel, event: string, message: string, context?: Record<string, unknown>, runId?: string): LogEntry {
    const entry: LogEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      level,
      event,
      message,
      context,
      runId
    };
    this.entries = [...this.entries.slice(-499), entry];
    return entry;
  }

  debug(event: string, message: string, context?: Record<string, unknown>, runId?: string): LogEntry {
    return this.log('debug', event, message, context, runId);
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

export const rendererLogger = new Logger();
