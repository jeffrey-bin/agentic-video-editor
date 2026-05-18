# AGENTS.md — Agentic Video Workbench

You are building **Agentic Video Workbench**, a compact production-minded AI video editing desktop app.

The goal is not to clone CapCut. The goal is to implement one coherent vertical slice that proves:

1. local video import;
2. media metadata parsing;
3. timeline UI;
4. filmstrip / thumbnails;
5. timeline-driven preview;
6. AI edit operations with preview diff and user confirmation;
7. FFmpeg export path;
8. production-grade logs, errors, debug bundle, and tests.

Build fewer features, but build the implemented path correctly and deeply.

---

## 0. Read first

Before coding, read:

- `REQUIREMENTS.md`
- `ROADMAP.md`
- `docs/ARCHITECTURE.md`
- `docs/IMPLEMENTATION_NOTES.md`
- the active `docs/phases/<phase>.md`
- this `AGENTS.md`

If the repository is empty, scaffold according to the architecture below. If the repository already exists, adapt without deleting useful existing code.

Current roadmap source of truth is the six-phase plan in `ROADMAP.md`. The imported `prompts/` material from `/Users/binjunwen/Downloads/video-editor-six-phase-codex-plan` is for Codex reference only and is not part of this repository.

---

## 1. Architecture principles

### 1.1 This is an editor, not just a player

Do not design the core preview around a single `HTMLVideoElement`.

The preview should be timeline-driven:

```text
Timeline Clock
  -> resolve visible clips at current time
  -> fetch frame by assetId + sourceTime
  -> composite video frame + captions + overlays
  -> draw to preview canvas
```

A simple media player can exist for asset inspection, but the main editing preview should be frame/compositor based.

### 1.2 Use Mediabunny as media abstraction layer

Use Mediabunny for:

- media input parsing;
- metadata extraction;
- track info;
- demux / sample access;
- VideoSampleSink / CanvasSink;
- thumbnail / filmstrip generation;
- preview frame extraction.

Use WebCodecs directly only if needed for lower-level frame pipeline control.

### 1.3 Use FFmpeg for production media processing

Use FFmpeg / ffprobe for:

- complex media fallback;
- proxy generation;
- final export;
- filtergraph composition;
- audio processing;
- subtitle burn-in;
- export logs and diagnostics.

Do not describe FFmpeg as a WebCodecs fallback. It is a different layer.

### 1.4 Timeline UI is not the preview compositor

Timeline UI can be DOM-based.

- Use React + CSS absolute positioning for tracks and clips.
- Use D3 scales if helpful for time-to-pixel mapping.
- Use Canvas for waveform or dense filmstrip only if needed.
- Use Canvas/WebGL for preview compositor.

Do not rewrite the whole timeline with canvas unless necessary.

### 1.4.1 OpenCut is the UI interaction reference

For UI-layer implementation questions, regressions, or ambiguous editor interactions, reference OpenCut before inventing a new behavior:

- Reference repository: `https://github.com/OpenCut-app/OpenCut`
- Use it for timeline interaction patterns: ruler scaling, zoom behavior, horizontal scroll, playhead seeking/scrubbing, clip drag, trim handles, split behavior, track layout, clip selection/deselection, and filmstrip density.
- Use it for editor shell patterns: media library placement, preview controls, toolbar grouping, side panels, and export affordances.
- Adapt the interaction model and visual structure; do not copy code wholesale or change this project's architecture to match OpenCut.
- Preserve this app's core model: timeline-driven Canvas preview, Mediabunny media abstraction, structured edit operations, FFmpeg export, typed IPC, and production diagnostics.
- If OpenCut's UI behavior differs from this app's MVP constraints, document the chosen deviation in `docs/LIMITATIONS.md` or the relevant architecture document.

### 1.5 AI must output edit operations, not arbitrary prose

The AI agent should produce structured edit operations:

```ts
insert_clip;
trim_clip;
split_clip;
add_caption;
delete_clip;
move_clip;
adjust_speed;
apply_transition;
```

Never let raw LLM text mutate project state directly.

### 1.6 User confirmation before mutation

AI-generated edits must first create a preview diff. The user must approve before operations are applied to the timeline.

### 1.7 Six-phase roadmap discipline

Future work follows `ROADMAP.md` and `docs/phases/*`:

1. Phase 1: Canvas 2D preview with `FrameDescriptor`.
2. Phase 2: Mediabunny media pipeline, frame cache, filmstrip, waveform.
3. Phase 3: editing UX, multi-track timeline, undo/redo, structured AI operations.
4. Phase 4: PixiJS/WebGL compositor using the same `FrameDescriptor`.
5. Phase 5: ffprobe, FFmpeg proxy/export, preview cache, logs/debug bundle.
6. Phase 6: FreeCut-style TypeScript/WebGPU compositor spike.

