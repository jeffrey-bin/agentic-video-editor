export const BASE_TIMELINE_PIXELS_PER_SECOND = 50;
export const TIMELINE_ZOOM_MIN = 0.1;
export const TIMELINE_ZOOM_MAX = 8;

const PADDING_MAX_RATIO = 0.75;
const PADDING_MIN_RATIO = 0.15;
const PADDING_MIN_AT_ZOOM_PERCENT = 0.25;
const MIN_LABEL_SPACING_PX = 112;
const MIN_TICK_SPACING_PX = 18;
const SECOND_INTERVALS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600] as const;

export type RulerConfig = {
  labelIntervalSeconds: number;
  tickIntervalSeconds: number;
};

export type RulerTick = {
  time: number;
  left: number;
  showLabel: boolean;
  label?: string;
};

export const getTimelineZoomMin = ({ duration, containerWidth }: { duration: number; containerWidth: number }): number => {
  const safeDuration = Math.max(duration, 1);
  const safeWidth = Math.max(containerWidth, 320);
  const availableWidth = safeWidth * (1 - PADDING_MAX_RATIO);
  const zoomToFit = availableWidth / (safeDuration * BASE_TIMELINE_PIXELS_PER_SECOND);
  return Math.max(TIMELINE_ZOOM_MIN, Math.min(TIMELINE_ZOOM_MAX, zoomToFit));
};

export const getZoomPercent = ({ zoomLevel, minZoom }: { zoomLevel: number; minZoom: number }): number => {
  if (TIMELINE_ZOOM_MAX === minZoom) return 1;
  return Math.max(0, Math.min(1, (zoomLevel - minZoom) / (TIMELINE_ZOOM_MAX - minZoom)));
};

export const getTimelinePaddingPx = ({
  containerWidth,
  zoomLevel,
  minZoom
}: {
  containerWidth: number;
  zoomLevel: number;
  minZoom: number;
}): number => {
  const zoomPercent = getZoomPercent({ zoomLevel, minZoom });
  const transitionPercent = Math.min(zoomPercent / PADDING_MIN_AT_ZOOM_PERCENT, 1);
  const paddingRatio = PADDING_MAX_RATIO - (PADDING_MAX_RATIO - PADDING_MIN_RATIO) * transitionPercent;
  return Math.max(0, containerWidth * paddingRatio);
};

export const getTimelineContentWidth = (input: {
  duration: number;
  containerWidth: number;
  pixelsPerSecond: number;
  zoomLevel: number;
  minZoom: number;
}): number => {
  const contentWidth = Math.max(1, input.duration) * input.pixelsPerSecond;
  const padding = getTimelinePaddingPx({
    containerWidth: input.containerWidth,
    zoomLevel: input.zoomLevel,
    minZoom: input.minZoom
  });
  return Math.max(input.containerWidth, contentWidth + padding);
};

export const getRulerConfig = ({ pixelsPerSecond }: { pixelsPerSecond: number; fps?: number }): RulerConfig => {
  const labelIntervalSeconds = SECOND_INTERVALS.find((interval) => interval * pixelsPerSecond >= MIN_LABEL_SPACING_PX) ?? 60;
  const tickIntervalSeconds =
    SECOND_INTERVALS.find((interval) => interval * pixelsPerSecond >= MIN_TICK_SPACING_PX && labelIntervalSeconds % interval === 0) ??
    labelIntervalSeconds;

  return {
    labelIntervalSeconds,
    tickIntervalSeconds
  };
};

export const formatRulerTime = (time: number): string => {
  const totalSeconds = Math.max(0, Math.round(time));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) return `${hours}:${mm}:${ss}`;
  return `${mm}:${ss}`;
};

export const buildRulerTicks = ({
  duration,
  pixelsPerSecond,
  fps
}: {
  duration: number;
  pixelsPerSecond: number;
  fps: number;
}): RulerTick[] => {
  const { labelIntervalSeconds, tickIntervalSeconds } = getRulerConfig({ pixelsPerSecond, fps });
  const tickCount = Math.ceil(duration / tickIntervalSeconds) + 1;
  const ticks: RulerTick[] = [];

  for (let index = 0; index < tickCount; index += 1) {
    const time = Number((index * tickIntervalSeconds).toFixed(3));
    const labelRatio = time / labelIntervalSeconds;
    const showLabel = Math.abs(labelRatio - Math.round(labelRatio)) < 0.0001;
    ticks.push({
      time,
      left: time * pixelsPerSecond,
      showLabel,
      label: showLabel ? formatRulerTime(time) : undefined
    });
  }

  return ticks;
};
