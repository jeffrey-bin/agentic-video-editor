import { createEmptyProject } from './migrations';
import { ProjectStore } from './store';
import type { Project } from './types';

export type InitialProjectOptions = {
  store?: ProjectStore;
  restoreSavedProject?: boolean;
};

export const createInitialProject = ({ store = new ProjectStore(), restoreSavedProject = false }: InitialProjectOptions = {}): Project => {
  if (restoreSavedProject) {
    const saved = store.load();
    if (saved) return saved;
  }

  return createEmptyProject('Agentic Video Workbench Session');
};