Some Phase 2, 3, and 5 code already exists. Do not roll it back. Future iterations should audit and harden existing code against the phase acceptance criteria, then write `PHASE_<N>_REPORT.md`.

Keep preview rendering driven by `FrameDescriptor` or an equivalent serializable render description. Timeline business logic must not depend on Canvas 2D, PixiJS, WebGL, or WebGPU details.

---

## 2. Recommended stack

If empty repo, use:

- Electron
- React
- TypeScript
- Vite
- SQLite or local JSON store for projects/runs/logs
- Mediabunny for metadata and frame extraction
- FFmpeg static binary or configurable local FFmpeg path
- Vitest
- Playwright or Electron E2E if practical
- Zod for schemas

If Electron setup becomes too slow, implement a web version first with the same renderer architecture, then document Electron IPC stubs. But the target architecture should remain Electron desktop.

---

## 3. Required repo structure

The current repository uses a feature-first duck organization under `src/features/*`. This supersedes older broad `src/components` and `src/lib` layout guidance for future edits.

```text
.
├── AGENTS.md
├── REQUIREMENTS.md
├── ROADMAP.md
├── README.md
├── .env.example
├── package.json
├── electron/
│   ├── main/
│   │   ├── main.ts
│   │   ├── ipc-handlers.ts
│   │   ├── ffmpeg.ts
│   │   ├── logs.ts
│   │   └── updater.ts
│   ├── preload/
│   │   ├── index.ts
│   │   └── ipc-client.ts
│   └── renderer/
│       ├── index.html
│       └── src/
│           ├── app/
│           ├── features/
│           │   ├── app-shell/
│           │   ├── media-library/
│           │   ├── media/
│           │   ├── timeline/
│           │   ├── preview/
│           │   ├── agent-panel/
│           │   ├── export-panel/
│           │   ├── logs-panel/
│           │   ├── project/
│           │   └── observability/
│           └── styles/
├── packages/
│   └── shared/
│       ├── project/
│       ├── ipc/
│       ├── export/
│       └── observability/
├── tests/
│   └── e2e/
└── docs/
    ├── ARCHITECTURE.md
    ├── IMPLEMENTATION_NOTES.md
    ├── MEDIA_PIPELINE.md
    ├── DEMO_SCRIPT.md
    ├── LIMITATIONS.md
    └── phases/
```

---

## 4. Core data models

Implement these types and validate with Zod at storage/API/IPC boundaries.

```ts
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

export type Timeline = {
  duration: number;
  fps: number;
  tracks: Track[];
};

export type Track = {
  id: string;
  type: 'video' | 'audio' | 'caption' | 'overlay';
  name: string;
  muted?: boolean;
  locked?: boolean;
  clips: Clip[];
};

export type Clip = {
  id: string;
  assetId?: string;
  type: 'video' | 'audio' | 'caption' | 'overlay';
  start: number;
  duration: number;
  sourceStart?: number;
  sourceDuration?: number;
  text?: string;
  style?: Record<string, unknown>;
  transform?: {
    x?: number;
    y?: number;
    scale?: number;
    opacity?: number;
  };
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
```

---

## 5. Required features

### 5.1 Project shell

Implement a desktop app shell with:

- media library panel;
- preview panel;
- timeline panel;
- AI command panel;
- export panel;
- logs/debug panel.

### 5.2 Media import

Required flow:

```text
user selects video file
  -> Mediabunny parses metadata
  -> create Asset record
  -> generate thumbnail and filmstrip
  -> add asset to media library
```

If Mediabunny cannot parse or decode:

```text
  -> run ffprobe for deep diagnostics
  -> show clear error or offer FFmpeg proxy generation
```

### 5.3 Filmstrip and thumbnails

Implement:

- first thumbnail for media library;
- timeline filmstrip for video clips;
- cache by `assetId + timestamp + size`;
- regenerate on zoom level change only when necessary.

### 5.4 Timeline UI

Use DOM-based timeline as primary approach.

Required interactions:

- show tracks;
- show clips;
- horizontal scroll;
- zoom in/out;
- playhead;
- drag clip horizontally;
- trim clip left/right;
- split clip at playhead;
- add caption;
- undo/redo if possible.

For MVP, at least one video track and one caption track must work.

### 5.5 Preview engine

Implement timeline-driven preview:

- TimelineClock controls time.
- Resolve visible clips at current time.
- For video clips, fetch frame by asset + source time.
- Composite video frame and captions on a preview canvas.
- Support play / pause / seek / scrub.

Canvas 2D is acceptable for MVP. WebGL can be scaffolded or added if time allows.

