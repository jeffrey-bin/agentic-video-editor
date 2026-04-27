# Phase 2 - Media Pipeline, Frame Cache, Filmstrip, Waveform

## Goal

```text
local asset import
  -> Mediabunny metadata
  -> frame cache
  -> filmstrip thumbnails
  -> waveform data/interface
```

## Scope

Implement:

- asset import model;
- Mediabunny metadata extraction;
- media service interface;
- `FrameProvider` / `FrameCache`;
- filmstrip generation;
- waveform extraction or deterministic mock waveform behind a real interface;
- preview canvas drawing real media frames when available.

Do not implement:

- FFmpeg proxy;
- multi-clip editing complexity beyond placing/displaying imported assets;
- PixiJS/WebGL;
- AI edit generation.

## Acceptance

- User can import at least one local video.
- Imported metadata appears in UI.
- Timeline clip shows filmstrip thumbnails.
- Preview canvas renders a real frame at current time.
- Waveform lane renders real or deterministic mock waveform.
- Cache has explicit dispose path.
- `PHASE_02_REPORT.md` exists.
