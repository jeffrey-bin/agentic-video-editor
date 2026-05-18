# Session: Video Editor Architecture

## Learner Profile
- Level: intermediate
- Language: zh
- Started: 2026-04-28

## Concept Map
| # | Concept | Prerequisites | Status | Score | Last Reviewed | Review Interval |
|---|---------|---------------|--------|-------|---------------|-----------------|
| 1 | Editor layer boundaries | - | in-progress | 75% | - | - |
| 2 | Timeline time vs source time | 1 | in-progress | 80% | - | - |
| 3 | Visible clip resolver | 2 | in-progress | 85% | - | - |
| 4 | FrameDescriptor | 3 | in-progress | 85% | - | - |
| 5 | Canvas2D compositor | 4 | in-progress | 85% | - | - |
| 6 | Media frame provider | 4 | in-progress | 82% | - | - |
| 7 | Full project architecture | 1 | in-progress | 65% | - | - |

## Misconceptions
| # | Concept | Misconception | Root Cause | Status | Counter-Example Used |
|---|---------|---------------|------------|--------|----------------------|
| 1 | Timeline time vs source time | Treats `sourceStart` as the frame time regardless of playhead offset | Missing the offset formula: playhead time minus clip timeline start | resolved | Explained that clip has a timeline offset, so currentTime must be converted into clip-local time first. |
| 2 | Visible clip resolver | Under-counts clip-local offset when clip starts at 0 | Formula is understood in simple shifted example but not yet generalized across start=0 and start>0 cases | resolved | Learner recalculated local offset as 4, then sourceTime as sourceStart + localOffset = 6. |
| 3 | Canvas2D compositor | Expects FrameProvider to produce separate images for different opacity values | Blurs source pixel decoding with layer-level compositing state | resolved | Learner recognized opacity changes do not change source pixels and should not trigger re-decode. |
| 4 | FrameDescriptor | Treats FrameDescriptor as describing renderer-specific drawing mechanics | Needs separation between content/layer snapshot and backend-specific draw implementation | resolved | Learner corrected model: descriptor describes what to draw; compositor decides how to draw. |
| 5 | Asset vs Clip | Treats clip as only video rather than a timeline instance of media/caption/overlay | Needs clearer split between source asset identity and timeline placement identity | in-progress | Learner identified clipId-based frame lookup makes caching harder; needs precise reason that clipId fragments source-frame cache by timeline instance. |

## Session Log
- 2026-04-28: Diagnosed level: intermediate.
- 2026-04-28: Strong initial model for Timeline UI vs Preview Compositor separation.
- 2026-04-28: Identified active gap in timeline time to source time mapping.
- 2026-04-28: Learner correctly computed clip-local offset as 7s, but still mapped offset directly to source absolute time.
- 2026-04-28: Learner correctly computed sourceTime = 12s after separating timeline start, source start, and clip-local offset.
- 2026-04-28: Learner explained why currentTime must first become clip-local time: clip is displaced on timeline.
- 2026-04-28: Learner correctly identified active clips A and B at currentTime=4 using clip intervals.
- 2026-04-28: Learner computed clipB sourceTime correctly as 11s, but clipA incorrectly as 3s instead of applying sourceStart + currentTime offset.
- 2026-04-28: Learner answered clip-local offset as 6 for currentTime=4,start=0, indicating sourceStart is still being mixed into the local offset step.
- 2026-04-28: Learner corrected clip-local offset to 4 for currentTime=4,start=0.
- 2026-04-28: Learner correctly computed clipA sourceTime as 6s. Visible clip resolver concept considered stable enough to continue.
- 2026-04-28: Learner explained FrameDescriptor as a decoupling layer that captures full frame information and can be reused by future WebGL/Pixi compositors.
- 2026-04-28: Learner correctly split FrameDescriptor into frame-backed layers and direct-draw layers such as captions/other overlays.
- 2026-04-28: Learner partially explained opacity as draw/composition information; still needs sharper boundary between source pixels and layer compositing.
- 2026-04-28: Learner answered that different opacity values should produce two decoded images. Need reinforce source pixels vs layer compositing boundary.
- 2026-04-28: Learner recognized opacity changes do not alter source pixels; FrameProvider can return same decoded frame while compositor applies different opacity.
- 2026-04-28: Learner correctly chose FrameProvider reuse + Compositor redraw for transform/opacity edits.
- 2026-04-28: Generated full project architecture and Phase 1 guided reading artifact with diagrams, phase overlays, flow, and code line references.
- 2026-04-28: Learner unsure which modules stay stable when replacing Canvas2DCompositor with WebGL/PixiCompositor. Need connect renderer swap to FrameDescriptor contract.
- 2026-04-28: Learner described FrameDescriptor as 'how to draw', revealing confusion between frame content description and renderer-specific implementation.
- 2026-04-28: Learner correctly identified Timeline Clock, Resolver, FrameDescriptor, and FrameProvider as stable when swapping Canvas2D for WebGL/Pixi compositor.
- 2026-04-28: Learner produced correct high-level preview chain but omitted sourceTime calculation and FrameProvider lookup details.
- 2026-04-28: Learner partially explained asset as source material, but described clips as only video. Need reinforce clip as timeline instance and asset as source media identity.
- 2026-04-28: Learner correctly identified clipId/currentTime frame lookup as harder to cache; reason refined to clipId representing timeline instance rather than source frame identity.
