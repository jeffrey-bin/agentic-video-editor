import { describe, expect, it } from 'vitest';
import { PreviewPanel } from './PreviewPanel';

describe('PreviewPanel', () => {
  it('exports a colocated component contract', () => {
    expect(PreviewPanel).toBeTypeOf('function');
  });
});
