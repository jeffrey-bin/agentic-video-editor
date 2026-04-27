# Media Pipeline

## Import

The renderer receives a browser `File` from a file input. Electron preload exposes `webUtils.getPathForFile(file)` so the renderer can record the original path without using Node filesystem APIs.

Preferred path:

```text
File
  -> Mediabunny Input + BlobSource
  -> computeDuration
  -> getVideoTracks / getAudioTracks
  -> primary track metadata plus all track summaries
  -> canDecode
  -> Asset record
  -> CanvasSink thumbnail
  -> CanvasSink filmstrip
```

If Mediabunny fails, the renderer calls the typed IPC `probeWithFfprobe(path)` for diagnostics. The app does not silently hide import failures.

## Thumbnail And Filmstrip

`CanvasSink` extracts decoded canvases. The app owns cache decisions:

- thumbnail timestamp: `min(1s, duration / 2)`;
- filmstrip timestamps: evenly spaced over source duration;
- timeline clip cells repeat the nearest cached source thumbnail so long clips stay visually covered at every zoom level;
- frame cache key: `assetId:sourceTimeRounded:widthxheight`.

## Preview

The preview is timeline-driven:

```text
playhead time
  -> resolveVisibleClips(timeline, time)
  -> sourceTime = clip.sourceStart + (time - clip.start) * speed
  -> buildFrameDescriptor(timeline, time)
  -> MediabunnyFrameService.getFrame(assetId, sourceTime)
  -> Canvas2DCompositor.render(frameDescriptor-backed render input)
```

The main preview does not use a single `HTMLVideoElement`.
Playback is bounded to a conservative preview FPS, and stale render requests are prevented from drawing after newer timeline or playhead updates arrive.

## FFmpeg Boundary

ffprobe diagnoses complex media. FFmpeg generates proxies and exports final media. They are production media processing tools, not WebCodecs replacements.
