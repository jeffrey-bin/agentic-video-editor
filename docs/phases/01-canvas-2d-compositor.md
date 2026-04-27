# Phase 1 - Canvas 2D Compositor

## Goal

```text
Timeline Clock
  -> visible clip resolver
  -> FrameDescriptor
  -> Canvas2DCompositor
  -> preview canvas
```

This phase proves the editor has a timeline-driven render pipeline, not only a UI mock.

## Scope

Implement:

- serializable timeline schema;
- small sample timeline or test fixtures;
- DOM-first timeline view with tracks and clips;
- preview canvas;
- play / pause / seek;
- `resolveVisibleClips(timeline, currentTime)`;
- `buildFrameDescriptor(timeline, currentTime, assets?)`;
- `Canvas2DCompositor`;
- tests for time mapping, visible clip resolution, descriptor building, and safe empty render.

Do not add new work in this phase for:

- Mediabunny-heavy media extraction;
- FFmpeg;
- PixiJS/WebGL;
- AI generation;
- full drag/trim/split editing.

## Current Status

Implemented, with some later-phase features already present. The naming cleanup should keep `FrameDescriptor` as the stable contract.

## Acceptance

- User can press play and see preview canvas update.
- User can seek and see playhead move.
- Video placeholder or decoded video frame renders from current time.
- Caption renders only during its time range.
- Timeline state is serializable JSON.
- Pure tests pass.
- `PHASE_01_REPORT.md` exists.
