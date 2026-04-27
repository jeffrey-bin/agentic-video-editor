# Architecture Foundation Spec

## Scope

This spec fixes the desktop foundation before new editor features land.

## Requirements

1. FFmpeg must not depend on the user's machine PATH by default.
   - Main process media processing uses a bundled FFmpeg/ffprobe provider.
   - `FFMPEG_PATH` and `FFPROBE_PATH` remain development overrides only.
   - The provider boundary must allow a future sidecar implementation.

2. IPC must be schema-first.
   - Every `window.videoWorkbench` method maps to a named channel contract.
   - Each channel has Zod request and response schemas in `packages/shared`.
   - Main handlers validate incoming requests and outgoing responses.
   - Preload validates request inputs before invoke and validates responses after invoke.

3. Shared package must be flat.
   - Use `packages/shared/project`, `packages/shared/ipc`, `packages/shared/export`, and `packages/shared/observability`.
   - Do not use `packages/shared/src`.

4. Renderer security must keep the narrowest practical Electron boundary.
   - `contextIsolation: true`.
   - `nodeIntegration: false`.
   - `sandbox: true`, unless a failing test documents why it cannot work.
   - Dev `loadURL` must only accept localhost development URLs.

5. Tests must match ownership.
   - Every component has a colocated test file.
   - Every hook has a colocated test file.
   - New foundation behavior is covered by architecture or unit tests.
   - Playwright specs are split by workflow instead of one broad file.

## Acceptance Checks

- `pnpm typecheck`
- `pnpm test`
- `pnpm build`
- Architecture tests reject:
  - system FFmpeg fallback as default;
  - IPC methods without shared Zod contracts;
  - `packages/shared/src`;
  - `sandbox: false`;
  - missing component/hook tests;
  - a single oversized Playwright spec.
