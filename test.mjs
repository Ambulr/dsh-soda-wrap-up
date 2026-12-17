// 自测：Host 半把状态文件原样端出来 + 停滞判断对不对。
//
// 跑法：node test.mjs
// 覆盖：没有状态 / 运行中 / 停滞（心跳过期）/ 完成 / 失败 / 坏 JSON。

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pluginUrl = pathToFileURL(path.join(here, 'index.js')).href;

let failures = 0;
function check(name, ok, detail) {
  if (ok) {
    console.log(`  PASS ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function main() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'wrapup-home-'));
  process.env.DSH_HOME = home;
  const stateFile = path.join(home, 'wrap-up-state.json');

  const { apply } = await import(pluginUrl);

  const routes = new Map();
  const webServer = {
    register(route) {
      routes.set(route.path, route);
      return () => routes.delete(route.path);
    },
  };
  let cleanup = null;
  const ctx = {
    effect(fn) { cleanup = fn(); return () => { if (typeof cleanup === 'function') cleanup(); }; },
    get(name) { return name === 'webServer' ? webServer : undefined; },
    logger: { warn() {} },
  };
  apply(ctx, { enabled: true });

  const route = routes.get('/dsh-wrap-up/state');
  check('注册了 /state 路由', Boolean(route));

  async function getState() {
    return new Promise((resolve) => {
      const res = {
        statusCode: 200,
        writeHead() {},
        end(body) {
          try { resolve(JSON.parse(body)); } catch { resolve(null); }
        },
      };
      const req = { method: 'GET', url: '/dsh-wrap-up/state', headers: {}, on() {}, destroy() {} };
      Promise.resolve(route.handler(req, res)).catch(() => resolve(null));
    });
  }

  console.log('\n[场景] 没有状态文件');
  {
    const r = await getState();
    check('返回 ok 且 state 为 null', r && r.ok === true && r.state === null, JSON.stringify(r));
    check('不判停滞', r && r.stale === false);
  }

  console.log('\n[场景] 运行中，心跳新鲜');
  {
    const now = Date.now();
    fs.writeFileSync(stateFile, JSON.stringify({
      runId: 'r1', startedAt: now - 5000, updatedAt: now - 1000,
      status: 'running', index: 2, total: 5, steps: [{ id: 'commit', label: '提交', status: 'running', detail: '' }],
    }), 'utf8');
    const r = await getState();
    check('把状态端出来', r && r.state && r.state.status === 'running');
    check('不算停滞', r && r.stale === false);
    check('步骤原样带着', r && r.state.steps.length === 1);
  }

  console.log('\n[场景] 运行中，但心跳 130 秒没更新（超过 120s 阈值）');
  {
    const now = Date.now();
    fs.writeFileSync(stateFile, JSON.stringify({
      runId: 'r2', startedAt: now - 200000, updatedAt: now - 130000,
      status: 'running', index: 3, total: 5, steps: [],
    }), 'utf8');
    const r = await getState();
    check('判成停滞', r && r.stale === true, JSON.stringify(r));
  }

  console.log('\n[场景] 完成');
  {
    const now = Date.now();
    fs.writeFileSync(stateFile, JSON.stringify({
      runId: 'r3', startedAt: now - 43000, updatedAt: now, elapsedSec: 43,
      status: 'done', steps: [{ id: 'selfcheck', label: '自检', status: 'ok', detail: '全绿' }],
      result: { commit: '5415715' }, error: null,
    }), 'utf8');
    const r = await getState();
    check('完成态可读', r && r.state && r.state.status === 'done');
    check('完成不算停滞', r && r.stale === false);
    check('结果带着提交号', r && r.state.result && r.state.result.commit === '5415715');
  }

  console.log('\n[场景] 失败');
  {
    const now = Date.now();
    fs.writeFileSync(stateFile, JSON.stringify({
      runId: 'r4', startedAt: now - 10000, updatedAt: now,
      status: 'failed', elapsedSec: 10,
      steps: [{ id: 'commit', label: '提交', status: 'failed', detail: 'pre-commit 拦截' }],
      error: '卡在「提交」：pre-commit 拦截',
    }), 'utf8');
    const r = await getState();
    check('失败态可读', r && r.state && r.state.status === 'failed');
    check('错误原样带着', r && /卡在/.test(r.state.error || ''));
  }

  console.log('\n[场景] 坏 JSON');
  {
    fs.writeFileSync(stateFile, '{ this is not json', 'utf8');
    const r = await getState();
    check('不抛错，返回 null', r && r.ok === true && r.state === null, JSON.stringify(r));
  }

  if (typeof cleanup === 'function') cleanup();
  try { fs.rmSync(home, { recursive: true, force: true }); } catch {}

  console.log(`\n${failures === 0 ? '全部通过' : failures + ' 项失败'}`);
  process.exitCode = failures === 0 ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
