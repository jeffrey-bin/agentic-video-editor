# Limitations

## Media

- Browser decoder support determines whether Mediabunny can decode frames for preview.
- If Mediabunny cannot parse a file, the app runs ffprobe diagnostics but does not automatically transcode unless the user invokes proxy generation through IPC.
- The UI stores imported `File` handles only for the active session. Reopening a saved project keeps asset metadata but needs re-importing the source file for preview frames.

## Timeline

- The editor UI supports multiple video tracks, one caption track, clip deletion, track deletion, zoom, split, and trim.
- Drag and trim interactions are intentionally simple.
- Undo/redo is not implemented yet.
- Transitions and speed operations are modeled but not fully represented in preview/export.
- OpenCut is used as the reference for timeline/editor UI interactions, but this MVP intentionally implements only the subset needed for the current vertical slice.
- The six-phase roadmap is now authoritative. Some later-phase code exists early; it still needs phase-by-phase audit and reports.

## Preview

- Canvas 2D is used for compositing.
- Visible video tracks are drawn in track order; without transforms, upper full-frame clips cover lower full-frame clips.
- No audio playback, waveform, color pipeline, or GPU texture pipeline is implemented.

## AI

- The provider is a deterministic mock provider.
- It does not inspect visual content or choose genuinely interesting moments.
- All operations are validated and require user approval before mutation.

## Export

- FFmpeg export supports the first video clip plus caption burn-in.
- Additional clips are logged as an MVP limitation.
- Multi-track overlays, transitions, speed changes, and audio mixing are not exported.
- Caption burn-in uses generated SRT and FFmpeg's `subtitles` filter.
