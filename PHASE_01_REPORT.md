# Phase 1 Report - Canvas 2D Compositor

## Summary

Phase 1 is functionally complete.

The preview path is timeline-driven:

```text
playhead time
  -> resolveVisibleClips
  -> buildFrameDescriptor
  -> Canvas2DCompositor
  -> preview canvas
```

## Implemented

- Serializable project/timeline/asset/clip schema.
- DOM-first timeline with tracks, clips, playhead, ruler, zoom, seek/scrub.
- Preview canvas with play, pause, seek, stale render protection.
- `resolveVisibleClips(timeline, currentTime)`.
- `buildFrameDescriptor(timeline, currentTime)`.
- `Canvas2DCompositor` with image/frame drawing, caption drawing, transform, rotation, opacity.
- Pure tests for resolver, descriptor building, compositor behavior, time mapping.

## Key Files

- `src/features/project/types.ts`
- `src/features/project/schema.ts`
- `src/features/timeline/resolver.ts`
- `src/features/timeline/viewport.ts`
- `src/features/preview/compositor.ts`
- `src/features/preview/render-loop.ts`
- `src/features/preview/PreviewPanel.tsx`
- `src/features/timeline/TimelinePanel.tsx`

## Known Gaps

- Phase 1 originally wanted placeholders only; current app already renders real Mediabunny frames when assets are imported.
- Some Phase 2/3/5 code already exists and needs audit under later phase reports.
- Canvas 2D is still the production preview renderer until Phase 4.

## Next Step

Audit existing media pipeline against Phase 2 acceptance criteria.
