# 完整项目架构导读：Phase 1 核心技术和实现

目标：从完整音视频编辑器架构出发，理解 Phase 1 点亮的最小闭环：

```text
Timeline Clock
  -> visible clip resolver
  -> FrameDescriptor
  -> FrameProvider
  -> Canvas2DCompositor
  -> preview canvas
```

这条链路证明项目不是 UI mock，而是 timeline-driven render pipeline。

## 1. 完整项目架构图

这张图描述最终完整项目，不只描述 Phase 1。

```mermaid
graph TD
  Electron["Electron Desktop Shell"] --> Main["Main Process"]
  Electron --> Preload["Preload Bridge"]
  Electron --> Renderer["Renderer: React Editor"]

  Main --> MainWindow["BrowserWindow / App Lifecycle"]
  Main --> IPCHandlers["Typed IPC Handlers"]
  Main --> FFmpegMain["FFmpeg / ffprobe Jobs"]
  Main --> MainLogs["Logs / Debug Bundle"]

  Preload --> IPCClient["Renderer-safe IPC Client"]
  IPCClient --> SharedIPC["Shared IPC Contracts"]

  Renderer --> AppShell["AppShell"]
  AppShell --> ProjectLayer["Project Layer"]
  AppShell --> MediaLibrary["Media Library"]
  AppShell --> TimelineUI["Timeline UI"]
  AppShell --> PreviewPipeline["Preview Pipeline"]
  AppShell --> AgentPanel["AI Editing Pipeline"]
  AppShell --> ExportPanel["Export Pipeline"]
  AppShell --> LogsPanel["Diagnostics / Logs"]

  ProjectLayer --> ProjectTypes["Project / Asset / Timeline / Clip Types"]
  ProjectLayer --> ProjectSchema["Zod Schemas"]
  ProjectLayer --> ProjectSession["Project Session / Store / Migrations"]

  MediaLibrary --> MediaImport["Media Import"]
  MediaImport --> Mediabunny["Mediabunny Metadata + Frames"]
  MediaLibrary --> Filmstrip["Thumbnail / Filmstrip"]
  MediaLibrary --> FrameCache["Frame Cache / Proxy Cache"]

  TimelineUI --> DOMTracks["DOM Tracks / Clips"]
  TimelineUI --> TimelineViewport["Ruler / Zoom / Scroll"]
  TimelineUI --> TimelineGestures["Drag / Trim / Split / Select"]
  TimelineUI --> TimelineOps["Timeline Edit Operations"]

  PreviewPipeline --> Clock["Timeline Clock"]
  PreviewPipeline --> Resolver["Visible Clip Resolver"]
  PreviewPipeline --> Descriptor["FrameDescriptor Builder"]
  Descriptor --> FrameProvider["FrameProvider"]
  FrameProvider --> Mediabunny
  Descriptor --> Compositor2D["Canvas2DCompositor"]
  PreviewPipeline --> FutureCompositor["Pixi/WebGL/WebGPU Compositors"]
  Compositor2D --> PreviewCanvas["Preview Canvas"]
  FutureCompositor --> PreviewCanvas

  AgentPanel --> Planner["Planner Provider / Mock Provider"]
  Planner --> EditOps["Structured Edit Operations"]
  EditOps --> PreviewDiff["Preview Diff"]
  PreviewDiff --> Confirm["User Confirm"]
  Confirm --> TimelineOps

  ExportPanel --> ExportJob["Export Job"]
  ExportJob --> Filtergraph["FFmpeg Filtergraph"]
  ExportJob --> FFmpegMain

  LogsPanel --> MainLogs
```

## 2. 六阶段如何点亮这张架构图

