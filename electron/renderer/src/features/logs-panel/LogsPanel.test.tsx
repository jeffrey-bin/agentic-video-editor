import { describe, expect, it } from 'vitest';
import { LogsPanel } from './LogsPanel';

describe('LogsPanel', () => {
  it('exports a colocated component contract', () => {
    expect(LogsPanel).toBeTypeOf('function');
  });
});
