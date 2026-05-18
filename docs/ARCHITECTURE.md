# Architecture

Agentic Video Workbench separates desktop privileges, media processing, editor state, AI planning, preview rendering, and UI.

## Process Boundary

```text
Electron Main
  - open dialogs
  - ffprobe diagnostics
  - FFmpeg proxy/export processes
  - export job store
  - logs and debug bundles

Preload Bridge
  - typed window.videoWorkbench API
  - no direct Node APIs in renderer

Renderer
  - React UI shell
  - Mediabunny browser media parsing/decoding
  - DOM timeline
  - Canvas 2D preview compositor
  - mock AI planner diff approval
```

Packaging follows the same boundary:

- main owns native process execution and FFmpeg/ffprobe lifecycle.
- preload owns the typed `ipcRenderer` bridge client.
- renderer never imports Electron, Node filesystem APIs, or FFmpeg binaries directly.
- shared packages own Zod schemas and cross-process data contracts.

## Core Modules

Code is organized by duck mode: everything that belongs to a feature lives with that feature.

- `electron/main`: Electron main process, window lifecycle, FFmpeg/ffprobe process management, IPC handlers.
- `electron/preload`: typed bridge exposing `window.videoWorkbench`, no renderer Node access.
- `electron/renderer`: React renderer application.
- `electron/renderer/src/features/app-shell`: top-level shell, app state coordination hooks, error boundary, architecture guard tests.
- `electron/renderer/src/features/media-library`: import UI.
- `electron/renderer/src/features/media`: Mediabunny adapter, metadata normalization, filmstrip planning, frame cache, proxy description, asset view model.
- `electron/renderer/src/features/timeline`: DOM timeline, command pipeline, pure edit operations, visible clip resolver, snapping/time-to-pixel helpers.
- `electron/renderer/src/features/preview`: canvas preview shell, timeline preview plan, Canvas 2D compositor, render loop adapter.
- `electron/renderer/src/features/agent-panel`: prompt capture, provider interface, mock provider, operation validation, structured operation diff, approval flow.
- `electron/renderer/src/features/export-panel`: dry-run/export controls and job status UI.
- `electron/renderer/src/features/logs-panel`: logs, health, debug bundle UI.
- `electron/renderer/src/features/project`: renderer project session, migrations, local JSON store.
- `packages/shared`: cross-process schemas, IPC API contract, shared project types, export command builder, export job model, structured logger, error store, debug bundle assembly.

## UI Reference

OpenCut is the standing reference for editor UI behavior: `https://github.com/OpenCut-app/OpenCut`.

Use OpenCut to resolve UI-layer questions around timeline ruler scale, zoom, scroll, playhead seeking/scrubbing, clip drag and trim, split/delete behavior, track layout, filmstrip density, preview controls, media library layout, toolbar grouping, side panels, and export affordances.

This is a reference for interaction design and implementation patterns, not a dependency or clone target. Agentic Video Workbench keeps its own boundaries: React DOM timeline, timeline-driven Canvas preview, Mediabunny frame extraction, structured AI operations, typed Electron IPC, FFmpeg export, and diagnostics. Deviations from OpenCut should be intentional and documented.

## Six-phase Roadmap Contract

The active development plan lives in `ROADMAP.md` and `docs/phases/*`.

Important architecture invariant:

```text
Timeline + currentTime
  -> resolveVisibleClips
  -> buildFrameDescriptor
  -> Compositor implementation
  -> preview canvas
```

Canvas 2D, PixiJS/WebGL, and WebGPU must consume the same `FrameDescriptor` contract. Timeline operations, AI edits, and export planning must not depend on a concrete preview renderer.

## State Flow

```text
Media import
  -> Asset record
  -> Timeline clip insertion
  -> ProjectStore save

Timeline interaction
  -> Pure operation or focused clip update
  -> ProjectStore save
  -> Preview render effect

AI planning
  -> PlannerProvider
  -> Zod + timeline validation
  -> PlanDiff
  -> User approval
  -> applyEditOperations

Export
  -> projectSchema validation in IPC
  -> buildExportCommand
  -> write SRT
  -> spawn FFmpeg
  -> stream job logs
```

## Frontend Organization

Use the duck model for renderer and domain code: code that changes together lives together. Prefer component/domain folders over broad layer folders when a feature owns UI, hooks, commands, local tests, and feature-specific helpers.

Current renderer UI shape:

Primary editor timeline feature path: `electron/renderer/src/features/timeline`.

```text
electron/
  main/
    main.ts
    ipc-handlers.ts
    ffmpeg.ts
  preload/
    index.ts
    ipc-client.ts
  renderer/
    index.html
    src/
      app/
        main.tsx
      styles/
        tailwind.css
        base.css
      features/
  app-shell/
    App.tsx
    ErrorBoundary.tsx
    hooks/
  timeline/
    TimelinePanel.tsx
    commands.ts
    commands.test.ts
    operations.ts
    resolver.ts
    snapping.ts
    viewport.ts
  media/
    mediabunny-adapter.ts
    filmstrip.ts
    frame-cache.ts
    metadata.ts
  media-library/
    MediaLibraryPanel.tsx
  preview/
    PreviewPanel.tsx
    compositor.ts
    render-loop.ts
  agent-panel/
    AgentPanel.tsx
    planner.ts
    mock-provider.ts
  export-panel/
    ExportPanel.tsx
    ffmpeg-filtergraph.ts
    export-job.ts
  logs-panel/
    LogsPanel.tsx
  project/
    types.ts
    schema.ts
    store.ts
  observability/
    logger.ts
    error-store.ts
packages/
  shared/
    src/
      project/
        types.ts
        schema.ts
      ipc/
        video-workbench-api.ts
      export/
        ffmpeg-filtergraph.ts
        export-job.ts
      observability/
        logger.ts
        error-store.ts
```

There is no root `src`, `src/components`, or `src/lib` layer. New renderer work should import from `electron/renderer/src/features/<feature>`. Cross-process contracts belong in `packages/shared`.

Renderer styling enters through Tailwind at `electron/renderer/src/styles/tailwind.css`. Feature-specific legacy CSS is split beside feature folders while classes are migrated to Tailwind utilities over time.

## Editor Command Pipeline

Manual UI edits, AI-generated edits, undo/redo, preview diff, and export planning should converge on the same command pipeline.

```text
UI gesture / toolbar action / AI plan
  -> TimelineCommand
  -> executeTimelineCommand
  -> EditOperation validation and application
  -> project commit
  -> preview/export/debug consumers
```

First-class timeline command factories:

- `insert_clip`
- `trim_clip`
- `split_clip`
- `move_clip`
- `delete_clip`
- `add_caption`
- `adjust_speed`
- `apply_transition`

The first implementation intentionally maps `TimelineCommand` to the existing `EditOperation` union. That keeps the refactor low-risk while creating one command entrypoint for future history transactions, command labels, telemetry, AI diff metadata, and undo/redo batching.

## Packaging Contract

The desktop app is packaged through `electron-builder`.

- `pnpm pack:dir` creates an unpacked app for local smoke testing.
- `pnpm dist` creates final installer artifacts with `--publish never`.
- `pnpm dist:mac`, `pnpm dist:win`, and `pnpm dist:linux` provide explicit platform targets.
- Artifacts are written to `release/` and ignored by git.
- FFmpeg and ffprobe come from bundled `ffmpeg-static-electron` and `ffprobe-static-electron` packages.
- Both media binaries are listed in `asarUnpack`; runtime code must not fall back to system-level `ffmpeg` or `ffprobe`.
- Signing and notarization credentials are release-environment concerns and must not be committed.
