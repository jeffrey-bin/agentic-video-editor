# Agentic Video Workbench

Agentic Video Workbench is a compact Electron + React MVP for a production-minded AI video editing workflow:

```text
import video -> parse metadata -> generate thumbnail/filmstrip -> timeline -> canvas preview -> AI edit diff -> approve -> FFmpeg export
```

It is intentionally not a CapCut clone. The implemented path proves one vertical slice deeply: local import, media metadata, multi-track timeline editing, timeline-driven preview, structured AI operations, FFmpeg export jobs, logs, diagnostics, and tests.

## How To Run

```bash
pnpm install
pnpm dev
```

On this machine the Homebrew pnpm shim prints a stale interpreter warning, but the standalone pnpm binary still runs. If that bothers your shell, run the same scripts with `corepack pnpm ...` or reinstall pnpm.

Useful commands:

```bash
pnpm test
pnpm test:e2e
pnpm test:playwright
pnpm typecheck
pnpm build
pnpm pack:dir
pnpm dist
```

The app uses the mock planner by default and does not require a remote API key.

## Demo

1. Run `pnpm dev`.
2. Click the import button in the Media panel.
3. Select a local video file, or use `tests/fixtures/demo-source.mp4`.
4. Mediabunny parses metadata and generates a thumbnail plus timeline filmstrip.
5. The first imported clip is placed on the video track.
6. Scrub the DOM timeline; the preview canvas resolves the active clip and asks Mediabunny for the frame at source time.
7. Add video tracks, zoom, trim, split, add captions, or delete clips/tracks from the timeline toolbar.
8. In the Agent panel, run: `Add a title caption for the first 3 seconds`.
9. Review the preview diff. The timeline is not mutated yet.
10. Click Approve.
11. Scrub or play; playback is capped to a safe preview cadence and captions are composited on the preview canvas.
12. Open Export, run Dry run or Start export.
13. Open Logs and export a debug bundle.

## Architecture

- `electron/` owns filesystem access, ffprobe diagnostics, FFmpeg proxy/export processes, export jobs, logs, health checks, and debug bundle writing.
- `src/features/media/` owns Mediabunny metadata parsing, track summaries, thumbnail/filmstrip generation, frame extraction, and frame cache keys.
- `src/features/timeline/` owns edit operations, commands, snapping helpers, visible clip resolution, and time/pixel math.
- `src/features/preview/` owns `FrameDescriptor`, stale render protection, playback cadence helpers, and Canvas 2D compositor.
- `src/features/agent-panel/` owns mock provider planning, Zod validation, and preview diff creation.
- `src/features/*` follows feature-first duck organization: UI, domain helpers, commands, and local tests live together.

## Roadmap

Future iteration follows [ROADMAP.md](ROADMAP.md) and [docs/phases](docs/phases):

1. Canvas 2D compositor and `FrameDescriptor`.
2. Mediabunny media pipeline/cache.
3. Editing UX and structured AI operations.
4. PixiJS/WebGL compositor.
5. Production media workflow.
6. FreeCut-style WebGPU compositor spike.

## Media Pipeline

Mediabunny is the primary media abstraction. The renderer reads the user-selected `File` with `Input` + `BlobSource`, extracts track metadata, checks decode support, and uses `CanvasSink` for thumbnails, filmstrip frames, and preview frames.

ffprobe is used for diagnostics when Mediabunny parsing fails. FFmpeg is used for proxy generation and export; it is not presented as a WebCodecs fallback.

## Timeline Model

The timeline UI is DOM-first. Tracks and clips are absolutely positioned with:

```ts
const pixelsPerSecond = basePps * zoom;
const x = time * pixelsPerSecond;
const clipWidth = clip.duration * pixelsPerSecond;
```

The preview does not play a single `HTMLVideoElement`. It uses:

```text
playhead time -> resolve visible clips -> source time -> Mediabunny frame -> Canvas 2D compositor
```

For UI-layer timeline and editor-shell behavior, OpenCut is the standing reference: <https://github.com/OpenCut-app/OpenCut>. Use it to guide ruler scaling, zoom/scroll, playhead scrubbing, clip drag/trim/split/delete, selection behavior, filmstrip density, preview controls, and panel layout while keeping this app's timeline-driven preview and media pipeline architecture.

## AI Edit Operations

The demo provider is deterministic and offline. It returns structured operations such as `add_caption`, `trim_clip`, and `split_clip`. Plans are validated against the current timeline before a diff is shown. The user must approve before operations mutate project state.

## Export Pipeline

The MVP builds and runs an FFmpeg command for one video track plus caption burn-in through generated SRT. Export jobs are logged and can be polled/cancelled through typed IPC.

Installer packaging is handled by `electron-builder`. See `docs/PACKAGING.md` for artifact naming, FFmpeg binary bundling, local smoke packaging, and release-signing constraints.

## Observability

- Main-process logs for app start, IPC, ffprobe, proxy, export, and debug bundles.
- Renderer logs for import and AI planning.
- Renderer error collection.
- Health panel for FFmpeg, ffprobe, Mediabunny, project store, and provider mode.
- Debug bundle export with project, timeline, logs, jobs, and environment.

## Persistence

The app starts with a fresh session project by default so a previous crash or closed session does not leave stale clips on the timeline. The local JSON `ProjectStore` is still present for explicit snapshots and debug bundles.

## Known Limitations

- Export supports the first video clip only. Additional video clips are logged as an MVP limitation.
- Audio mixing and multi-track video export composition are not implemented.
- Preview frame precision depends on Mediabunny timestamp lookup and browser decoder support.
- The mock planner does not analyze video content.
- Project persistence is localStorage JSON rather than SQLite.
- The UI is optimized for desktop widths.

See [docs/LIMITATIONS.md](docs/LIMITATIONS.md) for details.
