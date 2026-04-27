import { describe, expect, it } from 'vitest';
import { useMediaImport } from './useMediaImport';

describe('useMediaImport', () => {
  it('exports a colocated hook contract', () => {
    expect(useMediaImport).toBeTypeOf('function');
  });
});
