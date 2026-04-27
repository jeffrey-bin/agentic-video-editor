import { applyEditOperation, applyEditOperations } from './operations';
import type { Clip, EditOperation, Timeline } from '../project/types';

export type TimelineCommand = EditOperation;

export const insertClipCommand = (trackId: string, clip: Clip): TimelineCommand => ({
  type: 'insert_clip',
  trackId,
  clip
});

export const trimClipCommand = (clipId: string, side: 'left' | 'right', time: number): TimelineCommand => ({
  type: 'trim_clip',
  clipId,
  side,
  time
});

export const splitClipCommand = (clipId: string, time: number): TimelineCommand => ({
  type: 'split_clip',
  clipId,
  time
});

export const moveClipCommand = (clipId: string, toTrackId: string, start: number): TimelineCommand => ({
  type: 'move_clip',
  clipId,
  toTrackId,
  start
});

export const deleteClipCommand = (clipId: string): TimelineCommand => ({
  type: 'delete_clip',
  clipId
});

export const addCaptionCommand = (
  trackId: string,
  start: number,
  duration: number,
  text: string,
  style?: Record<string, unknown>
): TimelineCommand => ({
  type: 'add_caption',
  trackId,
  start,
  duration,
  text,
  ...(style ? { style } : {})
});

export const adjustSpeedCommand = (clipId: string, speed: number): TimelineCommand => ({
  type: 'adjust_speed',
  clipId,
  speed
});

export const applyTransitionCommand = (
  fromClipId: string,
  toClipId: string,
  transition: 'fade' | 'wipe',
  duration: number
): TimelineCommand => ({
  type: 'apply_transition',
  fromClipId,
  toClipId,
  transition,
  duration
});

export const executeTimelineCommand = (timeline: Timeline, command: TimelineCommand): Timeline => applyEditOperation(timeline, command);

export const executeTimelineCommands = (timeline: Timeline, commands: TimelineCommand[]): Timeline =>
  applyEditOperations(timeline, commands);
