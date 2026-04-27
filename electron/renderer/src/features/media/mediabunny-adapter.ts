import { ALL_FORMATS, BlobSource, CanvasSink, Input } from 'mediabunny';
import { FrameCache, makeFrameCacheKey } from './frame-cache';
import { getFilmstripTimestamps } from './filmstrip';
import { createAssetFromMetadata, type MediaImportArtifacts } from './metadata';
import type { Asset } from '../project/types';

type RegisteredAsset = {
  file: File;
  input: Input;
  sinks: Map<string, CanvasSink>;
  cursors: Map<string, CanvasFrameCursor>;
  fallbackFrames: Array<{ timestamp: number; canvas: HTMLCanvasElement }>;
  firstVideoTimestamp?: number;
  duration?: number;
  fps?: number;
};

type WrappedCanvas = NonNullable<Awaited<ReturnType<CanvasSink['getCanvas']>>>;

type CanvasFrameCursor = {
  iterator: ReturnType<CanvasSink['canvases']>;
  current: WrappedCanvas | null;
  pending: Promise<IteratorResult<WrappedCanvas, void>> | null;
  lastRequestTime: number;
};

type TrackSummary = {
  id: number | string;
  type: 'video' | 'audio';
  index: number;
  codec?: string;
  width?: number;
  height?: number;
  fps?: number;
  rotation?: number;
  canDecode?: boolean;
};

const withTimeout = async <T>(promise: Promise<T>, ms: number): Promise<T | null> =>
  new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), ms);
    promise
      .then((value) => {
        window.clearTimeout(timer);
        resolve(value);
      })
      .catch(() => {
        window.clearTimeout(timer);
        resolve(null);
      });
  });

const imageFromDataUrl = async (dataUrl: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = dataUrl;
  });

const canvasFromDataUrl = async (dataUrl: string): Promise<HTMLCanvasElement | null> => {
  const image = await imageFromDataUrl(dataUrl);
  if (!image || !image.naturalWidth || !image.naturalHeight) return null;
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(image, 0, 0);
  return canvas;
};

const loadFallbackFrames = async (frames: MediaImportArtifacts['filmstrip'] = []): Promise<RegisteredAsset['fallbackFrames']> => {
  const loaded = await Promise.all(
    frames.map(async (frame) => {
      const canvas = await canvasFromDataUrl(frame.dataUrl);
      return canvas ? { timestamp: frame.timestamp, canvas } : null;
    })
  );

  return loaded.filter((frame): frame is RegisteredAsset['fallbackFrames'][number] => Boolean(frame));
};

const nearestFallbackFrame = (frames: RegisteredAsset['fallbackFrames'], sourceTime: number): HTMLCanvasElement | null => {
  if (frames.length === 0) return null;
  return frames.reduce(
    (nearest, frame) => (Math.abs(frame.timestamp - sourceTime) < Math.abs(nearest.timestamp - sourceTime) ? frame : nearest),
    frames[0]
  ).canvas;
};

const getFrameStep = (fps?: number): number => (fps && fps > 0 ? 1 / fps : 1 / 30);

export const shouldResetSequentialFrameCursor = (input: { sourceTime: number; lastRequestTime: number; fps?: number }): boolean => {
  const frameStep = getFrameStep(input.fps);
  const reverseSeekTolerance = frameStep * 2;
  const forwardSeekTolerance = Math.max(0.5, frameStep * 12);
  return input.sourceTime < input.lastRequestTime - reverseSeekTolerance || input.sourceTime - input.lastRequestTime > forwardSeekTolerance;
};

const createCanvasFrameCursor = (sink: CanvasSink, startTimestamp: number, endTimestamp?: number): CanvasFrameCursor => ({
  iterator: sink.canvases(startTimestamp, endTimestamp),
  current: null,
  pending: null,
  lastRequestTime: startTimestamp
});

const closeCanvasFrameCursor = (cursor: CanvasFrameCursor): void => {
  void cursor.iterator.return?.();
};

const readNextCursorFrame = async (cursor: CanvasFrameCursor, timeoutMs: number): Promise<WrappedCanvas | null> => {
  cursor.pending ??= cursor.iterator.next();
  const result = await withTimeout(cursor.pending, timeoutMs);
  if (!result) return null;

  cursor.pending = null;
  if (result.done) return null;
  return result.value;
};

const canvasToDataUrl = async (canvas: HTMLCanvasElement | OffscreenCanvas, type = 'image/jpeg', quality = 0.82): Promise<string> => {
  if ('toDataURL' in canvas) {
    return canvas.toDataURL(type, quality);
  }

  const blob = await canvas.convertToBlob({ type, quality });
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
};

