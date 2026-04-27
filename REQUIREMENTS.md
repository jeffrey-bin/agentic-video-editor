# REQUIREMENTS.md — Agentic Video Workbench

## 1. Project overview

**Agentic Video Workbench** is a desktop AI video editing tool focused on one practical workflow:

```text
import video
  -> inspect metadata
  -> generate timeline filmstrip
  -> place clip on timeline
  -> preview through timeline-driven canvas
  -> ask AI to propose edits
  -> show preview diff
  -> user confirms
  -> export with FFmpeg
```

The project should prove a serious understanding of modern video editor architecture without trying to rebuild a complete commercial editor.

---

## 2. Product positioning

This product is for creators or operation staff who have existing footage and want AI to help generate structured editing operations, not just text suggestions.

The core value is:

> Turn natural-language editing intent into safe, inspectable, reversible timeline operations.

---

## 3. Target users

### 3.1 Creator / operation staff

Needs to quickly create highlight clips, captions, and simple cuts from source video.

Pain points:

- Editing software is complex.
- Repetitive trimming and captioning takes time.
- AI suggestions are hard to trust if they directly mutate the project.

### 3.2 AI video product engineer

Needs a demo-quality project showing:

- media import pipeline;
- timeline data model;
- frame-level preview pipeline;
- structured AI edit operations;
- export pipeline;
- production observability.

---

## 4. MVP scope

### 4.1 Must have

- Electron or web fallback app shell.
- Video import.
- Metadata parsing through Mediabunny.
- ffprobe diagnostics fallback.
- Asset record creation.
- Filmstrip thumbnail generation.
- DOM timeline with one video track and one caption track.
- Timeline zoom and playhead.
- Drag and trim clip.
- Split clip.
- Preview canvas driven by timeline time.
- AI command panel with mock provider.
- Structured edit operations.
- Preview diff and user confirmation.
- FFmpeg export path for one video track + captions.
- Logs and debug bundle.
- Unit tests.

### 4.2 Should have

- Proxy generation for complex素材.
- WebGL compositor scaffold.
- Audio waveform.
- Undo/redo.
- Local project file persistence.
- OpenAI-compatible provider.
- Caption style editing.
- Crash/error collection.

### 4.3 Nice to have

- Multi-video overlay.
- Transitions.
- Speed adjustment.
- Auto subtitles from ASR.
- Danmaku/字幕 overlay system.
- Batch export.
- Auto update.

### 4.4 Non-goals

- Full CapCut clone.
- Professional color grading.
- Full NLE-grade audio mixer.
- Cloud render farm.
- Collaborative editing.
- Complete codec coverage.

---

## 4.5 Six-phase delivery roadmap

Future iteration follows `ROADMAP.md` and `docs/phases/*`:

1. Canvas 2D compositor and `FrameDescriptor` preview contract.
2. Mediabunny media pipeline, frame cache, filmstrip, waveform interface.
3. Editing UX, multi-track timeline, undo/redo, structured AI operations.
4. PixiJS/WebGL compositor consuming the same `FrameDescriptor`.
5. Production media workflow: ffprobe, FFmpeg proxy/export, preview cache, logs/debug bundle.
6. FreeCut-style TypeScript/WebGPU compositor spike.

Existing code already contains partial Phase 2, 3, and 5 capabilities. Treat those as early implementation, not a reason to skip phase acceptance reports.

---

## 5. Technical architecture

## 5.1 High-level architecture

```text
Electron Main Process
  -> file system access
  -> ffprobe / FFmpeg process management
  -> export jobs
  -> logs and debug bundle
  -> auto-update stub

Preload Bridge
  -> typed IPC APIs

Renderer Process
  -> React UI
  -> media library
  -> DOM timeline
  -> preview canvas
  -> AI command panel
  -> export panel

Media Layer
  -> Mediabunny Input
  -> VideoSampleSink / CanvasSink
  -> filmstrip generation
  -> frame cache
  -> ffprobe fallback
  -> FFmpeg proxy/export

Agent Layer
  -> mock/openai-compatible provider
  -> structured edit operations
  -> validation
  -> preview diff
  -> apply operations
```

---

## 5.2 Media import pipeline

### Preferred path

```text
File selected
  -> Mediabunny Input + BlobSource
  -> parse duration / tracks / codec / resolution / rotation
  -> check decode support
  -> create Asset record
  -> generate media-library thumbnail
  -> initialize frame extractor
  -> generate filmstrip cache for timeline
```

