---
status: accepted
date: 2026-05-18
---

# Render Description as Preview/Export Contract

## Context

Agentic Video Workbench edits a Timeline through an Edit Flow: Edit Intent, Edit Plan, Preview Diff, User Approval, Timeline mutation, and export.

The workbench needs Preview Render and Export Render to stay consistent. A user should not approve one result in preview and receive a materially different result from export.

## Decision

Use Render Description as the shared contract between Timeline, Preview Render, and Export Render.

Timeline remains the source of truth for editing state. Render Description is derived from Timeline and describes what should be visible or audible for a Timeline range. Preview Render and Export Render should interpret the same Render Description as far as supported.

## Considered Options

- Let Preview Render and Export Render each interpret Timeline directly.
- Bind Preview Render to an HTMLVideoElement-oriented model.
- Build Export Render directly from UI state or panel-specific state.
- Use Render Description as a shared contract between Timeline, Preview Render, and Export Render.

## Consequences

- Preview and export behavior can be tested against one shared contract.
- Future Canvas 2D, WebGL, WebGPU, and FFmpeg adapters can sit behind the Render Description seam.
- The abstraction adds upfront design cost, but keeps product behavior local when preview/export support expands.
- Render Description should remain serializable and implementation-neutral. Implementation names such as FrameDescriptor can exist in code, but domain language should use Render Description.
