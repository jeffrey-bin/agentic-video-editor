# Six-Phase Roadmap

Agentic Video Workbench now follows the six-phase editor plan from `/Users/binjunwen/Downloads/video-editor-six-phase-codex-plan`.

The `prompts/` directory from that package is for Codex reference only and is intentionally not copied into this repo.

## Phase Order

| Phase                        | Core outcome                                                                | Must not do                                            |
| ---------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------ |
| 1. Canvas 2D compositor      | Timeline clock, visible clip resolver, `FrameDescriptor`, Canvas 2D preview | No new Mediabunny-heavy work, no FFmpeg, no WebGL      |
| 2. Media pipeline/cache      | Mediabunny metadata, frame cache, filmstrip, waveform interface             | No multi-track edit complexity beyond asset display    |
| 3. Editing UX/AI ops         | Multi-track editing, drag/trim/split/snap, undo/redo, structured AI ops     | No WebGL migration                                     |
| 4. PixiJS/WebGL compositor   | GPU-friendly compositor consuming the same `FrameDescriptor`                | No proxy/export implementation unless needed for tests |
| 5. Production media workflow | ffprobe diagnostics, FFmpeg proxy/export, preview cache, logs/debug bundle  | No WebGPU/WASM rewrite                                 |
| 6. WebGPU spike              | FreeCut-style TypeScript/WebGPU/WGSL compositor spike                       | Do not block MVP; no Rust/WASM/wgpu                    |

## Current Repo Status

The current codebase already contains partial Phase 2, Phase 3, and Phase 5 work. Do not roll this back.

Future iteration should still use the six phases as the acceptance structure:

1. Finish and report Phase 1 naming and preview contract.
2. Audit existing Phase 2 work against `docs/phases/02-media-pipeline-cache.md`.
3. Audit existing Phase 3 work against `docs/phases/03-editing-ux-ai-ops.md`.
4. Implement Phase 4 only after the `FrameDescriptor` contract is stable.
5. Harden Phase 5 production media work after GPU preview decisions are clear or if export/proxy becomes urgent.
6. Keep Phase 6 as a dev spike, not production dependency.

## Phase Output Contract

Each phase must produce:

- working demo path;
- type-safe core models;
- pure logic tests;
- expected error handling;
- `PHASE_<N>_REPORT.md`;
- no unrelated refactors;
- no broken existing functionality.
