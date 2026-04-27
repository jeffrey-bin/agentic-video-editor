import { useEffect, useMemo, useRef, useState } from 'react';
import { Captions, Layers, Minus, Plus, Scissors, SplitSquareHorizontal, Trash2 } from 'lucide-react';
import { buildClipFilmstripCells } from '../media/filmstrip';
import { collectSnapCandidates, getClipBounds, pixelsToTime, snapTime } from './snapping';
import { addTimelineTrack, deleteTimelineTrack } from './operations';
import {
  BASE_TIMELINE_PIXELS_PER_SECOND,
  TIMELINE_ZOOM_MAX,
  TIMELINE_ZOOM_MIN,
  buildRulerTicks,
  getTimelineContentWidth,
  getTimelineZoomMin
} from './viewport';
import {
  addCaptionCommand,
  deleteClipCommand,
  executeTimelineCommand,
  moveClipCommand,
  splitClipCommand,
  trimClipCommand
} from './commands';
import type { AssetView } from '../media/asset-view';
import type { Clip, Project, Timeline } from '../project/types';

type Props = {
  project: Project;
  assetViews: AssetView[];
  zoom: number;
  setZoom: (zoom: number) => void;
  playheadTime: number;
  setPlayheadTime: (time: number) => void;
  selectedClipId?: string;
  setSelectedClipId: (id?: string) => void;
  onTimelineChange: (timeline: Timeline) => void;
};

const TRACK_HEIGHT = 70;
const TRACK_LABEL_WIDTH = 104;

