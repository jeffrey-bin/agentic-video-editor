# Fixtures

The default automated tests avoid committing binary media. To create a local fixture for manual import/export demos:

```bash
ffmpeg -y \
  -f lavfi -i testsrc=size=1280x720:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 \
  -t 6 \
  -c:v libx264 -pix_fmt yuv420p \
  -c:a aac \
  tests/fixtures/demo-source.mp4
```

Then import `tests/fixtures/demo-source.mp4` from the app.