### 5.6 AI editing

Implement AI command panel:

User examples:

- “Cut a 15 second highlight from the most interesting part.”
- “Add a title caption at the beginning.”
- “Split this clip at 3 seconds and remove the first part.”
- “Add subtitles for this short script.”

AI flow:

```text
user prompt
  -> planner provider
  -> structured edit operations
  -> validate operations
  -> generate preview diff
  -> user confirms
  -> apply operations to timeline
```

Mock provider must work without API key.

### 5.7 Export

Implement minimum export:

- export selected timeline range or entire timeline;
- use original source if possible;
- generate FFmpeg command or filtergraph;
- support trimming and caption burn-in for MVP;
- record export job status and logs;
- show failure reason.

If full multi-track export is too much, implement export for:

```text
one video track + caption track
```

but design data model for multi-track.

### 5.8 Production harness

Required:

- structured logs;
- error collection;
- export logs;
- media import logs;
- debug bundle export;
- health check / diagnostics page;
- provider fallback;
- project file versioning;
- test fixtures;
- unit tests.

---

## 6. IPC requirements

Implement typed IPC APIs if using Electron.

Minimum IPC methods:

```ts
selectMediaFile(): Promise<{ path: string; name: string }>;
probeWithFfprobe(path: string): Promise<FfprobeResult>;
generateProxy(path: string, options: ProxyOptions): Promise<{ proxyPath: string }>;
startExport(project: Project, options: ExportOptions): Promise<{ jobId: string }>;
getExportJob(jobId: string): Promise<ExportJob>;
cancelExport(jobId: string): Promise<void>;
readLogs(): Promise<LogEntry[]>;
exportDebugBundle(projectId: string): Promise<{ path: string }>;
```

Renderer must not call Node filesystem APIs directly. Use preload bridge.

---

## 7. Six-phase implementation plan

Use `ROADMAP.md` and `docs/phases/*` as the active plan. The older 10-hour implementation outline below is historical context only; do not use it to override the six-phase roadmap.

### Phase 1 — scaffold and core models

- Electron + React + TypeScript app.
- Project/asset/timeline types.
- Project store.
- Basic layout.

### Phase 2 — media import and filmstrip

- File select.
- Mediabunny metadata parse.
- Create asset record.
- Generate thumbnail.
- Generate simple filmstrip for one clip.
- Add media library.

### Phase 3 — timeline and preview

- DOM timeline with one video track and one caption track.
- Drag and trim clip.
- Playhead and zoom.
- Timeline-driven preview canvas.
- Draw video frame and captions.

### Phase 4 — AI edit operations

- Mock planner provider.
- Structured edit operation schema.
- Validate generated operations.
- Preview diff.
- Confirm and apply.

### Phase 5 — export and production harness

- FFmpeg export for one video track + captions.
- Export job logs.
- Error collection.
- Debug bundle.
- Tests.
- README and demo script.

If time runs out, prioritize:

1. media import + metadata + filmstrip;
2. timeline data model + UI;
3. preview canvas;
4. AI edit operation + preview diff;
5. FFmpeg export;
6. observability and tests.

---

## 8. Testing requirements

Unit tests:

- edit operations update timeline correctly;
- trim boundaries are valid;
- split creates two clips correctly;
- visible clips resolver works;
- frame cache key generation works;
- AI edit operation validation rejects invalid ops;
- FFmpeg command builder handles one video track + captions.

Integration tests:

- import fixture video and create asset metadata;
- generate filmstrip thumbnails;
- apply mock AI operation and update timeline;
- run export command builder.

E2E happy path if possible:

- launch app;
- import fixture media;
- drag clip to timeline;
- add caption through AI mock;
- preview shows caption;
- export starts and logs appear.

---

## 9. Quality bar

Final repository must include:

- working desktop or web fallback app;
- media import;
- timeline UI;
- filmstrip;
- preview canvas;
- AI edit operations;
- preview diff;
- FFmpeg export path;
- logs/debug bundle;
- tests;
- README;
- media pipeline doc;
- known limitations.

---

## 10. Do not do

- Do not build a full CapCut clone.
- Do not rely on remote API keys for demo.
- Do not use raw LLM output to mutate timeline.
- Do not put media pipeline logic in React components.
- Do not hide media import failures.
- Do not claim frame accuracy unless implemented via timestamp/frame logic.
- Do not implement final export through DOM screenshots.
- Do not make FFmpeg a fake placeholder; if unavailable, build command and log limitation clearly.

---

## 11. Final response expected from Codex

At the end, summarize:

1. implemented features;
2. commands to run;
3. test results;
4. demo steps;
5. media pipeline limitations;
6. export limitations;
7. files changed.
