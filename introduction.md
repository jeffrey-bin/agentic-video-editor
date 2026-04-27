# Agentic Video Workbench Architecture Introduction

Agentic Video Workbench is a small desktop video editor built around one complete workflow. It imports local footage, reads real media metadata, shows that footage on a timeline, previews the timeline through a canvas compositor, lets an AI planner propose structured edits, asks the user to approve those edits, then exports with FFmpeg.

The important idea is that this is an editor, not just a video player. A normal player asks one `HTMLVideoElement` to play a file from start to finish. An editor asks, at every timeline time, which clips are visible, where each clip points inside its source media, and which overlays or captions should be composited. That is why the preview pipeline looks like this:

```text
Timeline time
  -> visible timeline clips
  -> source media timestamps
  -> decoded frames from Mediabunny
  -> Canvas 2D compositor
  -> preview output
```

## 1. Desktop Shell

Electron is used for the desktop boundary. The main process owns privileged work:

- opening native file dialogs;
- running `ffprobe`;
- running `ffmpeg`;
- writing debug bundles;
- tracking export jobs;
- reporting health and logs.

The renderer does not call Node filesystem APIs directly. It calls `window.videoWorkbench`, which is exposed by `electron/preload.ts`. Inputs are validated in IPC before they reach privileged code.

## 2. Media Layer

Mediabunny is the primary media abstraction. When the user chooses a video, the renderer receives a browser `File` and creates:

```ts
new Input({
  formats: ALL_FORMATS,
  source: new BlobSource(file)
});
```

From there the app reads duration, all video/audio track summaries, codec, resolution, fps estimate, rotation, audio presence, and decode support. If the primary video track can decode, `CanvasSink` generates:

- one media-library thumbnail;
- a small source filmstrip for the timeline, then repeats nearest cached frames to visually cover each clip width;
- preview frames at playhead-driven source timestamps.

Some local camera files, especially HEVC/MOV/HDR variants, can be parsed successfully while the Electron renderer cannot decode or extract preview frames from them. In that case the app now runs ffprobe diagnostics, generates an FFmpeg H.264 proxy, reads that proxy back through typed IPC, and registers the proxy file for preview. The project still keeps the original path on the asset and records the proxy path separately.

The app owns caching. Mediabunny gives decoded canvases; `FrameCache` decides reuse and eviction.

## 3. Project And Timeline Model

The project is JSON-shaped and validated with Zod:

- `Project` contains assets and one timeline.
- `Asset` records original source metadata.
- `Timeline` contains tracks.
- `Track` contains clips.
- `Clip` describes timeline placement and source timing.

Timeline operations are pure functions in `src/lib/timeline/operations.ts`. This makes edits testable without the UI. The Phase 1 project starts with one video track, one caption track, and one overlay/sticker track. The first imported video clip is inserted at timeline second `0`, and the timeline view keeps the clip's visual left edge aligned with the zero-second playhead.

For example, trimming the left side of a clip changes three values together:

```text
clip.start       moves right
clip.duration    becomes shorter
clip.sourceStart moves forward by the same delta
```

The timeline UI is DOM-first because clips, tracks, labels, handles, focus, and pointer events are natural DOM work. Canvas is reserved for preview compositing and dense media visuals. The current editor can add/delete video tracks, delete clips, split, trim, add captions, zoom, and keep timeline duration tied to the real last clip end.

Blank timeline clicks scrub the playhead and clear clip selection. Clip body clicks select or drag the clip; hidden internal controls do not steal pointer events from normal selection and drag gestures.

Session behavior is conservative after the latest stabilization pass: the app starts with a fresh project by default, so a previous closed or crashed session does not leave stale clips on the timeline. The local JSON `ProjectStore` remains available for explicit snapshots and debug bundles.

## 4. Preview Engine

The preview canvas is driven by timeline state. When the playhead changes:

1. `resolveVisibleClips` finds active video, overlay/sticker, and caption clips.
2. Media-backed clips are converted from timeline time to source time.
3. Playback time is quantized to a bounded preview FPS so play does not flood the decoder.
4. `MediabunnyFrameService` retrieves canvases for visible source timestamps.
5. `renderPreviewFrame` draws visible video and overlay frames with Canvas 2D `drawImage`, then draws captions with `drawText`-style canvas text calls.

The compositor supports the Phase 1 transform surface: `x`, `y`, `width`, `height`, `rotate`, `scale`, and `opacity`. This is intentionally small, but it proves the right editor architecture: the preview is rendered from timeline state at the current playhead time, not from a standalone media player.

Only one preview render pump is allowed to run at a time. If zooming, trimming, or playback creates newer requests while a frame is still decoding, the stale request is prevented from drawing back into the canvas and the latest request is rendered next.

This keeps preview behavior aligned with export behavior: both interpret the same timeline schema.

## 5. AI Editing

The AI layer never mutates the project directly. It returns an `AgentEditPlan`:

```ts
{
  title: string;
  rationale: string;
  operations: EditOperation[];
  warnings?: string[];
}
```

The operations are validated with Zod and checked against the current timeline. Missing clip IDs, missing track IDs, invalid durations, and overly large plans are rejected. After validation, the app creates a preview diff:

```text
before timeline summary
operation summaries
after timeline summary
```

Only when the user clicks Approve does the app apply the operations.

The default provider is `MockPlannerProvider`, so the demo works offline without API keys.

## 6. Export

Export is intentionally scoped. The MVP supports one video clip and caption burn-in:

```text
timeline clip sourceStart/duration
  -> ffmpeg -ss sourceStart -t duration -i original
  -> generated SRT file for captions
  -> subtitles filter
  -> H.264/AAC MP4 output
```

The command builder is pure and tested. The Electron main process writes the SRT, starts FFmpeg, captures logs, updates job state, and exposes polling/cancel APIs.

Multi-track preview is supported for the editor path, but export remains intentionally scoped to the first video clip plus captions for this MVP.

## 7. Observability

The app records structured logs for important production events: app start, import, ffprobe, proxy, AI plan, operation approval, export, and debug bundles. Renderer errors are captured separately. The diagnostics panel shows:

- FFmpeg availability;
- ffprobe availability;
- Mediabunny status;
- project store status;
- provider mode;
- recent logs;
- renderer errors.

The debug bundle is JSON that includes project state, assets, timeline, logs, export jobs, and environment data.

## 8. Why This Shape Works

This architecture keeps risky or complex work behind stable boundaries:

- media details live in the media adapter;
- timeline mutations are pure and tested;
- the preview compositor receives a resolved render plan;
- AI returns schemas, not arbitrary text;
- export reads the same project model as preview;
- Electron handles privileged filesystem and process work.

That makes the MVP small, but real: every implemented feature sits on the same path a larger editor would extend.

## 9. Current Test Harness

The regression suite now has two layers:

- Vitest unit/integration tests cover timeline duration after moving a clip, deletion shrinking duration, track add/delete rules, filmstrip coverage planning, overlay preview planning, transform/opacity drawing, stale preview render suppression, AI diff approval, and FFmpeg command building.
- Playwright launches the built Electron app, imports `tests/fixtures/demo-source.mp4`, verifies the imported clip is visually aligned to second `0`, checks the preview canvas has real video pixels, exercises deselection, drag, zoom, trim, caption insertion, AI diff approval, video track add/delete, preview playback responsiveness, and clip deletion.