| Phase | 点亮模块 | 判断标准 |
|---|---|---|
| P1 Canvas 2D preview | Project Layer, Timeline UI basic, Timeline Clock, Resolver, FrameDescriptor, FrameProvider, Canvas2DCompositor, Preview Canvas | timeline data 能驱动 canvas preview |
| P2 Media pipeline/cache | Media Import, Mediabunny metadata, thumbnails, filmstrip, frame cache, proxy foundation | 本机媒体导入后可稳定取 metadata/frame |
| P3 Editing UX + AI ops | drag/trim/split/select, structured edit operations, preview diff, confirm apply | 用户和 AI 都通过受控 operations 改 timeline |
| P4 WebGL/Pixi compositor | FutureCompositor | descriptor 不变，renderer 后端可替换 |
| P5 Production media workflow | FFmpeg export, filtergraph, logs, diagnostics, debug bundle | 可导出、可诊断、失败可解释 |
| P6 WebGPU spike | WebGPU compositor experiment | 验证下一代 compositor 路线，不破坏 P1-P5 |

Phase 1 的关键不是“实现完整剪辑器”，而是先证明中轴线正确：

```text
Project.timeline 是事实源
currentTime 是当前查询点
resolver 找出当前 frame 该出现的 clips
descriptor 把 frame 需求标准化
provider 取源像素
compositor 合成最终画面
```

## 3. Phase 1 时序图

```mermaid
sequenceDiagram
  participant User
  participant TimelinePanel
  participant TimelineState as useTimelineController
  participant PreviewPanel
  participant RenderLoop as renderTimelinePreview
  participant Descriptor as buildFrameDescriptor
  participant Resolver as resolveVisibleClips
  participant Provider as FrameProvider
  participant Compositor as Canvas2DCompositor
  participant Canvas

  User->>TimelinePanel: seek / drag playhead
  TimelinePanel->>TimelineState: setPlayheadTime(currentTime)
  TimelineState->>PreviewPanel: playheadTime prop changes
  PreviewPanel->>RenderLoop: render(canvas, timeline, currentTime)
  RenderLoop->>Descriptor: buildFrameDescriptor(timeline, currentTime)
  Descriptor->>Resolver: resolveVisibleClips(timeline, currentTime)
  Resolver-->>Descriptor: visible clips + sourceTime
  RenderLoop->>Provider: getFrame(assetId, sourceTime)
  Provider-->>RenderLoop: CanvasImageSource
  RenderLoop->>Compositor: render(frames, captions)
  Compositor->>Canvas: drawImage / drawText
```

播放时多一个 RAF clock：

```text
PreviewPanel play button
  -> requestAnimationFrame tick
  -> setPlayheadTime(nextTime)
  -> repeat same render pipeline
```

## 4. 代码导读：完整链路

### 4.1 Electron shell 和 typed IPC

Electron 主进程创建窗口：

- [electron/main/main.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/main/main.ts:13>)：创建 BrowserWindow。
- [electron/main/main.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/main/main.ts:22>)：挂 preload。
- [electron/main/main.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/main/main.ts:30>)：加载 dev URL 或构建产物。

IPC 在 main/preload/shared 三层保持类型边界：

- [electron/main/ipc-handlers.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/main/ipc-handlers.ts:24>)：注册 IPC handlers。
- [electron/main/ipc-handlers.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/main/ipc-handlers.ts:37>)：选择媒体文件。
- [electron/main/ipc-handlers.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/main/ipc-handlers.ts:73>)：启动导出。
- [electron/preload/index.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/preload/index.ts:1>)：通过 contextBridge 暴露安全 API。
- [electron/preload/ipc-client.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/preload/ipc-client.ts:30>)：renderer 侧 IPC client。
- [packages/shared/ipc/contracts.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/ipc/contracts.ts:20>)：IPC contract 的类型定义。

Phase 1 主要跑在 renderer，但完整项目需要 Electron shell 承担文件选择、FFmpeg/export、日志和 debug bundle。

### 4.2 Project Layer：编辑器的事实源

核心数据模型在 shared package：

- [packages/shared/project/types.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/project/types.ts:5>)：Project。
- [packages/shared/project/types.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/project/types.ts:15>)：Asset。
- [packages/shared/project/types.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/project/types.ts:31>)：Timeline。
- [packages/shared/project/types.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/project/types.ts:37>)：Track。
- [packages/shared/project/types.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/project/types.ts:46>)：Clip。
- [packages/shared/project/types.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/project/types.ts:68>)：EditOperation。

