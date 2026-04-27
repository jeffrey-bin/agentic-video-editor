import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('exports a colocated component contract', () => {
    expect(App).toBeTypeOf('function');
  });
});
