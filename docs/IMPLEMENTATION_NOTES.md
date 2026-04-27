# Implementation Notes

## 2026-04-27 - Six-phase plan merge

- Source plan: `/Users/binjunwen/Downloads/video-editor-six-phase-codex-plan`.
- Copied direction into `ROADMAP.md` and `docs/phases/*`.
- Did not copy `prompts/`; those remain Codex-only reference material.
- Existing app already contains partial Phase 2, Phase 3, and Phase 5 work. We keep it, but future acceptance follows the six-phase docs.
- Latest code organization is Electron-rooted: `electron/main`, `electron/preload`, `electron/renderer/src/features/*`, plus cross-process contracts in `packages/shared`.
- Preview contract should use `FrameDescriptor` / `buildFrameDescriptor` / `Canvas2DCompositor` names.
