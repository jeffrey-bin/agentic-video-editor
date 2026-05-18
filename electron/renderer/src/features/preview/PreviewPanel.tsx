import { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipBack } from 'lucide-react';
import { getPreviewPlaybackFps, quantizeTimelineTime } from './clock';
import { renderTimelinePreview } from './render-loop';
import type { MediabunnyFrameService } from '../media/mediabunny-adapter';
import type { Project } from '../project/types';

type Props = {
  project: Project;
  playheadTime: number;
  setPlayheadTime: (time: number) => void;
  frameService: MediabunnyFrameService;
};

export const PreviewPanel = ({ project, playheadTime, setPlayheadTime, frameService }: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(false);
  const playbackTickRef = useRef<{ wallTime: number } | null>(null);
  const playheadRef = useRef(playheadTime);
  const latestRenderInput = useRef({ timeline: project.timeline, time: playheadTime });
  const renderState = useRef({ running: false, pending: false, version: 0 });
  const unmounted = useRef(false);

  useEffect(() => {
    playheadRef.current = playheadTime;
  }, [playheadTime]);

  useEffect(() => {
    unmounted.current = false;
    const state = renderState.current;
    return () => {
      unmounted.current = true;
      state.version += 1;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    latestRenderInput.current = { timeline: project.timeline, time: playheadTime };
    renderState.current.version += 1;

    const drawError = (version: number) => {
      if (unmounted.current || version !== renderState.current.version) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#120e12';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffb4ab';
      ctx.font = '600 16px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Preview frame unavailable. Check diagnostics.', canvas.width / 2, canvas.height / 2);
    };

    const pump = async () => {
      const state = renderState.current;
      if (state.running) {
        state.pending = true;
        return;
      }

      state.running = true;
      try {
        do {
          state.pending = false;
          const version = state.version;
          const { timeline, time } = latestRenderInput.current;
          const playbackFps = getPreviewPlaybackFps(timeline.fps);
          const renderTime = quantizeTimelineTime(Math.min(time, timeline.duration), playbackFps);

          try {
            await renderTimelinePreview({
              canvas,
              timeline,
              time: renderTime,
              getFrame: (assetId, sourceTime, size) => frameService.getFrame(assetId, sourceTime, size),
              shouldRender: () => !unmounted.current && version === renderState.current.version
            });
          } catch {
            drawError(version);
          }
        } while (state.pending && !unmounted.current);
      } finally {
        state.running = false;
        if (state.pending && !unmounted.current) {
          void pump();
        }
      }
    };

    void pump();
  }, [project.timeline, playheadTime, frameService]);

  useEffect(() => {
    if (!playing) {
      playbackTickRef.current = null;
      return;
    }

    const playbackFps = getPreviewPlaybackFps(project.timeline.fps);
    const tickMs = Math.max(16, Math.round(1000 / playbackFps));
    playbackTickRef.current = { wallTime: performance.now() };
    let timer = 0;
    const tick = () => {
      const tickState = playbackTickRef.current;
      if (!tickState) return;
      const now = performance.now();
      const next = Math.min(project.timeline.duration, playheadRef.current + (now - tickState.wallTime) / 1000);
      const displayTime = next >= project.timeline.duration ? project.timeline.duration : quantizeTimelineTime(next, playbackFps);
      tickState.wallTime = now;
      playheadRef.current = displayTime;
      setPlayheadTime(displayTime);
      if (next >= project.timeline.duration) {
        setPlaying(false);
        return;
      }
      timer = window.setTimeout(tick, tickMs);
    };
    timer = window.setTimeout(tick, tickMs);

    return () => window.clearTimeout(timer);
  }, [playing, project.timeline.duration, project.timeline.fps, setPlayheadTime]);

  return (
    <section className="grid min-h-0 grid-rows-[62px_1fr] bg-[#0a0f13] px-[18px] pt-4 pb-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-[15px]">Preview Canvas</h2>
          <p className="mt-[3px] mb-0 text-xs leading-[1.35] text-[#899dac]">
            Timeline clock resolves clips, then the compositor draws frames and captions.
          </p>
        </div>
        <div className="flex items-center gap-[9px]">
          <button
            className="h-[34px] w-[34px] flex-none p-0"
            data-testid="seek-start"
            onClick={() => setPlayheadTime(0)}
            title="Seek to start"
          >
            <SkipBack size={17} />
          </button>
          <button
            className="h-[34px] w-[34px] flex-none border-[#3f7f72] bg-[#1b5f58] p-0 text-white"
            data-testid="preview-play-toggle"
            onClick={() => setPlaying((value) => !value)}
            title={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <span data-testid="preview-time">{playheadTime.toFixed(2)}s</span>
        </div>
      </div>
      <div className="grid min-h-0 place-items-center overflow-hidden rounded-lg border border-[#1e2a33] bg-[#05080b]">
        <canvas className="h-full max-h-full w-full object-contain" ref={canvasRef} data-testid="preview-canvas" width={960} height={540} />
      </div>
    </section>
  );
};
