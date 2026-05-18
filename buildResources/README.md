# Build Resources

This directory is the electron-builder `buildResources` root.

Installer assets belong here:

- `icon.icns` for macOS.
- `icon.ico` for Windows.
- `icon.png` for Linux.
- signing or notarization helper files only when they are safe to commit.

Do not commit certificates, provisioning secrets, tokens, or private keys.