### Complex media path

When Mediabunny cannot parse, cannot decode, or returns incomplete metadata:

```text
Mediabunny failure or unsupported config
  -> run ffprobe deep diagnostics
  -> collect stream / codec / profile / pix_fmt / timebase / audio tracks / rotation
  -> decide:
       A. show unsupported media error
       B. generate proxy media through FFmpeg
       C. transcode to internal preview-friendly format
```

Important distinction:

- `ffprobe` diagnoses media.
- `FFmpeg` transforms media.
- Mediabunny is the primary web/electron media abstraction.
- FFmpeg is the production-grade fallback and export toolchain.

### Asset metadata

```ts
type Asset = {
  id: string;
  type: 'video' | 'audio' | 'image';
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
```

---

## 5.3 Mediabunny usage model

Mediabunny should be treated as the high-level media abstraction layer built on browser media primitives and WebCodecs-like capabilities.

Use it for:

- reading media files;
- parsing tracks;
- reading video metadata;
- extracting decoded samples;
- generating canvases for thumbnails;
- generating filmstrip;
- fetching preview frames.

### Thumbnail generation

```text
Asset
  -> choose timestamp, usually min(1s, duration / 2)
  -> CanvasSink / VideoSampleSink
  -> draw sample to canvas
  -> convert to ImageBitmap / Blob / data URL
  -> save thumbnail cache
```

### Filmstrip generation

```text
clip visible width + zoom level
  -> calculate thumbnail count
  -> calculate timestamps in source time
  -> request samples/canvases at timestamps
  -> convert to image resources
  -> cache by assetId + timestamp + size
  -> render inside clip
```

### Preview frame extraction

```text
Timeline current time
  -> resolve clip source time
  -> frame cache lookup
  -> if miss, fetch sample/canvas through Mediabunny
  -> compositor draws it to preview canvas
```

---

## 5.4 Timeline UI architecture

Timeline UI should be DOM-first.

### UI interaction reference

For timeline and editor-shell UI behavior, use OpenCut as the primary reference implementation:

- Repository: `https://github.com/OpenCut-app/OpenCut`
- Reference scope: timeline ruler scaling, zoom and scroll coupling, playhead seek/scrub behavior, clip drag/trim/split/delete interactions, track layout, clip selection/deselection, filmstrip rendering density, media library layout, preview controls, toolbar grouping, side panels, and export entry points.
- Apply the interaction model where it improves the MVP, but keep Agentic Video Workbench's architecture: React DOM timeline, timeline-driven Canvas preview, Mediabunny frame extraction, structured AI edit operations, typed Electron IPC, and FFmpeg export.
- Do not expand scope into a full OpenCut or CapCut clone. Any deliberate deviation from OpenCut because of MVP scope should be recorded in `docs/LIMITATIONS.md`.

### Why DOM-first

The timeline UI is mostly interactive rectangles and labels:

- tracks;
- clips;
- resize handles;
- playhead;
- ruler;
- context menu;
- selection;
- captions.

DOM is good for:

- pointer events;
- CSS states;
- text;
- menus;
- accessibility;
- debugging;
- faster iteration.

Canvas should be used for dense visual sublayers only:

- waveform;
- optional filmstrip strip rendering;
- high-density markers.

### Required timeline formulas

```ts
const pixelsPerSecond = basePps * zoom;
const x = time * pixelsPerSecond;
const time = x / pixelsPerSecond;

const clipLeft = clip.start * pixelsPerSecond;
const clipWidth = clip.duration * pixelsPerSecond;
```

### Required interactions

#### Drag clip

- Dragging changes `clip.start`.
- Snap to playhead, clip edges, and 0.
- Prevent negative start.
- Record operation.

#### Trim clip

- Left trim changes `clip.start`, `clip.duration`, `clip.sourceStart`.
- Right trim changes `clip.duration`.
- Prevent duration below minimum.

#### Split clip

At playhead time `t`:

```text
if clip.start < t < clip.start + clip.duration:
  left duration = t - clip.start
  right start = t
  right sourceStart = clip.sourceStart + left duration
```

#### Caption track

- Caption clip has start/duration/text/style.
- Preview compositor renders caption when current time overlaps.

---

## 5.5 Preview engine architecture

The editor preview should be driven by a timeline clock, not by a single media element.

