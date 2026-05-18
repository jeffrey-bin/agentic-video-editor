# Agentic Video Workbench

## Language

- **Edit Intent** — a user's natural-language request for how the video should be changed.
- **Edit Operation** — one atomic timeline mutation proposed or applied by the workbench.
- **Edit Plan** — an ordered proposal of **Edit Operations** generated from an **Edit Intent**.
- **Preview Diff** — the user-visible comparison between the current **Timeline** and the result of an **Edit Plan**.
- **User Approval** — a user's acceptance of a **Preview Diff**, authorizing the corresponding **Edit Plan**.
- **Approved Edit Plan** — an **Edit Plan** accepted by the user for application to the **Timeline**.
- **Edit Flow** — the path from **Edit Intent** to **Edit Plan**, **Preview Diff**, user approval, and final export.
- **Timeline** — the editable arrangement of media, captions, overlays, and timing.
- **Render Description** — a serializable description of what should be visible or audible for a Timeline range.
- **Preview Render** — an interactive rendering of a **Render Description**.
- **Export Render** — a file-producing rendering of a **Render Description**.
- **Scene Analysis** — local analysis of source media into scenes, motion, audio energy, and technical metadata.
- **Scene Enrichment** — optional AI enrichment of scenes with visual descriptions, transcript, sentiment, and tags.
- **Edit Planning** — turning an **Edit Intent** and available scene understanding into an **Edit Plan**.
- **Agent Trace** — the user-visible record of how the workbench produced an **Edit Plan**.
- **Plan Execution** — applying an **Approved Edit Plan** to the **Timeline**.

## Relationships

- An **Edit Intent** may produce one **Edit Plan**.
- An **Edit Plan** contains one or more **Edit Operations**.
- A **Preview Diff** compares a **Timeline** before and after an **Edit Plan**.
- A **Preview Diff** belongs to exactly one **Edit Plan**.
- A **User Approval** authorizes exactly one **Edit Plan**.
- An **Approved Edit Plan** mutates exactly one **Timeline**.
- No **Edit Plan** mutates a **Timeline** without **User Approval**.
- An **Edit Flow** starts with an **Edit Intent** and may end with either an updated **Timeline** or an exported video.
- A **Timeline** is the source of truth for editing state.
- A **Render Description** is derived from a **Timeline**.
- A **Preview Render** and an **Export Render** should interpret the same **Render Description** as far as supported.
- **Scene Analysis** may inform **Edit Planning**.
- **Scene Enrichment** may augment the result of **Scene Analysis**.
- **Edit Planning** produces one **Edit Plan**.
- **Agent Trace** records the meaningful steps behind **Edit Planning**.
- **Plan Execution** requires **User Approval**.

## Example Dialogue

> User: "Add a title at the beginning and remove the slow intro."
>
> Workbench: "I turned that Edit Intent into an Edit Plan with two Edit Operations: add a caption and trim the opening clip. Review the Preview Diff before approval."

## Flagged Ambiguities

- "Edit Blueprint" was used in earlier planning material to mean **Edit Plan**. Resolved: use **Edit Plan**.
- "Cut" can mean trimming a clip, splitting a clip, or deleting a range. Resolved: express the exact **Edit Operation**.
- "FrameDescriptor" is an implementation name for preview code. Resolved: use **Render Description** in domain language.
