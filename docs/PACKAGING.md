# Packaging

Agentic Video Workbench uses `electron-builder` for local directory packages and final installer artifacts.

## Commands

```bash
pnpm pack:dir
pnpm dist
pnpm dist:mac
pnpm dist:win
pnpm dist:linux
```

- `pnpm pack:dir` builds the app and creates an unpacked app directory for smoke testing.
- `pnpm dist` builds platform installer artifacts with `--publish never`.
- Platform-specific `dist:*` scripts are explicit so release automation can choose the target.

## Artifact Layout

Artifacts are written to `release/` and ignored by git.

The default artifact name is:

```text
${productName}-${version}-${os}-${arch}.${ext}
```

Platform-specific installers use:

- macOS: `${productName}-${version}-mac-${arch}.${ext}`
- Windows: `${productName}-${version}-win-${arch}.${ext}`
- Linux: `${productName}-${version}-linux-${arch}.${ext}`

## FFmpeg Runtime

FFmpeg and ffprobe are bundled through:

- `ffmpeg-static-electron`
- `ffprobe-static-electron`

Both packages are listed in `asarUnpack` so executable binaries are available outside `app.asar` at runtime.

`FFMPEG_PATH` and `FFPROBE_PATH` are development overrides only. The shipped app must not depend on a user's system-level FFmpeg installation.

## Installer Behavior

- macOS builds DMG and ZIP artifacts.
- Windows builds NSIS with selectable install directory, desktop shortcut, and Start Menu shortcut.
- Linux builds AppImage and deb artifacts.

## Release Constraints

Public distribution still requires real brand icons plus platform signing:

- macOS Developer ID signing and notarization.
- Windows code signing certificate.
- Linux package metadata review for the chosen distribution path.

Certificates, private keys, provisioning profiles, tokens, and notarization credentials must stay out of source control.