Zod schema 在：

- [packages/shared/project/schema.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/project/schema.ts:3>)：clipSchema。
- [packages/shared/project/schema.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/project/schema.ts:36>)：timelineSchema。
- [packages/shared/project/schema.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/project/schema.ts:58>)：projectSchema。
- [packages/shared/project/schema.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/project/schema.ts:68>)：editOperationSchema。

Renderer feature 侧只 re-export shared model：

- [electron/renderer/src/features/project/types.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/project/types.ts:1>)。
- [electron/renderer/src/features/project/schema.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/project/schema.ts:1>)。

学习重点：

```text
Project.assets = 有哪些素材
Project.timeline = 素材如何被安排到时间线
Timeline.tracks = 多轨容器
Track.clips = 真正参与剪辑的片段
Clip.start = 时间线坐标
Clip.sourceStart = 原素材坐标
```

### 4.3 AppShell：把项目状态、媒体、时间线、预览接起来

Renderer 入口：

- [electron/renderer/src/app/main.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/app/main.tsx:1>)：React mount 入口。

AppShell：

- [electron/renderer/src/features/app-shell/App.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/App.tsx:15>)：App 组件入口。
- [electron/renderer/src/features/app-shell/App.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/App.tsx:16>)：useProjectSession。
- [electron/renderer/src/features/app-shell/App.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/App.tsx:17>)：useMediaImport。
- [electron/renderer/src/features/app-shell/App.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/App.tsx:18>)：useTimelineController。
- [electron/renderer/src/features/app-shell/App.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/App.tsx:57>)：PreviewPanel。
- [electron/renderer/src/features/app-shell/App.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/App.tsx:63>)：TimelinePanel。
- [electron/renderer/src/features/app-shell/App.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/App.tsx:93>)：AgentPanel。

AppShell 的职责是组合，不应该把媒体解码、resolver、compositor 逻辑塞进 React 组件。

### 4.4 Project session：项目生命周期

- [electron/renderer/src/features/project/session.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/project/session.ts:10>)：createInitialProject。
- [electron/renderer/src/features/app-shell/hooks/useProjectSession.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useProjectSession.ts:19>)：useProjectSession。
- [electron/renderer/src/features/app-shell/hooks/useProjectSession.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useProjectSession.ts:21>)：project state。
- [electron/renderer/src/features/app-shell/hooks/useProjectSession.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useProjectSession.ts:23>)：commitProject。
- [electron/renderer/src/features/app-shell/hooks/useProjectSession.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useProjectSession.ts:32>)：saveProjectSnapshot。
- [electron/renderer/src/features/app-shell/hooks/useProjectSession.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useProjectSession.ts:37>)：clearSavedProject。

Phase 1 可以暂时轻量保存/清理 project，但架构上已经为后续 project store/migration 留了位置。

### 4.5 Media import + FrameProvider

媒体导入 hook：

- [electron/renderer/src/features/app-shell/hooks/useMediaImport.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useMediaImport.ts:15>)：useMediaImport。
- [electron/renderer/src/features/app-shell/hooks/useMediaImport.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useMediaImport.ts:18>)：frameService。
- [electron/renderer/src/features/app-shell/hooks/useMediaImport.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useMediaImport.ts:67>)：把导入文件注册给 frame service。

Mediabunny frame service：

- [electron/renderer/src/features/media/mediabunny-adapter.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/media/mediabunny-adapter.ts:344>)：MediabunnyFrameService。
- [electron/renderer/src/features/media/mediabunny-adapter.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/media/mediabunny-adapter.ts:349>)：registerFile。
- [electron/renderer/src/features/media/mediabunny-adapter.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/media/mediabunny-adapter.ts:365>)：getFrame。
- [electron/renderer/src/features/media/mediabunny-adapter.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/media/mediabunny-adapter.ts:384>)：loadFrame。
- [electron/renderer/src/features/media/mediabunny-adapter.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/media/mediabunny-adapter.ts:429>)：loadSequentialFrame。

Phase 1 的抽象重点：

