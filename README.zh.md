# dsh-soda-wrap-up · 收尾状态胶囊

[English](README.md) | **中文**

在 DeepSeek Harness（DSH）的会话标题栏和侧栏显示一次「收尾」任务的进度、结果和失败原因。

任何按约定写状态文件（`~/.dsh/wrap-up-state.json`）的工具都能直接获得这套界面。胶囊与侧栏小点只做显示：界面坏了不影响收尾本身。

## 显示什么

| 状态 | 标题栏胶囊 | 侧栏小点 |
|---|---|---|
| 运行中 | `收尾 2/5`（青色转圈） | 6px 空心环，呼吸闪烁 |
| 完成 | `收尾完成 43s`（绿色，停 30 秒） | 实心绿点 |
| 失败 | `收尾卡在提交`（红色，常驻到点掉） | 实心红点 |
| 心跳过期（120 秒没更新） | `收尾停滞`（灰） | 灰空心环 |

点胶囊展开步骤明细；失败时显示错误原文和「知道了」按钮。

## 数据从哪来

Host 半注册 `GET /dsh-wrap-up/state`，原样返回状态文件（外加 `now` 和 `stale`）：

```json
{
  "runId": "…",
  "sessionId": "可选的会话 id",
  "startedAt": 0,
  "updatedAt": 0,
  "status": "running | done | failed",
  "elapsedSec": 0,
  "total": 5,
  "index": 0,
  "current": "step-id",
  "steps": [{ "id": "…", "label": "…", "status": "pending | running | ok | skipped | failed", "detail": "…" }],
  "result": {},
  "error": null
}
```

状态文件位置跟随 `DSH_HOME`（默认 `~/.dsh`）。写状态时请原子写（先写临时文件再改名）。

## 安装

用 DSH 的插件管理器把本仓库/包作为 profile bundle 安装，并确保 `dsh-soda-wrap-up` 在 profile 的 `dsh.profile.bundles` 里。改 Host 侧代码后重启 DSH。

## 配置

`cordis.patch.yml` 里只有一个开关：`enabled`（默认 `true`）。

## 自测

```bash
node test.mjs
```

六个场景：没有状态 / 运行中 / 心跳过期判停滞 / 完成 / 失败 / 坏 JSON 不抛错。

## 限制

- 只显示状态文件，不负责跑收尾。
- Host 侧改动需要重启 DSH（或做一次插件热刷新）。
- 客户端轮询是模块级共享的（整个页面一条请求链，不是每个侧栏行一条）。

## 作者其他项目

- [dsh-soda-restore](https://github.com/Ambulr/dsh-soda-restore) — 记忆体检 / 会话归档 / 总结脚本
- [dsh-soda-session-keeper](https://github.com/Ambulr/dsh-soda-session-keeper) — 自动唤醒 + 会话看护
- [dsh-soda-todo-nag](https://github.com/Ambulr/dsh-soda-todo-nag) — 待办纪律提醒
- [dsh-soda-ps1-guard](https://github.com/Ambulr/dsh-soda-ps1-guard) — PowerShell 编码守卫
- [dsh-soda-outbound-guard](https://github.com/Ambulr/dsh-soda-outbound-guard) — 出站文本硬闸
- [dsh-soda-download-radar](https://github.com/Ambulr/dsh-soda-download-radar) — 下载进度雷达
- [dsh-soda-market-radar](https://github.com/Ambulr/dsh-soda-market-radar) — 社区市场雷达
- [dsh-soda-price-radar](https://github.com/Ambulr/dsh-soda-price-radar) — 多平台比价
- [dsh-soda-authoring](https://github.com/Ambulr/dsh-soda-authoring) — 插件 / skill 制作手册

## 许可

MIT
