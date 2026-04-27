# Phase 6 - FreeCut-style WebGPU Compositor Spike

## Goal

Build a TypeScript + WebGPU + WGSL compositor spike that can render the existing `FrameDescriptor` into a preview canvas, while keeping Canvas 2D / PixiJS as safe fallbacks.

## Direction

Use the FreeCut-style browser/Electron-native WebGPU direction first.

Do not implement Rust, WASM, wgpu, wasm-pack, or an OpenCut-style binary renderer in this phase unless explicitly requested later.

## Scope

Implement:

- WebGPU availability detection and fallback;
- `Compositor` interface compatibility;
- `WebGPUCompositorSpike`;
- texture upload for canvas/ImageBitmap/Mediabunny `CanvasSink` frames;
- small texture cache with disposal;
- basic textured quad rendering with transform, opacity, z-order;
- simple blend mode or documented limitation;
- simple transition demo;
- dev page or route for compositor status, demo scene, fallback status, and frame timing.

Do not implement:

- production compositor replacement;
- GPU final export;
- full shader effect system;
- complex masks;
- advanced text layout;
- color management/HDR;
- audio processing.

## Acceptance

- App still works when WebGPU is unavailable.
- Canvas2D or PixiJS fallback remains available.
- Dev demo renders 2-4 layered textures when WebGPU is available.
- Texture resources release on dispose.
- Device loss is detected or reported.
- CI does not depend on real GPU availability.
- `PHASE_06_REPORT.md` documents benchmark data, limitations, fallback behavior, and next steps.
