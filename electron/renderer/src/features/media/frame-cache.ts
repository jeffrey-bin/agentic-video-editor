export type DisposableFrame<T> = T & { close?: () => void };

export const makeFrameCacheKey = (assetId: string, sourceTime: number, width: number, height: number): string =>
  `${assetId}:${sourceTime.toFixed(3)}:${Math.round(width)}x${Math.round(height)}`;

export class FrameCache<T extends { close?: () => void } | unknown> {
  private readonly entries = new Map<string, T>();

  constructor(private readonly maxEntries = 80) {}

  get(key: string): T | undefined {
    const value = this.entries.get(key);
    if (value === undefined) return undefined;

    this.entries.delete(key);
    this.entries.set(key, value);
    return value;
  }

  set(key: string, value: T): void {
    if (this.entries.has(key)) {
      this.dispose(this.entries.get(key));
      this.entries.delete(key);
    }

    this.entries.set(key, value);
    while (this.entries.size > this.maxEntries) {
      const oldestKey = this.entries.keys().next().value as string | undefined;
      if (!oldestKey) break;
      this.dispose(this.entries.get(oldestKey));
      this.entries.delete(oldestKey);
    }
  }

  deleteByPrefix(prefix: string): void {
    for (const key of [...this.entries.keys()]) {
      if (key.startsWith(prefix)) {
        this.dispose(this.entries.get(key));
        this.entries.delete(key);
      }
    }
  }

  clear(): void {
    for (const value of this.entries.values()) {
      this.dispose(value);
    }
    this.entries.clear();
  }

  get size(): number {
    return this.entries.size;
  }

  private dispose(value: T | undefined): void {
    if (value && typeof value === 'object' && 'close' in value && typeof value.close === 'function') {
      value.close();
    }
  }
}
