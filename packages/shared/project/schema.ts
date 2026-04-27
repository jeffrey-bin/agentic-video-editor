import { z } from 'zod';

export const clipSchema = z.object({
  id: z.string().min(1),
  assetId: z.string().optional(),
  type: z.enum(['video', 'audio', 'caption', 'overlay']),
  start: z.number().finite().min(0),
  duration: z.number().finite().positive(),
  sourceStart: z.number().finite().min(0).optional(),
  sourceDuration: z.number().finite().positive().optional(),
  text: z.string().optional(),
  style: z.record(z.unknown()).optional(),
  transform: z
    .object({
      x: z.number().optional(),
      y: z.number().optional(),
      width: z.number().positive().optional(),
      height: z.number().positive().optional(),
      scale: z.number().positive().optional(),
      rotate: z.number().optional(),
      opacity: z.number().min(0).max(1).optional()
    })
    .optional(),
  speed: z.number().positive().optional()
});

export const trackSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['video', 'audio', 'caption', 'overlay']),
  name: z.string().min(1),
  muted: z.boolean().optional(),
  locked: z.boolean().optional(),
  clips: z.array(clipSchema)
});

export const timelineSchema = z.object({
  duration: z.number().finite().min(0),
  fps: z.number().finite().positive(),
  tracks: z.array(trackSchema)
});

export const assetSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['video', 'audio', 'image']),
  name: z.string().min(1),
  originalPath: z.string().min(1),
  proxyPath: z.string().optional(),
  duration: z.number().finite().min(0),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  fps: z.number().positive().optional(),
  codec: z.string().optional(),
  rotation: z.number().optional(),
  hasAudio: z.boolean().optional(),
  metadata: z.record(z.unknown()).optional()
});

export const projectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  version: z.number().int().positive(),
  assets: z.array(assetSchema),
  timeline: timelineSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});

export const editOperationSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('insert_clip'), trackId: z.string().min(1), clip: clipSchema }),
  z.object({ type: z.literal('trim_clip'), clipId: z.string().min(1), side: z.enum(['left', 'right']), time: z.number().finite().min(0) }),
  z.object({ type: z.literal('split_clip'), clipId: z.string().min(1), time: z.number().finite().min(0) }),
  z.object({ type: z.literal('move_clip'), clipId: z.string().min(1), toTrackId: z.string().min(1), start: z.number().finite().min(0) }),
  z.object({ type: z.literal('delete_clip'), clipId: z.string().min(1) }),
  z.object({
    type: z.literal('add_caption'),
    trackId: z.string().min(1),
    start: z.number().finite().min(0),
    duration: z.number().finite().positive(),
    text: z.string().min(1).max(500),
    style: z.record(z.unknown()).optional()
  }),
  z.object({ type: z.literal('adjust_speed'), clipId: z.string().min(1), speed: z.number().finite().min(0.1).max(8) }),
  z.object({
    type: z.literal('apply_transition'),
    fromClipId: z.string().min(1),
    toClipId: z.string().min(1),
    transition: z.enum(['fade', 'wipe']),
    duration: z.number().finite().positive().max(5)
  })
]);

export const agentEditPlanSchema = z.object({
  title: z.string().min(1).max(120),
  rationale: z.string().min(1).max(1000),
  operations: z.array(editOperationSchema).min(1).max(12),
  warnings: z.array(z.string().max(300)).optional()
});

export const exportOptionsSchema = z.object({
  outputPath: z.string().optional(),
  rangeStart: z.number().finite().min(0).optional(),
  rangeEnd: z.number().finite().min(0).optional(),
  dryRun: z.boolean().optional()
});

export const proxyOptionsSchema = z.object({
  width: z.number().int().positive().optional(),
  videoBitrate: z.string().optional()
});

const arrayBufferSchema = z.custom<ArrayBuffer>((value) => {
  if (typeof ArrayBuffer === 'undefined') return false;
  return value instanceof ArrayBuffer || Object.prototype.toString.call(value) === '[object ArrayBuffer]';
});

export const selectedFileSchema = z.object({
  path: z.string().min(1),
  name: z.string().min(1)
});

export const mediaFileBytesSchema = z.object({
  path: z.string().min(1),
  name: z.string().min(1),
  mimeType: z.string().min(1),
  data: arrayBufferSchema
});

export const ffprobeStreamSchema = z
  .object({
    index: z.number().int(),
    codec_type: z.string().optional(),
    codec_name: z.string().optional(),
    codec_long_name: z.string().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
    avg_frame_rate: z.string().optional(),
    duration: z.string().optional(),
    pix_fmt: z.string().optional(),
    profile: z.string().optional(),
    tags: z.record(z.string()).optional()
  })
  .passthrough();

export const ffprobeResultSchema = z.object({
  path: z.string().min(1),
  ok: z.boolean(),
  streams: z.array(ffprobeStreamSchema),
  format: z
    .object({
      filename: z.string().optional(),
      duration: z.string().optional(),
      size: z.string().optional(),
      bit_rate: z.string().optional(),
      format_name: z.string().optional(),
      tags: z.record(z.string()).optional()
    })
    .passthrough()
    .optional(),
  raw: z.unknown().optional(),
  error: z.string().optional()
});

export const exportJobSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['queued', 'running', 'succeeded', 'failed', 'cancelled']),
  startedAt: z.string().optional(),
  finishedAt: z.string().optional(),
  outputPath: z.string().optional(),
  command: z.string().optional(),
  logs: z.array(z.string()),
  error: z.string().optional(),
  progress: z.number().min(0).max(1).optional()
});

export const logEntrySchema = z.object({
  id: z.string().min(1),
  timestamp: z.string().min(1),
  level: z.enum(['debug', 'info', 'warn', 'error']),
  event: z.string().min(1),
  message: z.string(),
  runId: z.string().optional(),
  context: z.record(z.unknown()).optional()
});

export const healthStatusSchema = z.object({
  appVersion: z.string(),
  electron: z.string().optional(),
  chromium: z.string().optional(),
  node: z.string().optional(),
  ffmpeg: z.enum(['available', 'missing', 'unknown']),
  ffprobe: z.enum(['available', 'missing', 'unknown']),
  mediabunny: z.literal('available'),
  projectStore: z.enum(['available', 'unavailable']),
  providerMode: z.enum(['mock', 'openai-compatible'])
});
