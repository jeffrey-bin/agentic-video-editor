import { describe, expect, it } from 'vitest';
import { ExportPanel } from './ExportPanel';

describe('ExportPanel', () => {
  it('exports a colocated component contract', () => {
    expect(ExportPanel).toBeTypeOf('function');
  });
});
