# Phase 5 - Production Media Workflow

## Goal

```text
ffprobe diagnostics
  -> FFmpeg proxy generation
  -> preview render cache
  -> export jobs
  -> logs / retry / debug bundle
```

## Scope

Implement:

- media diagnostic service;
- proxy decision rules;
- FFmpeg proxy generation;
- preview render cache model;
- export job model and status UI;
- FFmpeg command generation from timeline;
- export logs and failure reporting;
- debug bundle export.

Do not implement:

- WebGPU/WASM rewrite;
- full encoding matrix;
- server/cloud export.

## Acceptance

- App can diagnose imported file.
- App can mark asset as needing proxy.
- App can generate proxy file for selected asset.
- Preview source can switch original/proxy.
- App can create export job and show progress/logs.
- Failed export surfaces reason and log path.
- Debug bundle includes timeline JSON, assets, provider versions, export logs, and recent errors.
- `PHASE_05_REPORT.md` exists.
