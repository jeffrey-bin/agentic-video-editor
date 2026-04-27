import { useCallback, useMemo, useState } from 'react';
import { executeTimelineCommand, insertClipCommand } from '../../timeline/commands';
import type { Clip, Project, Timeline } from '../../project/types';
import type { CommitProject } from './useProjectSession';

type UseTimelineControllerOptions = {
  project: Project;
  commitProject: CommitProject;
};

export const useTimelineController = ({ project, commitProject }: UseTimelineControllerOptions) => {
  const [selectedClipId, setSelectedClipId] = useState<string | undefined>();
  const [playheadTime, setPlayheadTime] = useState(0);
  const [zoom, setZoom] = useState(0.1);

  const changeTimeline = useCallback(
    (timeline: Timeline) => {
      const selectedStillExists = selectedClipId
        ? timeline.tracks.some((track) => track.clips.some((clip) => clip.id === selectedClipId))
        : true;
      if (!selectedStillExists) setSelectedClipId(undefined);
      setPlayheadTime((current) => Math.max(0, Math.min(current, timeline.duration)));
      commitProject({ ...project, timeline });
    },
    [commitProject, project, selectedClipId]
  );

  const addAssetToTimeline = useCallback(
    (assetId: string) => {
      const asset = project.assets.find((candidate) => candidate.id === assetId);
      const videoTrack = project.timeline.tracks.find((track) => track.type === 'video');
      if (!asset || !videoTrack) return;

      const clipId = `clip-${asset.id}-${Date.now()}`;
      const nextTimeline = executeTimelineCommand(
        project.timeline,
        insertClipCommand(videoTrack.id, {
          id: clipId,
          assetId: asset.id,
          type: 'video',
          start: playheadTime,
          duration: asset.duration,
          sourceStart: 0,
          sourceDuration: asset.duration
        })
      );
      setSelectedClipId(clipId);
      changeTimeline(nextTimeline);
    },
    [changeTimeline, playheadTime, project]
  );

  const approveTimeline = useCallback(
    (timeline: Timeline) => {
      commitProject({ ...project, timeline });
    },
    [commitProject, project]
  );

  const selectedClip = useMemo<Clip | undefined>(
    () => project.timeline.tracks.flatMap((track) => track.clips).find((clip) => clip.id === selectedClipId),
    [project.timeline.tracks, selectedClipId]
  );

  return {
    addAssetToTimeline,
    approveTimeline,
    changeTimeline,
    playheadTime,
    selectedClip,
    selectedClipId,
    setPlayheadTime,
    setSelectedClipId,
    setZoom,
    zoom
  };
};
