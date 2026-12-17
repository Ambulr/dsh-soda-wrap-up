// Client 半：会话标题栏的收尾胶囊 + 侧栏会话行尾的状态点。
//
// ⚠️ id 必须等于 package.json 的 name（DSH 0.2.2 起严格校验）。
//
// 数据只来自 Host 半注册的 /dsh-wrap-up/state（读的是 wrap-up.mjs 写的状态文件）。
// 这里不做任何加工，只负责把它翻译成人能一眼看懂的三种态：
//   运行中（青、呼吸）→ 完成（绿，停 30 秒）→ 失败（红，常驻到点掉）
window.__ModuleLoader__.load({
  id: 'dsh-soda-wrap-up',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const BASE = '/dsh-wrap-up';
    const POLL_MS = 2000;
    const DONE_KEEP_MS = 30000;
    const LS_DISMISS = 'wrapup.dismissed';

    const CSS = [
      /* 标题栏胶囊 */
      '.wru-chip{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 8px;border-radius:12px;',
      'border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);',
      'color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1;cursor:pointer;white-space:nowrap;',
      'font-variant-numeric:tabular-nums;}',
      '.wru-chip:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);}',
      '.wru-chip .st{font-weight:600;}',
      '.wru-chip.running .st{color:var(--dsw-alias-brand-primary);}',
      '.wru-chip.done{border-color:var(--dsw-alias-state-success-primary);}',
      '.wru-chip.done .st{color:var(--dsw-alias-state-success-primary);}',
      '.wru-chip.fail{border-color:var(--dsw-alias-state-error-primary);}',
      '.wru-chip.fail .st{color:var(--dsw-alias-state-error-primary);}',
      '.wru-chip.stale{opacity:.6;}',
      '.wru-spin{display:inline-block;width:10px;height:10px;border-radius:50%;flex:0 0 auto;',
      'border:2px solid var(--dsw-alias-brand-primary);border-top-color:transparent;animation:wru-spin 0.9s linear infinite;}',
      '.wru-dot{width:8px;height:8px;border-radius:50%;flex:0 0 auto;}',
      '.wru-dot.done{background:var(--dsw-alias-state-success-primary);}',
      '.wru-dot.fail{background:var(--dsw-alias-state-error-primary);}',
      '.wru-dot.stale{background:var(--dsw-alias-label-secondary);}',
      '@keyframes wru-spin{to{transform:rotate(360deg);}}',

      /* 展开层 */
      '.wru-pop{position:fixed;z-index:2147483000;width:340px;max-height:60vh;overflow:auto;padding:10px 12px;',
      'border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);',
      'box-shadow:0 8px 28px rgba(0,0,0,.22);color:var(--dsw-alias-label-primary);font-size:12px;}',
      '.wru-pop h4{margin:0 0 8px;font-size:12px;font-weight:600;}',
      '.wru-step{display:flex;gap:8px;padding:5px 0;line-height:1.5;',
      'border-top:1px solid var(--dsw-alias-border-l1);}',
      '.wru-step:first-of-type{border-top:none;}',
      '.wru-step .ico{width:14px;flex:0 0 auto;text-align:center;}',
      '.wru-step.ok .ico{color:var(--dsw-alias-state-success-primary);}',
      '.wru-step.failed .ico{color:var(--dsw-alias-state-error-primary);}',
      '.wru-step.running .ico{color:var(--dsw-alias-brand-primary);}',
      '.wru-step .lb{font-weight:600;min-width:40px;}',
      '.wru-step .dt{color:var(--dsw-alias-label-secondary);word-break:break-all;}',
      '.wru-err{margin:8px 0 0;padding:8px;border-radius:8px;line-height:1.55;',
      'background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent);',
      'color:var(--dsw-alias-state-error-primary);word-break:break-all;}',
      '.wru-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px;',
      'padding-top:8px;border-top:1px solid var(--dsw-alias-border-l1);',
      'color:var(--dsw-alias-label-secondary);font-size:11px;}',
      '.wru-btn{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:4px 12px;font-size:11px;',
      'background:transparent;color:var(--dsw-alias-label-primary);cursor:pointer;font-family:inherit;}',
      '.wru-btn:hover{border-color:var(--dsw-alias-border-l2);}',

      /* 侧栏行尾小点：用固定色，别依赖 CSS 变量 ——
         侧栏作用域里 --dsw-alias-brand-primary 解析不出来，border 整条会被丢掉（2026-12-08 实测） */
      '.wru-row{display:inline-block;width:7px;height:7px;border-radius:50%;margin-left:5px;',
      'vertical-align:middle;flex:0 0 auto;box-sizing:border-box;background:transparent;}',
      '.wru-row.running{border:2px solid #4da3ff;box-shadow:0 0 7px rgba(77,163,255,.85);',
      'animation:wru-breathe 1.2s ease-in-out infinite;}',
      '.wru-row.done{background:#3fb950;}',
      '.wru-row.fail{background:#f85149;}',
      '.wru-row.stale{border:2px solid #8b949e;opacity:.6;}',
      '@keyframes wru-breathe{0%,100%{opacity:.55;}50%{opacity:1;}}',
    ].join('');

    function iconOf(status) {
      if (status === 'ok') return '\u2713';
      if (status === 'failed') return '\u2717';
      if (status === 'skipped') return '\u2014';
      if (status === 'running') return '\u27f3';
      return '\u25cb';
    }

    function failedLabel(state) {
      const hit = (state.steps || []).find(function (s) { return s.status === 'failed'; });
      return hit ? hit.label : '某一步';
    }

    function isDismissed(runId) {
      try {
        return window.localStorage.getItem(LS_DISMISS) === String(runId);
      } catch {
        return false;
      }
    }

    function dismiss(runId) {
      try {
        window.localStorage.setItem(LS_DISMISS, String(runId));
      } catch {}
    }

    /** 把 Host 返回的原始状态翻译成「要不要显示、显示成什么样」。 */
    function viewOf(data) {
      if (!data || !data.state) return null;
      const s = data.state;
      const now = Number(data.now) || Date.now();
      const age = now - (Number(s.updatedAt) || Number(s.startedAt) || now);

      if (s.status === 'running') {
        if (data.stale) return { phase: 'stale', text: '收尾停滞', state: s };
        return {
          phase: 'running',
          text: '收尾 ' + (Math.min((s.index || 0) + 1, s.total || 5)) + '/' + (s.total || 5),
          state: s,
        };
      }
      if (s.status === 'done') {
        if (age > DONE_KEEP_MS) return null;
        return { phase: 'done', text: '收尾完成 ' + (s.elapsedSec || 0) + 's', state: s };
      }
      if (s.status === 'failed') {
        // 失败态常驻，直到点「知道了」或下一轮收尾覆盖
        if (isDismissed(s.runId)) return null;
        return { phase: 'fail', text: '收尾卡在' + failedLabel(s), state: s };
      }
      return null;
    }

    // 2026-12-17：模块级共享 store —— 原来每个会话行（RowDot）+ 胶囊（Chip）各起一条
    // 2 秒轮询链（N 行 = N+1 个请求）。现在全页面一条链、订阅者分发。
    const wrapStore = (function () {
      let data = null;
      const listeners = new Set();
      let timer = null;
      let inFlight = false;
      const publish = function (next) {
        data = next;
        for (const listener of Array.from(listeners)) {
          try { listener(); } catch {}
        }
      };
      const load = function () {
        if (inFlight) return;
        inFlight = true;
        fetch(BASE + '/state', { cache: 'no-store' })
          .then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.json();
          })
          .then(function (next) { publish(next); })
          .catch(function () { publish(null); })
          .finally(function () {
            inFlight = false;
            if (listeners.size > 0) {
              if (timer) window.clearTimeout(timer);
              timer = window.setTimeout(load, POLL_MS);
            } else {
              timer = null;
            }
          });
      };
      return {
        get() { return data; },
        subscribe(fn) {
          listeners.add(fn);
          if (listeners.size === 1 && !timer && !inFlight) load();
          return function () {
            listeners.delete(fn);
            if (listeners.size === 0 && timer) { window.clearTimeout(timer); timer = null; }
          };
        },
      };
    })();

    function useWrapState() {
      const [data, setData] = React.useState(wrapStore.get());
      React.useEffect(function () {
        const unsub = wrapStore.subscribe(function () { setData(wrapStore.get()); });
        setData(wrapStore.get());
        return unsub;
      }, []);
      return data;
    }

    function Popover(props) {
      const s = props.state;
      const steps = s.steps || [];
      const rows = steps.map(function (step) {
        return h('div', { className: 'wru-step ' + (step.status || 'pending'), key: step.id },
          h('span', { className: 'ico' }, iconOf(step.status)),
          h('span', { className: 'lb' }, step.label),
          h('span', { className: 'dt' }, step.detail || ''));
      });
      const footer = h('div', { className: 'wru-foot' },
        h('span', null, s.status === 'running' ? '进行中…' : '用时 ' + (s.elapsedSec || 0) + ' 秒'),
        s.status === 'failed'
          ? h('button', {
            className: 'wru-btn',
            type: 'button',
            onClick: function (e) {
              e.stopPropagation();
              dismiss(s.runId);
              props.onDismiss();
            },
          }, '知道了')
          : null);
      return h('div', { className: 'wru-pop', style: props.style, role: 'dialog' },
        h('h4', null,
          s.status === 'done' ? '收尾完成'
            : s.status === 'failed' ? '收尾失败'
              : s.status === 'running' ? '收尾进行中'
                : '收尾'),
        rows.length ? rows : h('div', { className: 'wru-step' }, '没有步骤记录'),
        s.error ? h('div', { className: 'wru-err' }, s.error) : null,
        footer);
    }

    function Chip() {
      const data = useWrapState();
      const [open, setOpen] = React.useState(false);
      const [anchor, setAnchor] = React.useState(null);
      const chipRef = React.useRef(null);
      const view = viewOf(data);

      React.useEffect(function () {
        if (!view || view.phase !== 'fail') setOpen(false);
      }, [view && view.phase]);

      if (!view) return null;

      const cls = 'wru-chip ' + view.phase;
      const mark = view.phase === 'running'
        ? h('span', { className: 'wru-spin' })
        : h('span', { className: 'wru-dot ' + view.phase });

      const chip = h('button', {
        ref: chipRef,
        className: cls,
        type: 'button',
        title: 'DSH 收尾 · 点击看明细',
        onClick: function () {
          const rect = chipRef.current ? chipRef.current.getBoundingClientRect() : null;
          setAnchor(rect);
          setOpen(function (v) { return !v; });
        },
      },
        mark,
        h('span', { className: 'st' }, view.text));

      const pop = open
        ? h(Popover, {
          state: view.state,
          style: anchor
            ? { right: Math.max(8, window.innerWidth - anchor.right) + 'px', top: (anchor.bottom + 6) + 'px' }
            : { right: '16px', top: '56px' },
          onDismiss: function () { setOpen(false); },
        })
        : null;

      return h(React.Fragment, null, h('style', null, CSS), chip, pop);
    }

    /** 会话行那个 slot 传下来的 id 不一定叫 sessionId —— auto-wake 也是双兜底。 */
    function sessionIdOf(props) {
      if (!props) return '';
      if (typeof props.sessionId === 'string' && props.sessionId) return props.sessionId;
      if (props.session && typeof props.session.id === 'string' && props.session.id) return props.session.id;
      return '';
    }

    function RowDot(props) {
      const data = useWrapState();
      const view = viewOf(data);
      if (!view) return null;
      // slot 只往下传 { sessionId }（DSH 源码 renderSlot(..., { sessionId: node.id })），
      // 每个会话行都会渲染一次，所以必须按 id 过滤，只亮在发起收尾的那一行。
      const mine = sessionIdOf(props);
      const target = view.state.sessionId ? String(view.state.sessionId) : '';
      if (target) {
        if (!mine) return null;
        if (mine !== target && !mine.includes(target) && !target.includes(mine)) return null;
      } else if (view.phase !== 'running') {
        // 老状态文件没有 sessionId：只在跑的时候亮，别在每行挂常驻绿点
        return null;
      }
      return h('span', { className: 'wru-row ' + view.phase, title: '收尾：' + view.text });
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('conversation.session.header.utilities', function () {
          return ctx.slots.register({
            name: 'conversation.session.header.utilities',
            id: 'dsh-wrap-up',
            order: 92,
            label: '收尾状态',
          }, Chip);
        });
        ctx.slots.inject('sidebar.session.row.trailing', function () {
          return ctx.slots.register({
            name: 'sidebar.session.row.trailing',
            id: 'dsh-wrap-up',
            order: 62,
            label: '收尾状态',
          }, RowDot);
        });
      },
    };
  },
});