```text
FrameProvider(assetId, sourceTime) -> source pixels
```

它不关心 x/y/opacity/rotate。那些属于 compositor。

### 4.6 Timeline UI：DOM 编辑表面

TimelinePanel：

- [electron/renderer/src/features/timeline/TimelinePanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/TimelinePanel.tsx:40>)：TimelinePanel。
- [electron/renderer/src/features/timeline/TimelinePanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/TimelinePanel.tsx:53>)：contentDuration。
- [electron/renderer/src/features/timeline/TimelinePanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/TimelinePanel.tsx:57>)：pixelsPerSecond。
- [electron/renderer/src/features/timeline/TimelinePanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/TimelinePanel.tsx:67>)：rulerTicks。
- [electron/renderer/src/features/timeline/TimelinePanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/TimelinePanel.tsx:83>)：scrubToClientX。
- [electron/renderer/src/features/timeline/TimelinePanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/TimelinePanel.tsx:91>)：handleScrub。
- [electron/renderer/src/features/timeline/TimelinePanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/TimelinePanel.tsx:108>)：startGesture。
- [electron/renderer/src/features/timeline/TimelinePanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/TimelinePanel.tsx:277>)：timeline-playhead。

Viewport logic：

- [electron/renderer/src/features/timeline/viewport.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/viewport.ts:1>)：BASE_TIMELINE_PIXELS_PER_SECOND。
- [electron/renderer/src/features/timeline/viewport.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/viewport.ts:24>)：getTimelineZoomMin。
- [electron/renderer/src/features/timeline/viewport.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/viewport.ts:91>)：buildRulerTicks。

Timeline state：

- [electron/renderer/src/features/app-shell/hooks/useTimelineController.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useTimelineController.ts:11>)：useTimelineController。
- [electron/renderer/src/features/app-shell/hooks/useTimelineController.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useTimelineController.ts:13>)：playheadTime。
- [electron/renderer/src/features/app-shell/hooks/useTimelineController.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useTimelineController.ts:14>)：zoom。
- [electron/renderer/src/features/app-shell/hooks/useTimelineController.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useTimelineController.ts:16>)：changeTimeline。
- [electron/renderer/src/features/app-shell/hooks/useTimelineController.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/app-shell/hooks/useTimelineController.ts:28>)：addAssetToTimeline。

Timeline UI 的职责是把用户动作变成 timeline state 变更。它不直接解码视频，也不直接合成预览画面。

### 4.7 Timeline operations：受控编辑

- [electron/renderer/src/features/timeline/operations.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/operations.ts:85>)：applyEditOperation。
- [electron/renderer/src/features/timeline/operations.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/operations.ts:89>)：insert_clip。
- [electron/renderer/src/features/timeline/operations.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/operations.ts:100>)：add_caption。
- [electron/renderer/src/features/timeline/operations.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/operations.ts:138>)：split_clip。
- [electron/renderer/src/features/timeline/operations.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/operations.ts:162>)：move_clip。
- [electron/renderer/src/features/timeline/operations.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/operations.ts:172>)：delete_clip。

这是后续 AI editing 的基础：AI 不能随便改 state，只能输出 structured edit operations。

### 4.8 PreviewPanel：播放/暂停/seek 的入口

- [electron/renderer/src/features/preview/PreviewPanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/PreviewPanel.tsx:15>)：PreviewPanel。
- [electron/renderer/src/features/preview/PreviewPanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/PreviewPanel.tsx:16>)：canvasRef。
- [electron/renderer/src/features/preview/PreviewPanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/PreviewPanel.tsx:25>)：playheadRef.current = playheadTime。
- [electron/renderer/src/features/preview/PreviewPanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/PreviewPanel.tsx:55>)：pump render。
- [electron/renderer/src/features/preview/PreviewPanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/PreviewPanel.tsx:72>)：await renderTimelinePreview。
- [electron/renderer/src/features/preview/PreviewPanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/PreviewPanel.tsx:95>)：非播放状态停止 tick。
- [electron/renderer/src/features/preview/PreviewPanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/PreviewPanel.tsx:104>)：RAF tick。

