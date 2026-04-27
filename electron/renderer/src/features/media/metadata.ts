import type { Asset } from '../project/types';

export type MediaImportArtifacts = {
  asset: Asset;
  thumbnail?: string;
  filmstrip: Array<{ timestamp: number; dataUrl: string }>;
  warnings: string[];
};

export const createAssetFromMetadata = (input: {
  name: string;
  path: string;
  duration: number;
  width?: number;
  height?: number;
  fps?: number;
  codec?: string;
  rotation?: number;
  hasAudio?: boolean;
  metadata?: Record<string, unknown>;
}): Asset => ({
  id: crypto.randomUUID(),
  type: 'video',
  name: input.name,
  originalPath: input.path,
  duration: Number(Math.max(0, input.duration).toFixed(3)),
  width: input.width,
  height: input.height,
  fps: input.fps ? Number(input.fps.toFixed(3)) : undefined,
  codec: input.codec,
  rotation: input.rotation,
  hasAudio: input.hasAudio,
  metadata: input.metadata
});