export const TimelinePanel = ({
  project,
  assetViews,
  zoom,
  setZoom,
  playheadTime,
  setPlayheadTime,
  selectedClipId,
  setSelectedClipId,
  onTimelineChange
}: Props) => {
  const timelineRef = useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = useState(1000);
  const contentDuration = Math.max(project.timeline.duration, playheadTime, 1);
  const timeViewportWidth = Math.max(320, viewportWidth - TRACK_LABEL_WIDTH);
  const minZoom = getTimelineZoomMin({ duration: contentDuration, containerWidth: timeViewportWidth });
  const effectiveZoom = Math.max(minZoom, Math.min(TIMELINE_ZOOM_MAX, zoom));
  const pixelsPerSecond = BASE_TIMELINE_PIXELS_PER_SECOND * effectiveZoom;
  const timeAreaWidth = getTimelineContentWidth({
    duration: contentDuration,
    containerWidth: timeViewportWidth,
    pixelsPerSecond,
    zoomLevel: effectiveZoom,
    minZoom
  });
  const displayDuration = timeAreaWidth / pixelsPerSecond;
  const width = TRACK_LABEL_WIDTH + timeAreaWidth;
  const rulerTicks = useMemo(
    () => buildRulerTicks({ duration: displayDuration, pixelsPerSecond, fps: project.timeline.fps }),
    [displayDuration, pixelsPerSecond, project.timeline.fps]
  );
  const filmstripByAsset = useMemo(() => new Map(assetViews.map((view) => [view.asset.id, view.filmstrip])), [assetViews]);

  useEffect(() => {
    const element = timelineRef.current;
    if (!element) return;
    const update = () => setViewportWidth(element.clientWidth || 1000);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const scrubToClientX = (clientX: number) => {
    if (!timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const x = clientX - rect.left + timelineRef.current.scrollLeft - TRACK_LABEL_WIDTH;
    setPlayheadTime(Math.max(0, Math.min(displayDuration, pixelsToTime(x, pixelsPerSecond))));
    setSelectedClipId(undefined);
  };

  const handleScrub = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('[data-testid="timeline-clip"]')) return;
    event.preventDefault();
    scrubToClientX(event.clientX);

    const move = (moveEvent: PointerEvent) => {
      scrubToClientX(moveEvent.clientX);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const startGesture = (event: React.PointerEvent, clip: Clip, mode: 'move' | 'trim-left' | 'trim-right') => {
    event.stopPropagation();
    setSelectedClipId(clip.id);
    const startX = event.clientX;
    const original = { ...clip };
    const gestureTimeline = project.timeline;

    const move = (moveEvent: PointerEvent) => {
      const delta = pixelsToTime(moveEvent.clientX - startX, pixelsPerSecond);
      try {
        if (mode === 'move') {
          const start = snapTime(Math.max(0, original.start + delta), collectSnapCandidates(gestureTimeline, playheadTime), 0.18);
          onTimelineChange(
            executeTimelineCommand(
              gestureTimeline,
              moveClipCommand(
                clip.id,
                gestureTimeline.tracks.find((track) => track.clips.some((candidate) => candidate.id === clip.id))?.id ?? '',
                Number(start.toFixed(3))
              )
            )
          );
          return;
        }

        if (mode === 'trim-left') {
          const maxDelta = original.duration - 0.05;
          const clampedDelta = Math.max(-original.start, Math.min(maxDelta, delta));
          onTimelineChange(
            executeTimelineCommand(gestureTimeline, trimClipCommand(clip.id, 'left', Number((original.start + clampedDelta).toFixed(3))))
          );
          return;
        }

        const rightEdge = Number(Math.max(original.start + 0.05, original.start + original.duration + delta).toFixed(3));
        onTimelineChange(executeTimelineCommand(gestureTimeline, trimClipCommand(clip.id, 'right', rightEdge)));
      } catch {
        // Pointer gestures can briefly request invalid trims near clip boundaries.
      }
    };

    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const splitSelected = () => {
    if (!selectedClipId) return;
    try {
      onTimelineChange(executeTimelineCommand(project.timeline, splitClipCommand(selectedClipId, playheadTime)));
    } catch {
      // Split is only valid inside selected clip bounds.
    }
  };

  const addCaption = () => {
    const captionTrack = project.timeline.tracks.find((track) => track.type === 'caption');
    if (!captionTrack) return;
    onTimelineChange(executeTimelineCommand(project.timeline, addCaptionCommand(captionTrack.id, playheadTime, 3, 'Manual caption')));
  };

  const deleteSelected = () => {
    if (!selectedClipId) return;
    onTimelineChange(executeTimelineCommand(project.timeline, deleteClipCommand(selectedClipId)));
    setSelectedClipId(undefined);
  };

  const addVideoTrack = () => {
    onTimelineChange(addTimelineTrack(project.timeline, 'video'));
  };

  const deleteTrack = (trackId: string) => {
    try {
      onTimelineChange(deleteTimelineTrack(project.timeline, trackId));
    } catch {
      // Keep at least one track of each type available in the MVP workspace.
    }
  };

  return (
    <section className="timeline-shell">
      <div className="timeline-toolbar">
        <div className="timeline-title">
          <Scissors size={17} />
          <strong>Timeline</strong>
        </div>
        <button
          className="tool-button"
          data-testid="split-clip"
          onClick={splitSelected}
          disabled={!selectedClipId}
          title="Split selected clip at playhead"
        >
          <SplitSquareHorizontal size={16} />
          Split
        </button>
        <button className="tool-button" data-testid="add-caption" onClick={addCaption} title="Add caption at playhead">
          <Captions size={16} />
          Caption
        </button>
        <button className="tool-button" data-testid="add-video-track" onClick={addVideoTrack} title="Add video track">
          <Layers size={16} />
          Video track
        </button>
        <button
          className="tool-button"
          data-testid="delete-selected-clip"
          onClick={deleteSelected}
          disabled={!selectedClipId}
          title="Delete selected clip"
        >
          <Trash2 size={16} />
          Delete
        </button>
        <div className="zoom-controls">
          <button
            className="icon-button"
            data-testid="zoom-out"
            onClick={() => setZoom(Math.max(TIMELINE_ZOOM_MIN, effectiveZoom / 1.25))}
            title="Zoom out"
          >
            <Minus size={15} />
          </button>
          <span>{Math.round(effectiveZoom * 100)}%</span>
          <button
            className="icon-button"
            data-testid="zoom-in"
            onClick={() => setZoom(Math.min(TIMELINE_ZOOM_MAX, effectiveZoom * 1.25))}
            title="Zoom in"
          >
            <Plus size={15} />
          </button>
        </div>
      </div>

      <div className="timeline-scroll" ref={timelineRef} data-testid="timeline-scroll">
        <div
          className="timeline-canvas"
          style={{ width, height: Math.max(260, 32 + project.timeline.tracks.length * TRACK_HEIGHT) }}
          onPointerDown={handleScrub}
        >
          <div className="ruler" style={{ width }}>
            {rulerTicks.map((tick) => (
              <span
                className={`ruler-tick ${tick.showLabel ? 'labeled' : ''}`}
                data-testid={tick.showLabel ? 'ruler-label' : 'ruler-tick'}
                key={tick.time}
                style={{ left: TRACK_LABEL_WIDTH + tick.left }}
              >
                {tick.label}
              </span>
            ))}
          </div>
          <div
            className="playhead"
            data-testid="timeline-playhead"
            style={{ transform: `translateX(${TRACK_LABEL_WIDTH + playheadTime * pixelsPerSecond}px)` }}
          />

          {project.timeline.tracks.map((track, trackIndex) => (
            <div
              className="timeline-track"
              key={track.id}
              data-testid="timeline-track"
              data-track-id={track.id}
              style={{ top: 32 + trackIndex * TRACK_HEIGHT, width }}
            >
              <div className="track-label">
                <span>{track.name}</span>
                <button
                  className="track-delete-button"
                  data-testid="delete-track"
                  onClick={() => deleteTrack(track.id)}
                  title={`Delete ${track.name}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <div className="track-lane">
                {track.clips.map((clip) => {
                  const bounds = getClipBounds(clip, pixelsPerSecond);
                  const filmstrip = clip.assetId
                    ? buildClipFilmstripCells({
                        clip,
                        clipWidth: bounds.width,
                        available: filmstripByAsset.get(clip.assetId) ?? []
                      })
                    : [];
                  return (
                    <div
                      className={`timeline-clip ${clip.type} ${selectedClipId === clip.id ? 'selected' : ''}`}
                      key={clip.id}
                      data-testid="timeline-clip"
                      data-clip-id={clip.id}
                      data-clip-type={clip.type}
                      data-clip-start={clip.start.toFixed(3)}
                      style={{ left: bounds.left, width: bounds.width }}
                      onPointerDown={(event) => startGesture(event, clip, 'move')}
                    >
                      {clip.type === 'video' && (
                        <div
                          className="clip-filmstrip"
                          style={{ gridTemplateColumns: `repeat(${Math.max(1, filmstrip.length)}, minmax(0, 1fr))` }}
                        >
                          {filmstrip.map((thumb, index) => (
                            <img src={thumb.dataUrl} alt="" key={`${clip.id}-${index}-${thumb.targetTimestamp}`} />
                          ))}
                        </div>
                      )}
                      {clip.type === 'caption' && <span>{clip.text}</span>}
                      {clip.type === 'video' && <span className="clip-label">{clip.id}</span>}
                      <button
                        className="clip-delete-button"
                        data-testid="delete-clip"
                        onPointerDown={(deleteEvent) => deleteEvent.stopPropagation()}
                        onClick={() => {
                          onTimelineChange(executeTimelineCommand(project.timeline, deleteClipCommand(clip.id)));
                          setSelectedClipId(undefined);
                        }}
                        title="Delete clip"
                      >
                        <Trash2 size={12} />
                      </button>
                      <button
                        className="trim-handle left"
                        data-testid="trim-left"
                        onPointerDown={(event) => startGesture(event, clip, 'trim-left')}
                        title="Trim left"
                      />
                      <button
                        className="trim-handle right"
                        data-testid="trim-right"
                        onPointerDown={(event) => startGesture(event, clip, 'trim-right')}
                        title="Trim right"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