Clock helpers：

- [electron/renderer/src/features/preview/clock.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/clock.ts:3>)：getPreviewPlaybackFps。
- [electron/renderer/src/features/preview/clock.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/clock.ts:8>)：quantizeTimelineTime。
- [electron/renderer/src/features/preview/clock.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/clock.ts:13>)：TimelineClock。

这里的重点：播放按钮不是启动某个 video element，而是推进 timeline clock。clock 变化后重新渲染当前 frame。

### 4.9 Render loop：把当前时间变成 canvas

- [electron/renderer/src/features/preview/render-loop.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/render-loop.ts:4>)：FrameProvider interface。
- [electron/renderer/src/features/preview/render-loop.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/render-loop.ts:10>)：renderTimelinePreview。
- [electron/renderer/src/features/preview/render-loop.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/render-loop.ts:18>)：buildFrameDescriptor。
- [electron/renderer/src/features/preview/render-loop.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/render-loop.ts:23>)：getFrame。
- [electron/renderer/src/features/preview/render-loop.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/render-loop.ts:29>)：canvas2DCompositor.render。

Render loop 是 Phase 1 最核心的协调层。

### 4.10 Visible Clip Resolver：当前 frame 有哪些内容

- [electron/renderer/src/features/timeline/resolver.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/resolver.ts:23>)：resolveVisibleClips。

它做两件事：

```text
1. 判断 currentTime 是否落在 clip interval 内
2. 把 timeline time 转成 source time
```

公式：

```text
clipLocalTime = currentTime - clip.start
sourceTime = clip.sourceStart + clipLocalTime
```

你前面已经校准过：

```ts
clip.start = 3
clip.sourceStart = 5
currentTime = 10

clipLocalTime = 10 - 3 = 7
sourceTime = 5 + 7 = 12
```

### 4.11 FrameDescriptor：renderer-agnostic frame snapshot

- [electron/renderer/src/features/preview/compositor.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/compositor.ts:4>)：FrameDescriptorFrame。
- [electron/renderer/src/features/preview/compositor.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/compositor.ts:15>)：Canvas2DRenderInput。
- [electron/renderer/src/features/preview/compositor.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/compositor.ts:23>)：buildFrameDescriptor。

FrameDescriptor 的意义：

```text
Resolver 输出：当前可见 clips
FrameDescriptor 输出：当前 frame 的渲染计划
```

它把当前 frame 拆成：

```text
frames:
  需要 FrameProvider 取素材像素的层
  video / image / sticker / overlay with asset

captions:
  不需要解码素材，可直接 drawText 的层
```

为什么需要中间层：

```text
resolver 不需要知道 Canvas2D/WebGL
compositor 不需要读完整 timeline
未来切 Pixi/WebGL/WebGPU 时可以复用 descriptor
```

### 4.12 Canvas2DCompositor：真正画到 canvas

- [electron/renderer/src/features/preview/compositor.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/compositor.ts:38>)：renderCaptions。
- [electron/renderer/src/features/preview/compositor.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/compositor.ts:67>)：renderCanvas2DFrame。
- [electron/renderer/src/features/preview/compositor.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/compositor.ts:93>)：Canvas2DCompositor。
- [electron/renderer/src/features/preview/compositor.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/compositor.ts:101>)：canvas2DCompositor。

职责边界：

```text
FrameProvider:
  assetId + sourceTime -> source pixels

Canvas2DCompositor:
  source pixels + transform + opacity + captions -> preview canvas
```

所以用户拖 transform/opacity 时：

```text
source pixels 没变
FrameProvider 通常复用帧
Compositor 重绘
```

用户 seek/play 时：

```text
currentTime 变
resolver 重新算 visible clips/sourceTime
FrameProvider 可能取新帧
Compositor 重绘
```

## 5. Phase 1 为什么不是 UI mock

UI mock 的典型形态：

```text
页面上有时间线
页面上有预览框
但两者没有真实数据链路
```

Phase 1 当前实现的关键区别：

