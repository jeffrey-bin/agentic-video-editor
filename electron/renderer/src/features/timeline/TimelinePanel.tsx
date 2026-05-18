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
    <section className="grid min-h-0 grid-rows-[48px_1fr] border-t border-[#1f2a33] bg-[#0b1116]">
      <div className="flex items-center justify-between gap-3 border-b border-[#1f2a33] px-[14px]">
        <div className="flex items-center gap-[9px]">
          <Scissors size={17} />
          <strong>Timeline</strong>
        </div>
        <button
          className="min-h-[30px] text-xs"
          data-testid="split-clip"
          onClick={splitSelected}
          disabled={!selectedClipId}
          title="Split selected clip at playhead"
        >
          <SplitSquareHorizontal size={16} />
          Split
        </button>
        <button className="min-h-[30px] text-xs" data-testid="add-caption" onClick={addCaption} title="Add caption at playhead">
          <Captions size={16} />
          Caption
        </button>
        <button className="min-h-[30px] text-xs" data-testid="add-video-track" onClick={addVideoTrack} title="Add video track">
          <Layers size={16} />
          Video track
        </button>
        <button
          className="min-h-[30px] text-xs"
          data-testid="delete-selected-clip"
          onClick={deleteSelected}
          disabled={!selectedClipId}
          title="Delete selected clip"
        >
          <Trash2 size={16} />
          Delete
        </button>
        <div className="ml-auto flex items-center gap-2 text-xs text-[#9fb0bd]">
          <button
            className="h-[34px] w-[34px] flex-none p-0"
            data-testid="zoom-out"
            onClick={() => setZoom(Math.max(TIMELINE_ZOOM_MIN, effectiveZoom / 1.25))}
            title="Zoom out"
          >
            <Minus size={15} />
          </button>
          <span>{Math.round(effectiveZoom * 100)}%</span>
          <button
            className="h-[34px] w-[34px] flex-none p-0"
            data-testid="zoom-in"
            onClick={() => setZoom(Math.min(TIMELINE_ZOOM_MAX, effectiveZoom * 1.25))}
            title="Zoom in"
          >
            <Plus size={15} />
          </button>
        </div>
      </div>

      <div
        className="relative overflow-auto [scrollbar-color:#2a3b47_#0b1116] [scrollbar-gutter:stable] [scrollbar-width:thin] [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:border [&::-webkit-scrollbar-thumb]:border-[#0b1116] [&::-webkit-scrollbar-thumb]:bg-[#263846] hover:[&::-webkit-scrollbar-thumb]:bg-[#3a5465] [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-[#0b1116]"
        ref={timelineRef}
        data-testid="timeline-scroll"
      >
        <div
          className="relative h-full min-h-[260px]"
          style={{ width, height: Math.max(260, 32 + project.timeline.tracks.length * TRACK_HEIGHT) }}
          onPointerDown={handleScrub}
        >
          <div className="sticky top-0 z-[3] h-8 border-b border-[#1f2a33] bg-[#0b1116]" style={{ width }}>
            {rulerTicks.map((tick) => (
              <span
                className={`absolute top-2 h-[22px] translate-x-[-1px] text-[11px] ${
                  tick.showLabel ? 'w-[54px] text-[#8796a1]' : 'w-px text-[#7f94a3]'
                }`}
                data-testid={tick.showLabel ? 'ruler-label' : 'ruler-tick'}
                key={tick.time}
                style={{ left: TRACK_LABEL_WIDTH + tick.left }}
              >
                {tick.label}
                <i
                  aria-hidden="true"
                  className={`absolute left-0 top-3 w-px ${tick.showLabel ? 'h-[220px] bg-[#16222b]' : 'h-2 bg-[#25313b]'}`}
                />
              </span>
            ))}
          </div>
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-[4] w-[2px] bg-[#65d6c3]"
            data-testid="timeline-playhead"
            style={{ transform: `translateX(${TRACK_LABEL_WIDTH + playheadTime * pixelsPerSecond}px)` }}
          >
            <i
              aria-hidden="true"
              className="absolute top-[25px] left-[-5px] h-0 w-0 border-x-[6px] border-t-[8px] border-x-transparent border-t-[#65d6c3]"
            />
          </div>

          {project.timeline.tracks.map((track, trackIndex) => (
            <div
              className="absolute left-0 h-[70px] border-b border-[#17232c]"
              key={track.id}
              data-testid="timeline-track"
              data-track-id={track.id}
              style={{ top: 32 + trackIndex * TRACK_HEIGHT, width }}
            >
              <div className="sticky left-0 z-[2] flex h-[70px] w-[104px] items-center justify-between gap-1.5 border-r border-[#1f2a33] bg-[#0d151b] p-3 text-xs text-[#a7bac7]">
                <span className="min-w-0 overflow-hidden text-ellipsis">{track.name}</span>
                <button
                  className="h-6 min-h-0 w-6 flex-none border border-[#26343f] bg-[#111b22] p-0 text-[#c7d6df]"
                  data-testid="delete-track"
                  onClick={() => deleteTrack(track.id)}
                  title={`Delete ${track.name}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <div className="absolute inset-[7px_0_7px_104px]">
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
                      className={`group absolute top-0 bottom-0 min-w-5 cursor-grab overflow-hidden rounded-[7px] border ${
                        clip.type === 'caption'
                          ? 'flex items-center border-[#6b5a94] bg-[#2b243d] px-4 text-xs text-[#f4eeff]'
                          : 'border-[#355262] bg-[#14323d]'
                      } ${selectedClipId === clip.id ? 'selected outline-offset-1 [outline:2px_solid_#67d6c2]' : ''}`}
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
                          className="pointer-events-none grid h-full w-full"
                          style={{ gridTemplateColumns: `repeat(${Math.max(1, filmstrip.length)}, minmax(0, 1fr))` }}
                        >
                          {filmstrip.map((thumb, index) => (
                            <img
                              className="pointer-events-none h-full min-w-0 object-cover opacity-[0.88]"
                              src={thumb.dataUrl}
                              alt=""
                              key={`${clip.id}-${index}-${thumb.targetTimestamp}`}
                            />
                          ))}
                        </div>
                      )}
                      {clip.type === 'caption' && <span className="pointer-events-none">{clip.text}</span>}
                      {clip.type === 'video' && (
                        <span className="pointer-events-none absolute bottom-1.5 left-2 text-[11px] text-white [text-shadow:0_1px_2px_black]">
                          {clip.id}
                        </span>
                      )}
                      <button
                        className={`absolute top-1 right-[5px] h-[18px] min-h-0 w-[18px] border-0 bg-[rgba(7,12,16,0.58)] p-0 text-[#c7d6df] transition-opacity duration-[120ms] group-hover:opacity-100 ${
                          selectedClipId === clip.id ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
                        }`}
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
                        className="absolute top-0 bottom-0 left-0 min-h-0 w-2 cursor-ew-resize rounded-none border-0 bg-[rgba(255,255,255,0.16)] p-0"
                        data-testid="trim-left"
                        onPointerDown={(event) => startGesture(event, clip, 'trim-left')}
                        title="Trim left"
                      />
                      <button
                        className="absolute top-0 right-0 bottom-0 min-h-0 w-2 cursor-ew-resize rounded-none border-0 bg-[rgba(255,255,255,0.16)] p-0"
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
