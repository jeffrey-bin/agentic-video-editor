export type ClockListener = (time: number) => void;

export const getPreviewPlaybackFps = (timelineFps: number, maxFps = 24): number => {
  if (!Number.isFinite(timelineFps) || timelineFps <= 0) return maxFps;
  return Math.max(1, Math.min(maxFps, Math.round(timelineFps)));
};

export const quantizeTimelineTime = (time: number, fps: number): number => {
  const safeFps = getPreviewPlaybackFps(fps, Math.max(1, Math.round(fps || 24)));
  return Number((Math.floor(Math.max(0, time) * safeFps) / safeFps).toFixed(3));
};

export class TimelineClock {
  private listeners = new Set<ClockListener>();
  private startedAt = 0;
  private startTime = 0;
  private raf: number | null = null;
  private playing = false;

  currentTime = 0;

  constructor(
    private readonly duration: number,
    private readonly requestFrame = requestAnimationFrame,
    private readonly cancelFrame = cancelAnimationFrame
  ) {}

  play(): void {
    if (this.playing) return;
    this.playing = true;
    this.startedAt = performance.now();
    this.startTime = this.currentTime;
    this.tick();
  }

  pause(): void {
    this.playing = false;
    if (this.raf !== null) this.cancelFrame(this.raf);
    this.raf = null;
  }

  seek(time: number): void {
    this.currentTime = Math.max(0, Math.min(this.duration, time));
    this.emit();
  }

  subscribe(listener: ClockListener): () => void {
    this.listeners.add(listener);
    listener(this.currentTime);
    return () => this.listeners.delete(listener);
  }

  private tick = (): void => {
    if (!this.playing) return;
    const elapsed = (performance.now() - this.startedAt) / 1000;
    this.currentTime = Math.min(this.duration, this.startTime + elapsed);
    this.emit();

    if (this.currentTime >= this.duration) {
      this.pause();
      return;
    }

    this.raf = this.requestFrame(this.tick);
  };

  private emit(): void {
    for (const listener of this.listeners) listener(this.currentTime);
  }
}
