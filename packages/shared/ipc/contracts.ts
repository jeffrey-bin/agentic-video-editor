import { z } from 'zod';
import {
  exportJobSchema,
  exportOptionsSchema,
  ffprobeResultSchema,
  healthStatusSchema,
  logEntrySchema,
  mediaFileBytesSchema,
  projectSchema,
  proxyOptionsSchema,
  selectedFileSchema
} from '../project/schema';

const emptyRequestSchema = z.object({}).strict();
const pathRequestSchema = z.object({ path: z.string().min(1) });
const jobRequestSchema = z.object({ jobId: z.string().min(1) });
const pathResponseSchema = z.object({ path: z.string().min(1) });

export const videoWorkbenchIpcContracts = {
  selectMediaFile: {
    channel: 'media:select-file',
    requestSchema: emptyRequestSchema,
    responseSchema: selectedFileSchema.nullable()
  },
  readMediaFile: {
    channel: 'media:read-file',
    requestSchema: pathRequestSchema,
    responseSchema: mediaFileBytesSchema
  },
  probeWithFfprobe: {
    channel: 'media:ffprobe',
    requestSchema: pathRequestSchema,
    responseSchema: ffprobeResultSchema
  },
  generateProxy: {
    channel: 'media:proxy',
    requestSchema: z.object({ path: z.string().min(1), options: proxyOptionsSchema.optional().default({}) }),
    responseSchema: z.object({ proxyPath: z.string().min(1) })
  },
  startExport: {
    channel: 'export:start',
    requestSchema: z.object({ project: projectSchema, options: exportOptionsSchema.optional().default({}) }),
    responseSchema: z.object({ jobId: z.string().min(1) })
  },
  getExportJob: {
    channel: 'export:get',
    requestSchema: jobRequestSchema,
    responseSchema: exportJobSchema
  },
  cancelExport: {
    channel: 'export:cancel',
    requestSchema: jobRequestSchema,
    responseSchema: z.void()
  },
  readLogs: {
    channel: 'logs:read',
    requestSchema: emptyRequestSchema,
    responseSchema: z.array(logEntrySchema)
  },
  exportDebugBundle: {
    channel: 'debug:bundle',
    requestSchema: z.object({ project: projectSchema }),
    responseSchema: pathResponseSchema
  },
  getHealth: {
    channel: 'health:get',
    requestSchema: emptyRequestSchema,
    responseSchema: healthStatusSchema
  }
} as const;

export const videoWorkbenchContracts = {
  ...videoWorkbenchIpcContracts,
  getPathForFile: {
    channel: 'preload:get-path-for-file',
    requestSchema: z.object({ name: z.string().optional() }).passthrough(),
    responseSchema: z.string()
  }
} as const;

export type VideoWorkbenchIpcMethod = keyof typeof videoWorkbenchIpcContracts;
export type VideoWorkbenchMethod = keyof typeof videoWorkbenchContracts;