const createInput = (file: File): Input =>
  new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file)
  });

export const getSafeFrameTimestamp = (sourceTime: number, firstTimestamp = 0): number => {
  if (!Number.isFinite(sourceTime)) return Math.max(0, firstTimestamp);
  if (!Number.isFinite(firstTimestamp)) return Math.max(0, sourceTime);
  return Math.max(Math.max(0, sourceTime), Math.max(0, firstTimestamp));
};

export const getFrameTimestampCandidates = (input: {
  sourceTime: number;
  firstTimestamp?: number;
  duration?: number;
  fps?: number;
}): number[] => {
  const frameStep = input.fps && input.fps > 0 ? 1 / input.fps : 1 / 30;
  const firstTimestamp = Math.max(0, input.firstTimestamp ?? 0);
  const maxTimestamp =
    input.duration && input.duration > 0 ? Math.max(firstTimestamp, input.duration - frameStep) : Number.POSITIVE_INFINITY;
  const primary = Math.min(getSafeFrameTimestamp(input.sourceTime, firstTimestamp), maxTimestamp);
  const candidates = [primary, Math.min(primary + frameStep, maxTimestamp), Math.max(firstTimestamp, primary - frameStep), firstTimestamp];
  const unique = new Set<string>();

  return candidates
    .map((time) => Number(time.toFixed(3)))
    .filter((time) => {
      const key = time.toFixed(3);
      if (unique.has(key)) return false;
      unique.add(key);
      return Number.isFinite(time) && time + 0.0005 >= firstTimestamp && time - 0.0005 <= maxTimestamp;
    });
};

export const getImportThumbnailTimestamp = (input: { duration: number; firstTimestamp?: number }): number => {
  const firstTimestamp = Math.max(0, input.firstTimestamp ?? 0);
  const preferred = Math.min(Math.max(0, input.duration / 2), 1);
  const maxTimestamp = Math.max(firstTimestamp, input.duration);
  return Number(Math.min(getSafeFrameTimestamp(preferred, firstTimestamp), maxTimestamp).toFixed(3));
};

export const getImportFilmstripTimestamps = (input: { duration: number; firstTimestamp?: number; count: number }): number[] => {
  const firstTimestamp = Math.max(0, input.firstTimestamp ?? 0);
  const sourceDuration = Math.max(0.01, input.duration - firstTimestamp);
  return getFilmstripTimestamps({ sourceStart: firstTimestamp, sourceDuration, count: input.count }).map((time) => Number(time.toFixed(3)));
};

export const needsPreviewProxy = (artifacts: MediaImportArtifacts): boolean =>
  artifacts.asset.metadata?.canDecode === false ||
  artifacts.warnings.some((warning) => warning.toLowerCase().includes('preview frame extraction failed'));

export const createProxyBackedArtifacts = (
  original: MediaImportArtifacts,
  proxy: MediaImportArtifacts,
  proxyPath: string
): MediaImportArtifacts => ({
  asset: {
    ...original.asset,
    duration: proxy.asset.duration || original.asset.duration,
    width: proxy.asset.width ?? original.asset.width,
    height: proxy.asset.height ?? original.asset.height,
    fps: proxy.asset.fps ?? original.asset.fps,
    codec: proxy.asset.codec ?? original.asset.codec,
    proxyPath,
    metadata: {
      previewUsesProxy: true,
      canDecode: proxy.asset.metadata?.canDecode ?? true,
      original: original.asset.metadata ?? {},
      proxy: proxy.asset.metadata ?? {}
    }
  },
  thumbnail: proxy.thumbnail ?? original.thumbnail,
  filmstrip: proxy.filmstrip.length > 0 ? proxy.filmstrip : original.filmstrip,
  warnings: [
    ...original.warnings,
    'Using an FFmpeg H.264 proxy for preview because the original video is not decodable by this Electron renderer.',
    ...proxy.warnings
  ]
});

