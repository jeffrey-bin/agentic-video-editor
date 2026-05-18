# Implementation Notes

## 2026-04-27 - Six-phase plan merge

- Source plan: `/Users/binjunwen/Downloads/video-editor-six-phase-codex-plan`.
- Copied direction into `ROADMAP.md` and `docs/phases/*`.
- Did not copy `prompts/`; those remain Codex-only reference material.
- Existing app already contains partial Phase 2, Phase 3, and Phase 5 work. We keep it, but future acceptance follows the six-phase docs.
- Latest code organization is Electron-rooted: `electron/main`, `electron/preload`, `electron/renderer/src/features/*`, plus cross-process contracts in `packages/shared`.
- Preview contract should use `FrameDescriptor` / `buildFrameDescriptor` / `Canvas2DCompositor` names.

## 2026-05-17 - Architecture ground rules from review

- Treat the repository as an Electron app root: `electron/main`, `electron/preload`, and `electron/renderer` are peers under the desktop boundary.
- Keep preload as the bridge client layer. Main process owns `ipcMain` handlers; preload owns `ipcRenderer` calls and exposes a narrow `window.videoWorkbench` API.
- Keep cross-process request/response contracts in `packages/shared` and validate IPC payloads with Zod on both sides of the bridge.
- Organize renderer code by duck-mode feature folders. Feature UI, hooks, commands, tests, and local styles should live together.
- Route manual timeline gestures and AI edits through structured commands such as `insert_clip`, `trim_clip`, `split_clip`, and `move_clip`.
- Bundle FFmpeg/ffprobe with the app. Environment paths are development overrides only; production must not depend on system-level media binaries.
- Keep renderer styling in Tailwind/component-local classes. Do not reintroduce broad feature CSS files unless a local module has a clear reason.
- Every new component/hook needs a colocated test. Playwright specs stay split by workflow instead of growing one monolithic editor spec.
- Final installer packaging uses `electron-builder`, deterministic artifact names, `release/` output, `asarUnpack` for media binaries, and `--publish never` unless a release process explicitly opts in.
