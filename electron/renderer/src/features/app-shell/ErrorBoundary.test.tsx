import { describe, expect, it } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

describe('ErrorBoundary', () => {
  it('exports a colocated component contract', () => {
    expect(ErrorBoundary).toBeTypeOf('function');
  });
});