### Preview flow

```text
play / seek / scrub
  -> TimelineClock emits currentTime
  -> resolveVisibleClips(timeline, currentTime)
  -> for each visible video clip:
       sourceTime = clip.sourceStart + (currentTime - clip.start)
       getFrame(assetId, sourceTime)
  -> compositor clears canvas
  -> compositor draws base video frame
  -> compositor draws overlays/captions
  -> compositor draws selection/debug overlays if needed
```

### MVP compositor

Use Canvas 2D first:

```ts
ctx.clearRect(0, 0, width, height);
ctx.drawImage(videoFrameCanvas, 0, 0, width, height);
renderCaptions(ctx, activeCaptions);
```

WebGL can be added later for:

- multiple video layers;
- filters;
- transitions;
- GPU texture pipeline.

### Frame cache

Implement a simple cache:

```ts
type FrameCacheKey = `${assetId}:${sourceTimeRounded}:${width}x${height}`;
```

Cache value can be:

- HTMLCanvasElement;
- OffscreenCanvas;
- ImageBitmap;
- lightweight wrapper with dispose method.

Required behavior:

- reuse current frame on pause;
- prefetch next frame during playback if possible;
- invalidate on asset removal;
- cap cache size to avoid memory explosion.

---

## 5.6 AI edit operation system

AI must produce structured operations.

### Input context to agent

```ts
type AgentEditContext = {
  userPrompt: string;
  projectSummary: {
    duration: number;
    assetCount: number;
    tracks: Array<{ id: string; type: string; clipCount: number }>;
  };
  timeline: Timeline;
  selectedClipId?: string;
  playheadTime?: number;
};
```

### Output schema

```ts
type AgentEditPlan = {
  title: string;
  rationale: string;
  operations: EditOperation[];
  warnings?: string[];
};
```

### Required validation

Before showing diff:

- operations must match schema;
- referenced clip IDs must exist;
- referenced track IDs must exist;
- operations must not produce negative duration;
- caption text must be reasonable length;
- operation count must be capped.

### Preview diff

Show:

- operation list;
- affected clips;
- before/after summary;
- warnings;
- approve / reject buttons.

AI operations are applied only after approval.

---

## 5.7 Export architecture

### MVP export scope

Export:

- one video track;
- one caption track;
- trim and split respected;
- caption burn-in;
- output mp4 H.264/AAC.

### Export flow

```text
user clicks export
  -> validate timeline
  -> build export plan
  -> build FFmpeg command/filtergraph
  -> start export job
  -> stream logs
  -> update progress if possible
  -> save output path
  -> show success/failure
```

### Export job model

```ts
type ExportJob = {
  id: string;
  projectId: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  startedAt?: string;
  finishedAt?: string;
  outputPath?: string;
  command?: string;
  logs: string[];
  error?: string;
};
```

### FFmpeg command builder

For MVP, it can build commands for simple cases and log unsupported cases.

Supported:

- trim single source;
- concatenate clips from same source if feasible;
- burn captions using generated `.srt` or drawtext;
- encode H.264/AAC.

If too much for one pass, implement command generation and a dry-run preview, then document exact limitation.

---

## 5.8 Observability and production engineering

### Logs

Log these events:

- app start;
- media import start/end/fail;
- metadata parse result;
- filmstrip generation start/end/fail;
- AI plan start/end/fail;
- operation apply;
- export start/progress/end/fail;
- uncaught errors.

### Error categories

```ts
type ErrorCategory = 'media_parse' | 'media_decode' | 'filmstrip' | 'timeline' | 'agent' | 'export' | 'ipc' | 'storage';
```

### Debug bundle

Export:

```json
{
  "project": {},
  "assets": [],
  "timeline": {},
  "logs": [],
  "errors": [],
  "exportJobs": [],
  "environment": {}
}
```

### Health / diagnostics

Show:

- app version;
- Electron/Chromium version if available;
- FFmpeg availability;
- ffprobe availability;
- Mediabunny status;
- project store status;
- provider mode: mock or real.

---

## 6. API / IPC contracts

### Renderer-facing APIs

