import { describe, expect, it } from 'vitest';
import { MediaLibraryPanel } from './MediaLibraryPanel';

describe('MediaLibraryPanel', () => {
  it('exports a colocated component contract', () => {
    expect(MediaLibraryPanel).toBeTypeOf('function');
  });
});
