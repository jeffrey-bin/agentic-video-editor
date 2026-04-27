# Production Checklist

所有项目都必须满足以下生产级闭环要求。功能可以少，但链路必须完整。

## 1. 可运行

- 提供 `README.md`。
- 提供 `.env.example`。
- 提供 `pnpm dev` 或等价启动命令。
- 提供 `pnpm test`。
- 提供 `pnpm test:e2e` 或说明为什么暂未实现。
- 提供 health check 页面或 API。

## 2. 可观测

- 每个关键业务请求必须有 `runId` / `requestId`。
- 关键步骤写入结构化日志。
- 错误必须记录错误类型、上下文、输入摘要、耗时、fallback 行为。
- 前端必须有错误边界。
- 用户可导出 debug bundle。

## 3. 可回放

- Agent 项目需要记录 workflow run、node step、tool call、model response、token usage、错误信息。
- 视频项目需要记录素材导入、抽帧、预览、导出任务的状态与日志。

## 4. 可降级

- LLM provider 缺失时使用 mock provider。
- 工具调用失败时必须有 retry / fallback / user-facing error。
- 媒体素材无法解析时必须给出明确错误；可选走 ffprobe / proxy 链路。

## 5. 可测试

- 核心逻辑必须是纯函数或可注入依赖，避免只靠 UI 验证。
- 至少覆盖：数据模型、核心引擎、错误分支、API/IPC 集成、一个端到端 happy path。

## 6. 可维护

- 所有核心数据模型必须用 TypeScript 类型定义。
- Agent 输出必须使用结构化 JSON schema。
- 所有外部服务必须通过 provider/adapter 层接入。
- 不允许把业务逻辑散落在 React 组件里。
