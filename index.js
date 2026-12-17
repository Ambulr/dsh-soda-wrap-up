/**
 * dsh-wrap-up — 收尾状态胶囊（Host 半）
 *
 * 只管一件事：把 `wrap-up.mjs` 写的 `~/.dsh/wrap-up-state.json` 原样端给前端。
 * 不跑任何检查、不改状态 —— 显示层出问题不能影响收尾本身。
 *
 * 状态文件格式见 dsh-restore/scripts/wrap-up.mjs 的 writeState()：
 *   { runId, startedAt, updatedAt, status: running|done|failed, elapsedSec,
 *     total, index, current, steps: [{id,label,status,detail}], result, error }
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DSH_HOME = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
const STATE_FILE = path.join(DSH_HOME, 'wrap-up-state.json');
const ROUTE_BASE = '/dsh-wrap-up';

/**
 * 运行中超过这么久没更新，前端显示「已停滞」而不是一直转圈。
 *
 * 2026-12-13 从 30s 调到 120s：wrap-up 实测总时长 128s，单 selfcheck 一步就
 * 60s+ 不写状态，30s 阈值会在正常收尾中途误报「收尾停滞」。
 */
const STALE_MS = 120000;

export const name = 'dsh-wrap-up';
export const inject = ['webServer', 'connection'];

export function apply(ctx, config) {
  const cfg = config && typeof config === 'object' ? config : {};
  if (cfg.enabled === false) return;
  ctx.effect(() => {
    const server = webServerOf(ctx);
    if (!server || typeof server.register !== 'function') {
      ctx.logger?.warn?.('[wrap-up] 当前 profile 没有 webServer：胶囊不可用（收尾本身照常）');
      return () => {};
    }
    const dispose = server.register(wrap({
      ctx,
      kind: 'exact',
      path: `${ROUTE_BASE}/state`,
      handler: (req, res) => handleState(ctx, res),
    }));
    return () => {
      try {
        dispose?.();
      } catch {}
    };
  });
}

function webServerOf(ctx) {
  try {
    const viaGet = typeof ctx.get === 'function' ? ctx.get('webServer') : undefined;
    if (viaGet) return viaGet;
  } catch {}
  return ctx.webServer;
}

function wrap(route) {
  const inner = route.handler;
  return {
    ...route,
    handler: async (req, res) => {
      if (rejectUntrusted(route.ctx, req, res)) return;
      try {
        return await inner(req, res);
      } catch (error) {
        sendJson(res, 500, { ok: false, error: String((error && error.message) || error) });
      }
    },
  };
}

function rejectUntrusted(ctx, req, res) {
  try {
    const conn = (typeof ctx.get === 'function' ? ctx.get('connection') : undefined) || ctx.connection;
    if (!conn || typeof conn.requestRejection !== 'function') return false;
    const code = conn.requestRejection(req);
    if (code === undefined || code === null || code === false) return false;
    res.statusCode = typeof code === 'number' ? code : 403;
    res.end();
    return true;
  } catch {
    return false;
  }
}

function readState() {
  try {
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    const state = JSON.parse(raw);
    if (!state || typeof state !== 'object') return null;
    return state;
  } catch {
    return null;
  }
}

function handleState(ctx, res) {
  const state = readState();
  const now = Date.now();
  const stale = Boolean(
    state
      && state.status === 'running'
      && typeof state.updatedAt === 'number'
      && (now - state.updatedAt > STALE_MS || state.updatedAt - now > 60000),
  );
  sendJson(res, 200, { ok: true, state, now, stale });
}

function sendJson(res, code, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': String(body.length),
  });
  res.end(body);
}
