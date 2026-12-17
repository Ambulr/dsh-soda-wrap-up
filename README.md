# dsh-soda-wrap-up · wrap-up status capsule

**English** | [中文](README.zh.md)

Shows the progress, result, and failure of a wrap-up run in the DeepSeek Harness (DSH) session header and sidebar.

Any tool that writes the documented state file (`~/.dsh/wrap-up-state.json`) gets a live UI for free. The capsule and sidebar dot are display-only: a broken UI never affects the wrap-up itself.

## Display

| State | Header capsule | Sidebar dot |
|---|---|---|
| Running | `Wrap-up 2/5` (blue spinner) | 6px hollow ring, breathing |
| Done | `Wrap-up done 43s` (green, stays 30s) | solid green |
| Failed | `Wrap-up failed at Commit` (red, stays until dismissed) | solid red |
| Stale (no update for 120s) | `Wrap-up stalled` (gray) | gray hollow ring |

Click the capsule for step details. On failure it shows the error text and a dismiss button.

## Data contract

The Host half serves `GET /dsh-wrap-up/state` and returns the raw state file (plus `now` and `stale`):

```json
{
  "runId": "…",
  "sessionId": "optional session id",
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

The state file location follows `DSH_HOME` (default `~/.dsh`). Writers should update it atomically (write a tmp file, then rename).

## Install

Install a profile bundle, e.g. via DSH's plugin manager pointing at this repository/package, and make sure the bundle `dsh-soda-wrap-up` is listed in the profile's `dsh.profile.bundles`. Restart DSH after changing Host-side code.

## Configuration

`cordis.patch.yml` has one switch: `enabled` (default `true`).

## Test

```bash
node test.mjs
```

Six scenarios: no state file / running / stale heartbeat / done / failed / malformed JSON.

## Limitations

- It displays a state file; it does not run wrap-up itself.
- Host-side changes require a DSH restart (or a plugin refresh).
- Client polling is shared at module level (one request chain per page, not per sidebar row).

## Other projects by the author

- [dsh-soda-restore](https://github.com/Ambulr/dsh-soda-restore) — memory audit / session archive / summary scripts
- [dsh-soda-session-keeper](https://github.com/Ambulr/dsh-soda-session-keeper) — auto-wake + session watching
- [dsh-soda-todo-nag](https://github.com/Ambulr/dsh-soda-todo-nag) — todo-list discipline guard
- [dsh-soda-ps1-guard](https://github.com/Ambulr/dsh-soda-ps1-guard) — PowerShell encoding guard
- [dsh-soda-outbound-guard](https://github.com/Ambulr/dsh-soda-outbound-guard) — outbound text guard
- [dsh-soda-download-radar](https://github.com/Ambulr/dsh-soda-download-radar) — download progress radar
- [dsh-soda-market-radar](https://github.com/Ambulr/dsh-soda-market-radar) — community market watcher
- [dsh-soda-price-radar](https://github.com/Ambulr/dsh-soda-price-radar) — multi-platform price comparison
- [dsh-soda-authoring](https://github.com/Ambulr/dsh-soda-authoring) — plugin / skill authoring guide

## License

MIT