export const parseMediaFile = async (file: File, originalPath: string): Promise<MediaImportArtifacts> => {
  const input = createInput(file);
  const warnings: string[] = [];

  try {
    const [duration, mimeType, metadataTags] = await Promise.all([
      input.computeDuration(),
      input.getMimeType().catch(() => undefined),
      input.getMetadataTags().catch(() => undefined)
    ]);
    const [videoTracks, audioTracks] = await Promise.all([input.getVideoTracks(), input.getAudioTracks()]);
    const videoTrack = videoTracks[0] ?? null;

    if (!videoTrack) {
      throw new Error('No primary video track found.');
    }

    const [stats, codecParameterString, canDecode] = await Promise.all([
      videoTrack.computePacketStats(80).catch(() => undefined),
      videoTrack.getCodecParameterString().catch(() => undefined),
      videoTrack.canDecode().catch(() => false)
    ]);
    const [videoTrackSummaries, audioTrackSummaries] = await Promise.all([
      Promise.all(
        videoTracks.map(async (track, index): Promise<TrackSummary> => {
          const [trackStats, trackCodec, trackCanDecode] = await Promise.all([
            track.computePacketStats(80).catch(() => undefined),
            track.getCodecParameterString().catch(() => track.codec ?? undefined),
            track.canDecode().catch(() => false)
          ]);
          return {
            id: track.id,
            type: 'video',
            index,
            codec: trackCodec ?? track.codec ?? undefined,
            width: track.displayWidth,
            height: track.displayHeight,
            fps: trackStats?.averagePacketRate,
            rotation: track.rotation,
            canDecode: trackCanDecode
          };
        })
      ),
      Promise.all(
        audioTracks.map(async (track, index): Promise<TrackSummary> => {
          const [trackCodec, trackCanDecode] = await Promise.all([
            track.getCodecParameterString().catch(() => track.codec ?? undefined),
            track.canDecode().catch(() => false)
          ]);
          return {
            id: track.id,
            type: 'audio',
            index,
            codec: trackCodec ?? track.codec ?? undefined,
            canDecode: trackCanDecode
          };
        })
      )
    ]);

    const asset = createAssetFromMetadata({
      name: file.name,
      path: originalPath || file.name,
      duration,
      width: videoTrack.displayWidth,
      height: videoTrack.displayHeight,
      fps: stats?.averagePacketRate,
      codec: codecParameterString ?? videoTrack.codec ?? undefined,
      rotation: videoTrack.rotation,
      hasAudio: audioTracks.length > 0,
      metadata: {
        mimeType,
        trackId: videoTrack.id,
        videoTrackCount: videoTracks.length,
        audioTrackCount: audioTracks.length,
        tracks: {
          video: videoTrackSummaries,
          audio: audioTrackSummaries
        },
        codedWidth: videoTrack.codedWidth,
        codedHeight: videoTrack.codedHeight,
        canDecode,
        tags: metadataTags
      }
    });

    if (!canDecode) {
      warnings.push(
        'Mediabunny parsed metadata, but this browser cannot decode the primary video track. Use ffprobe diagnostics or generate a proxy.'
      );
      return { asset, filmstrip: [], warnings };
    }

    try {
      const firstTimestamp = await videoTrack.getFirstTimestamp().catch(() => 0);
      const sink = new CanvasSink(videoTrack, { width: 320, fit: 'contain' });
      const thumbnailTime = getImportThumbnailTimestamp({ duration, firstTimestamp });
      const thumbnailCanvas = await sink.getCanvas(thumbnailTime);
      const thumbnail = thumbnailCanvas ? await canvasToDataUrl(thumbnailCanvas.canvas) : undefined;

      const count = Math.min(8, Math.max(3, Math.ceil(duration / 3)));
      const timestamps = getImportFilmstripTimestamps({ duration, firstTimestamp, count });
      const filmstrip: Array<{ timestamp: number; dataUrl: string }> = [];

      for await (const result of sink.canvasesAtTimestamps(timestamps)) {
        if (result) {
          filmstrip.push({ timestamp: Number(result.timestamp.toFixed(3)), dataUrl: await canvasToDataUrl(result.canvas) });
        }
      }

      return { asset, thumbnail, filmstrip, warnings };
    } catch (error) {
      return {
        asset,
        filmstrip: [],
        warnings: [
          ...warnings,
          `Mediabunny parsed metadata, but preview frame extraction failed: ${error instanceof Error ? error.message : String(error)}`
        ]
      };
    }
  } finally {
    input.dispose();
  }
};

export class MediabunnyFrameService {
  private readonly assets = new Map<string, RegisteredAsset>();
  private readonly frameCache = new FrameCache<HTMLCanvasElement | OffscreenCanvas>(120);
  private readonly inflight = new Map<string, Promise<HTMLCanvasElement | OffscreenCanvas | null>>();

