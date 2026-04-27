import { describe, expect, it } from 'vitest';
import { createEmptyProject } from './migrations';

describe('project migrations', () => {
  it('creates the Phase 1 track set', () => {
    const project = createEmptyProject('Phase 1');

    expect(project.timeline.tracks.map((track) => track.type)).toEqual(['video', 'caption', 'overlay']);
  });
});