```ts
window.videoWorkbench.selectMediaFile(): Promise<SelectedFile>;
window.videoWorkbench.probeWithFfprobe(path: string): Promise<FfprobeResult>;
window.videoWorkbench.generateProxy(path: string, options: ProxyOptions): Promise<ProxyResult>;
window.videoWorkbench.startExport(project: Project, options: ExportOptions): Promise<{ jobId: string }>;
window.videoWorkbench.getExportJob(jobId: string): Promise<ExportJob>;
window.videoWorkbench.cancelExport(jobId: string): Promise<void>;
window.videoWorkbench.readLogs(): Promise<LogEntry[]>;
window.videoWorkbench.exportDebugBundle(projectId: string): Promise<{ path: string }>;
```

### Security requirements

- Renderer cannot access Node APIs directly.
- All IPC inputs must be validated.
- File paths must come from user selection or project store.
- Do not execute arbitrary commands from AI output.

---

## 7. Demo scenario

### Demo input video

Use a small fixture video if possible. If no fixture is available, include instructions for user to import one.

### Demo steps

1. Launch app.
2. Import video.
3. App parses metadata.
4. App generates thumbnail and filmstrip.
5. User drags video to timeline or app auto-adds it.
6. User scrubs timeline; preview canvas updates.
7. User asks AI: “Add a title caption for the first 3 seconds.”
8. AI returns structured edit plan.
9. App shows preview diff.
10. User approves.
11. Timeline adds caption.
12. Preview shows caption.
13. User exports.
14. Export log appears.
15. Debug bundle can be exported.

---

## 8. Test plan

### Unit tests

#### Timeline operations

- insert clip;
- trim left;
- trim right;
- split clip;
- move clip;
- add caption;
- invalid operations rejected.

#### Resolver

- current time resolves visible clips;
- source time is calculated correctly;
- captions active during correct window.

#### Agent validation

- valid operation accepted;
- missing clip rejected;
- negative duration rejected;
- too many operations rejected.

#### Export builder

- single clip command generated;
- caption export generates subtitle asset or drawtext filter;
- unsupported timeline logs limitation.

### Integration tests

- parse metadata from fixture file;
- generate thumbnail/filmstrip;
- apply AI mock plan;
- create export job.

### E2E

If possible:

- start app;
- import fixture;
- AI adds caption;
- preview diff approval;
- export job starts.

---

## 9. Acceptance criteria

The MVP is accepted when:

- App starts from README.
- A video can be imported.
- Asset metadata is displayed.
- Thumbnail or filmstrip is generated.
- Timeline displays video clip.
- User can move/trim/split clip.
- Preview canvas updates when scrubbing.
- AI mock provider generates structured edit operations.
- Operations are shown as preview diff before applying.
- User can approve operations.
- Caption appears on preview.
- Export command/job exists and logs are visible.
- Debug bundle can be generated.
- Unit tests pass.
- Known limitations are documented.

---

## 10. Implementation notes

### 10.1 Mediabunny and ffprobe boundary

Use Mediabunny first for media import. If it fails, use ffprobe for diagnostics.

Do not overuse ffprobe for normal path if Mediabunny already gives metadata.

### 10.2 CanvasSink boundary

CanvasSink returns canvas outputs for frames. It is not a cache. Implement cache in app code.

### 10.3 Timeline DOM strategy

Use DOM for timeline blocks. Use CSS transforms for drag and absolute positioning. Avoid thousands of DOM nodes. For dense filmstrip/waveform, generate bitmap/canvas resources and display them in clips.

### 10.4 Preview compositor

Start with Canvas 2D. Keep compositor interface abstract so WebGL can replace it later.

```ts
interface PreviewCompositor {
  render(input: {
    canvas: HTMLCanvasElement;
    time: number;
    frames: Array<{ clip: Clip; image: CanvasImageSource }>;
    captions: Clip[];
  }): void;
}
```

### 10.5 Export consistency

Preview and export should share the same timeline schema. Export does not need to use the same renderer, but it must interpret clip start/duration/sourceStart consistently.

---

## 11. Suggested README structure

```md
# Agentic Video Workbench

## What it is

## Demo

## Architecture

## Media pipeline

## Timeline model

## AI edit operations

## Preview engine

## Export pipeline

## Observability

## How to run

## How to test

## Known limitations

## Future work
```

---

## 12. Future work

- WebGL compositor for multi-layer effects.
- Audio waveform generation.
- Proxy generation UI.
- ASR subtitles.
- Danmaku overlay and fixed subtitle overlay engine.
- Transitions.
- Multi-track export.
- Preview render cache.
- Hardware encoding detection.
- Real AI provider integration.
- User study with creators.