  async registerFile(asset: Asset, file: File, fallbackFrames: MediaImportArtifacts['filmstrip'] = []): Promise<void> {
    this.disposeAsset(asset.id);
    const ownedBuffer = await file.arrayBuffer();
    const ownedFile = new File([ownedBuffer], file.name, { type: file.type, lastModified: file.lastModified });
    const loadedFallbackFrames = await loadFallbackFrames(fallbackFrames);
    this.assets.set(asset.id, {
      file: ownedFile,
      input: createInput(ownedFile),
      sinks: new Map(),
      cursors: new Map(),
      fallbackFrames: loadedFallbackFrames,
      duration: asset.duration,
      fps: asset.fps
    });
  }

  async getFrame(
    assetId: string,
    sourceTime: number,
    size: { width: number; height: number }
  ): Promise<HTMLCanvasElement | OffscreenCanvas | null> {
    const key = makeFrameCacheKey(assetId, sourceTime, size.width, size.height);
    const cached = this.frameCache.get(key);
    if (cached) return cached;

    const existing = this.inflight.get(key);
    if (existing) return existing;

    const request = this.loadFrame(assetId, sourceTime, size, key).finally(() => {
      this.inflight.delete(key);
    });
    this.inflight.set(key, request);
    return request;
  }

  private async loadFrame(
    assetId: string,
    sourceTime: number,
    size: { width: number; height: number },
    key: string
  ): Promise<HTMLCanvasElement | OffscreenCanvas | null> {
    const registered = this.assets.get(assetId);
    if (!registered) {
      return null;
    }

    const getFallbackFrame = () => nearestFallbackFrame(registered.fallbackFrames, sourceTime);

    const sinkKey = `${Math.round(size.width)}x${Math.round(size.height)}`;
    let sink = registered.sinks.get(sinkKey);
    if (!sink) {
      const videoTrack = await registered.input.getPrimaryVideoTrack();
      if (!videoTrack) {
        return getFallbackFrame();
      }
      const canDecode = await videoTrack.canDecode();
      if (!canDecode) {
        return getFallbackFrame();
      }
      registered.firstVideoTimestamp = await videoTrack.getFirstTimestamp().catch(() => 0);
      const previewDecodeWidth = Math.max(1, Math.min(320, Math.round(size.width)));
      sink = new CanvasSink(videoTrack, { width: previewDecodeWidth, fit: 'contain' });
      registered.sinks.set(sinkKey, sink);
    }

    const targetTimestamp = getFrameTimestampCandidates({
      sourceTime,
      firstTimestamp: registered.firstVideoTimestamp,
      duration: registered.duration,
      fps: registered.fps
    })[0];
    const result = await this.loadSequentialFrame(registered, sinkKey, sink, targetTimestamp, sourceTime);
    if (!result) {
      return getFallbackFrame();
    }

    this.frameCache.set(key, result.canvas);
    return result.canvas;
  }

  private async loadSequentialFrame(
    registered: RegisteredAsset,
    sinkKey: string,
    sink: CanvasSink,
    targetTimestamp: number,
    sourceTime: number
  ): Promise<WrappedCanvas | null> {
    const frameStep = getFrameStep(registered.fps);
    const endTimestamp =
      registered.duration && Number.isFinite(registered.duration) ? Math.max(targetTimestamp + frameStep, registered.duration) : undefined;
    let cursor = registered.cursors.get(sinkKey);

    if (!cursor || shouldResetSequentialFrameCursor({ sourceTime, lastRequestTime: cursor.lastRequestTime, fps: registered.fps })) {
      if (cursor) closeCanvasFrameCursor(cursor);
      cursor = createCanvasFrameCursor(sink, targetTimestamp, endTimestamp);
      registered.cursors.set(sinkKey, cursor);
    }

    cursor.lastRequestTime = sourceTime;
    let frame = cursor.current;
    let advances = 0;
    const maxAdvances = 90;

    while (!frame || targetTimestamp > frame.timestamp + frameStep / 2) {
      const next = await readNextCursorFrame(cursor, 900);
      if (!next) break;
      frame = next;
      cursor.current = next;
      advances += 1;
      if (advances >= maxAdvances) break;
    }

    return frame;
  }

  disposeAsset(assetId: string): void {
    const registered = this.assets.get(assetId);
    if (registered) {
      for (const cursor of registered.cursors.values()) {
        closeCanvasFrameCursor(cursor);
      }
      registered.input.dispose();
      this.assets.delete(assetId);
    }
    this.frameCache.deleteByPrefix(`${assetId}:`);
    for (const key of [...this.inflight.keys()]) {
      if (key.startsWith(`${assetId}:`)) this.inflight.delete(key);
    }
  }

  dispose(): void {
    for (const assetId of [...this.assets.keys()]) {
      this.disposeAsset(assetId);
    }
    this.frameCache.clear();
    this.inflight.clear();
  }
}
