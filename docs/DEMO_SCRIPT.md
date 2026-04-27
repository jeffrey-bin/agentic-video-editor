# Demo Script

1. Start the app with `pnpm dev`.
2. Click the Media import button.
3. Choose a local MP4/MOV/WebM file.
4. Point out the parsed duration, resolution, codec, fps, thumbnail, and filmstrip.
5. Scrub the timeline. Explain that the playhead resolves timeline clips into source timestamps and draws frames to the preview canvas.
6. Drag or trim the clip in the timeline.
7. Select the clip, then click Split at an interior playhead time.
8. In the Agent panel, use: `Add a title caption for the first 3 seconds`.
9. Show the structured operation list and before/after diff.
10. Approve the plan.
11. Scrub the first three seconds and show the caption composited on canvas.
12. Open Export and click Dry run to inspect the command.
13. Click Start export if FFmpeg is installed and an output path is valid.
14. Open Logs and export the debug bundle.
