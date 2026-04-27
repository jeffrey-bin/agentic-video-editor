import { describe, expect, it } from 'vitest';
import { useProjectSession } from './useProjectSession';

describe('useProjectSession', () => {
  it('exports a colocated hook contract', () => {
    expect(useProjectSession).toBeTypeOf('function');
  });
});
