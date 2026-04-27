import { describe, expect, it } from 'vitest';
import { AgentPanel } from './AgentPanel';

describe('AgentPanel', () => {
  it('exports a colocated component contract', () => {
    expect(AgentPanel).toBeTypeOf('function');
  });
});