```text
timeline state 改变
  -> playhead/currentTime 改变
  -> resolver 查询当前可见 clips
  -> descriptor 生成当前 frame 的渲染计划
  -> frame provider 按 sourceTime 取素材帧
  -> compositor 画到 canvas
```

这意味着 preview 是 timeline-driven，不是播放器假象。

## 6. AI / Export / Observability 在完整架构中的位置

这些不是 Phase 1 核心，但完整项目必须保留它们的位置。

AI editing：

- [electron/renderer/src/features/agent-panel/AgentPanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/agent-panel/AgentPanel.tsx:1>)：AI 面板。
- [electron/renderer/src/features/agent-panel/mock-provider.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/agent-panel/mock-provider.ts:1>)：mock provider。
- [electron/renderer/src/features/agent-panel/edit-operation-schema.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/agent-panel/edit-operation-schema.ts:1>)：operation validation。

Export：

- [electron/renderer/src/features/export-panel/ExportPanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/export-panel/ExportPanel.tsx:9>)：export panel。
- [packages/shared/export/ffmpeg-filtergraph.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/export/ffmpeg-filtergraph.ts:3>)：FFmpeg filtergraph builder。

Logs / diagnostics：

- [electron/renderer/src/features/logs-panel/LogsPanel.tsx](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/logs-panel/LogsPanel.tsx:11>)：logs panel。
- [packages/shared/observability/logger.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/observability/logger.ts:1>)：logger。
- [packages/shared/observability/error-store.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/observability/error-store.ts:1>)：error store。
- [packages/shared/observability/debug-bundle.ts](</Users/binjunwen/Desktop/agentic-video -workbench/packages/shared/observability/debug-bundle.ts:1>)：debug bundle。

## 7. 测试如何证明 Phase 1

Preview pipeline tests：

- [electron/renderer/src/features/preview/preview.test.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/preview.test.ts:7>)：preview planning suite。
- [electron/renderer/src/features/preview/preview.test.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/preview.test.ts:8>)：timeline time -> source frame。
- [electron/renderer/src/features/preview/preview.test.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/preview.test.ts:54>)：多个可见 video track。
- [electron/renderer/src/features/preview/preview.test.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/preview.test.ts:110>)：playback time quantization。
- [electron/renderer/src/features/preview/preview.test.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/preview/preview.test.ts:188>)：transform/opacity draw。

Timeline tests：

- [electron/renderer/src/features/timeline/operations.test.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/operations.test.ts:77>)：caption operation + visible clip resolver。
- [electron/renderer/src/features/timeline/viewport.test.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/viewport.test.ts:4>)：timeline viewport suite。
- [electron/renderer/src/features/timeline/viewport.test.ts](</Users/binjunwen/Desktop/agentic-video -workbench/electron/renderer/src/features/timeline/viewport.test.ts:14>)：ruler behavior。

Playwright / E2E：

- [tests/playwright/preview.spec.ts](</Users/binjunwen/Desktop/agentic-video -workbench/tests/playwright/preview.spec.ts:1>)：preview behavior。
- [tests/playwright/timeline-editing.spec.ts](</Users/binjunwen/Desktop/agentic-video -workbench/tests/playwright/timeline-editing.spec.ts:1>)：timeline editing behavior。
- [tests/e2e/happy-path.test.ts](</Users/binjunwen/Desktop/agentic-video -workbench/tests/e2e/happy-path.test.ts:1>)：happy path。

## 8. 一句话心智模型

完整项目：

```text
Electron 提供桌面能力
React 提供编辑器界面
Project/Timeline 提供事实源
Media pipeline 提供素材像素
Preview pipeline 把 timeline 当前时间合成成 canvas
AI pipeline 只产生受控 edit operations
Export pipeline 用 FFmpeg 生产最终文件
Observability 保证问题可诊断
```

Phase 1：

```text
先让 timeline 当前时间真实驱动 preview canvas。
```

如果这条链路稳，后面的多轨、字幕、sticker、AI 剪辑、FFmpeg 导出、WebGL/WebGPU compositor 都有正确地基。
