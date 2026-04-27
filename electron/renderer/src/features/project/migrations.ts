import type { Project } from './types';

export const PROJECT_VERSION = 1;

export const createEmptyProject = (name = 'Untitled Workbench'): Project => {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    name,
    version: PROJECT_VERSION,
    assets: [],
    timeline: {
      duration: 30,
      fps: 30,
      tracks: [
        { id: 'video-track-1', type: 'video', name: 'Video 1', clips: [] },
        { id: 'caption-track-1', type: 'caption', name: 'Captions', clips: [] },
        { id: 'overlay-track-1', type: 'overlay', name: 'Stickers', clips: [] }
      ]
    },
    createdAt: now,
    updatedAt: now
  };
};

export const migrateProject = (project: Project): Project => {
  const tracks = project.timeline.tracks.some((track) => track.type === 'overlay')
    ? project.timeline.tracks
    : [...project.timeline.tracks, { id: 'overlay-track-1', type: 'overlay' as const, name: 'Stickers', clips: [] }];

  if (project.version === PROJECT_VERSION) {
    return {
      ...project,
      timeline: {
        ...project.timeline,
        tracks
      }
    };
  }

  return {
    ...project,
    version: PROJECT_VERSION,
    timeline: {
      fps: project.timeline.fps || 30,
      duration: project.timeline.duration || 30,
      tracks
    }
  };
};
