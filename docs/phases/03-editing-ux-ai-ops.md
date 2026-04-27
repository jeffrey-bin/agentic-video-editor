# Phase 3 - Editing UX, Multi-track Timeline, AI Edit Operations

## Goal

```text
asset in timeline
  -> move / trim / split / snap
  -> undo / redo
  -> structured AI edit operations
  -> preview diff and confirmation
```

## Scope

Implement:

- multi-track timeline state;
- clip drag/move;
- trim left/right;
- split at playhead;
- snapping to playhead, clip edges, markers;
- undo/redo operation history;
- structured edit operation schema;
- AI preview diff and confirmation flow;
- mock AI operation generator.

Do not implement:

- real LLM integration unless already trivial;
- PixiJS/WebGL compositor;
- FFmpeg export.

## Acceptance

- User can import asset and place it into a track.
- User can drag, trim, and split a clip.
- User can undo/redo edits.
- User can enter a mock AI command and see proposed operations.
- AI operations apply only after confirmation.
- Canvas 2D preview reflects timeline edits.
- `PHASE_03_REPORT.md` exists.
