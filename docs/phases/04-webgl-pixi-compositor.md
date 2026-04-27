# Phase 4 - PixiJS / WebGL Compositor

## Goal

```text
FrameDescriptor
  -> Canvas2DCompositor or PixiCompositor
  -> preview canvas
```

Upgrade preview to a GPU-friendly compositor while preserving the same `FrameDescriptor` contract.

## Scope

Implement:

- `Compositor` interface;
- keep `Canvas2DCompositor`;
- `PixiCompositor` or WebGL compositor;
- texture cache for media frames, images, and subtitle canvases;
- transform, opacity, layer order;
- one simple filter or transition demo;
- runtime switch between Canvas 2D and Pixi/WebGL.

Do not implement:

- full shader library;
- WebGPU;
- WASM compositor;
- FFmpeg export.

## Acceptance

- User can switch Canvas2D and Pixi/WebGL preview.
- Pixi/WebGL renders the same sample timeline as Canvas2D.
- Multiple layers composite in correct order.
- Opacity and transform work.
- One simple effect/transition demo exists.
- Canvas2D fallback remains functional.
- `PHASE_04_REPORT.md` exists.
