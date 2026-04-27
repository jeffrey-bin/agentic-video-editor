import { describe, expect, it } from 'vitest';
import { createInitialProject } from './session';
import { createEmptyProject } from './migrations';
import { ProjectStore } from './store';

const memoryStorage = (initial?: Record<string, string>) => {
  const values = new Map(Object.entries(initial ?? {}));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    }
  };
};

describe('project session startup', () => {
  it('starts with a fresh session project by default instead of restoring local storage', () => {
    const stored = createEmptyProject('Previous Project');
    stored.timeline.tracks[0].clips.push({ id: 'old-clip', type: 'video', assetId: 'old-asset', start: 0, duration: 5 });
    const store = new ProjectStore(memoryStorage({ 'agentic-video-workbench/project': JSON.stringify(stored) }));

    const project = createInitialProject({ store });

    expect(project.name).toBe('Agentic Video Workbench Session');
    expect(project.timeline.tracks.flatMap((track) => track.clips)).toHaveLength(0);
  });

  it('can explicitly load the saved local project when requested', () => {
    const stored = createEmptyProject('Saved Project');
    stored.timeline.tracks[0].clips.push({ id: 'saved-clip', type: 'video', assetId: 'asset-1', start: 0, duration: 5 });
    const store = new ProjectStore(memoryStorage({ 'agentic-video-workbench/project': JSON.stringify(stored) }));

    const project = createInitialProject({ store, restoreSavedProject: true });

    expect(project.name).toBe('Saved Project');
    expect(project.timeline.tracks.flatMap((track) => track.clips).map((clip) => clip.id)).toEqual(['saved-clip']);
  });
});
