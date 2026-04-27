export type AssetType = 'video' | 'audio' | 'image';
export type TrackType = 'video' | 'audio' | 'caption' | 'overlay';
export type ClipType = TrackType;

export type Project = {
  id: string;
  name: string;
  version: number;
  assets: Asset[];
  timeline: Timeline;
  createdAt: string;
  updatedAt: string;
};

export type Asset = {
  id: string;
  type: AssetType;
  name: string;
  originalPath: string;
  proxyPath?: string;
  duration: number;
  width?: number;
  height?: number;
  fps?: number;
  codec?: string;
  rotation?: number;
  hasAudio?: boolean;
  metadata?: Record<string, unknown>;
};

export type Timeline = {
  duration: number;
  fps: number;
  tracks: Track[];
};

export type Track = {
  id: string;
  type: TrackType;
  name: string;
  muted?: boolean;
  locked?: boolean;
  clips: Clip[];
};

export type Clip = {
  id: string;
  assetId?: string;
  type: ClipType;
  start: number;
  duration: number;
  sourceStart?: number;
  sourceDuration?: number;
  text?: string;
  style?: Record<string, unknown>;
  transform?: {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    scale?: number;
    rotate?: number;
    opacity?: number;
  };
  speed?: number;
};

export type EditOperation =
  | { type: 'insert_clip'; trackId: string; clip: Clip }
  | { type: 'trim_clip'; clipId: string; side: 'left' | 'right'; time: number }
  | { type: 'split_clip'; clipId: string; time: number }
  | { type: 'move_clip'; clipId: string; toTrackId: string; start: number }
  | { type: 'delete_clip'; clipId: string }
  | { type: 'add_caption'; trackId: string; start: number; duration: number; text: string; style?: Record<string, unknown> }
  | { type: 'adjust_speed'; clipId: string; speed: number }
  | { type: 'apply_transition'; fromClipId: string; toClipId: string; transition: 'fade' | 'wipe'; duration: number };

export type AgentEditPlan = {
  title: string;
  rationale: string;
  operations: EditOperation[];
  warnings?: string[];
};

export type SelectedFile = {
  path: string;
  name: string;
};

export type MediaFileBytes = {
  path: string;
  name: string;
  mimeType: string;
  data: ArrayBuffer;
};

export type FfprobeStream = {
  index: number;
  codec_type?: string;
  codec_name?: string;
  codec_long_name?: string;
  width?: number;
  height?: number;
  avg_frame_rate?: string;
  duration?: string;
  pix_fmt?: string;
  profile?: string;
  tags?: Record<string, string>;
};

export type FfprobeResult = {
  path: string;
  ok: boolean;
  streams: FfprobeStream[];
  format?: {
    filename?: string;
    duration?: string;
    size?: string;
    bit_rate?: string;
    format_name?: string;
    tags?: Record<string, string>;
  };
  raw?: unknown;
  error?: string;
};

export type ProxyOptions = {
  width?: number;
  videoBitrate?: string;
};

export type ExportOptions = {
  outputPath?: string;
  rangeStart?: number;
  rangeEnd?: number;
  dryRun?: boolean;
};

export type ExportJobStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';

export type ExportJob = {
  id: string;
  projectId: string;
  status: ExportJobStatus;
  startedAt?: string;
  finishedAt?: string;
  outputPath?: string;
  command?: string;
  logs: string[];
  error?: string;
  progress?: number;
};

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export type LogEntry = {
  id: string;
  timestamp: string;
  level: LogLevel;
  event: string;
  message: string;
  runId?: string;
  context?: Record<string, unknown>;
};

export type ErrorCategory = 'media_parse' | 'media_decode' | 'filmstrip' | 'timeline' | 'agent' | 'export' | 'ipc' | 'storage';

export type ErrorRecord = {
  id: string;
  timestamp: string;
  category: ErrorCategory;
  message: string;
  stack?: string;
  context?: Record<string, unknown>;
};

export type DebugBundle = {
  project: Project;
  assets: Asset[];
  timeline: Timeline;
  logs: LogEntry[];
  errors: ErrorRecord[];
  exportJobs: ExportJob[];
  environment: Record<string, unknown>;
};

export type HealthStatus = {
  appVersion: string;
  electron?: string;
  chromium?: string;
  node?: string;
  ffmpeg: 'available' | 'missing' | 'unknown';
  ffprobe: 'available' | 'missing' | 'unknown';
  mediabunny: 'available';
  projectStore: 'available' | 'unavailable';
  providerMode: 'mock' | 'openai-compatible';
};
