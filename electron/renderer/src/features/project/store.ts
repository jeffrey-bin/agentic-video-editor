import { migrateProject } from './migrations';
import { projectSchema } from './schema';
import type { Project } from './types';

const STORAGE_KEY = 'agentic-video-workbench/project';

export class ProjectStore {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = window.localStorage) {}

  load(): Project | null {
    const raw = this.storage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = projectSchema.parse(JSON.parse(raw));
    return migrateProject(parsed);
  }

  save(project: Project): Project {
    const next = { ...project, updatedAt: new Date().toISOString() };
    projectSchema.parse(next);
    this.storage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  clear(): void {
    this.storage.removeItem(STORAGE_KEY);
  }
}
