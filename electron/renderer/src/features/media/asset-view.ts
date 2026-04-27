import type { Asset, FfprobeResult } from '../project/types';

export type AssetView = {
  asset: Asset;
  thumbnail?: string;
  filmstrip: Array<{ timestamp: number; dataUrl: string }>;
  warnings: string[];
  diagnostics?: FfprobeResult;
};
