import { useCallback, useMemo, useState } from 'react';
import { rendererErrorStore } from '@shared/observability/error-store';
import { rendererLogger } from '@shared/observability/logger';
import { createInitialProject } from '../../project/session';
import { ProjectStore } from '../../project/store';
import type { Project } from '../../project/types';

export type CommitProject = (next: Project, options?: { persist?: boolean }) => void;

const makeInitialProject = (store: ProjectStore): Project => {
  try {
    return createInitialProject({ store });
  } catch (error) {
    rendererErrorStore.capture('storage', error);
    return createInitialProject();
  }
};

export const useProjectSession = () => {
  const store = useMemo(() => new ProjectStore(), []);
  const [project, setProject] = useState<Project>(() => makeInitialProject(store));

  const commitProject = useCallback<CommitProject>(
    (next, options = {}) => {
      const updated = { ...next, updatedAt: new Date().toISOString() };
      const committed = options.persist ? store.save(updated) : updated;
      setProject(committed);
    },
    [store]
  );

  const saveProjectSnapshot = useCallback(() => {
    commitProject(project, { persist: true });
    rendererLogger.info('project.save', 'Project snapshot saved to local JSON.');
  }, [commitProject, project]);

  const clearSavedProject = useCallback(() => {
    store.clear();
    rendererLogger.info('project.clear_saved', 'Saved local project snapshot cleared.');
  }, [store]);

  return {
    project,
    commitProject,
    saveProjectSnapshot,
    clearSavedProject
  };
};
