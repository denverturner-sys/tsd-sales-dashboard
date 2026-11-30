// Hold orders (30 Nov): the one "Hold order" button and pop-up used on every screen that shows live orders
// (Pick & Dispatch, Collections, Van Team, Release queue, Sales orders). Only people the office has ticked for
// "Hold orders" (and admins) ever see the button; a shared warehouse screen login never does.
// A held order comes off every warehouse screen straight away and waits on Held orders until it's released or cancelled.
//   TSDHold.ready()            -> Promise<boolean>, can this login hold orders? (asked once)
//   TSDHold.ok                 -> the same, once ready() has answered
//   TSDHold.button(o, cls)     -> '<button ...>Hold order</button>' for an order {id, no, customer}, or '' if not allowed
//   TSDHold.open(o)            -> the pop-up (reason required); calls TSDHold.onDone(id, result) after a hold
//   TSDHold.api(qs, body)      -> call the holds server function with this login
//   TSDHold.setToken(fn)       -> use this page's own login instead of guessing it
(function () {
  const API = 'https://uppxdrihpxsygaorffro.supabase.co/functions/v1/holds';
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  // same rule as the warehouse screens' login: inside the main page it's the person's own login, on a standalone
  // warehouse PC the shared screen login wins (and that login can't hold anything)
  let tokenFn = () => (inFrame ? (get('tsd_me_token') || get('tsd_wh_token')) : (get('tsd_wh_token') || get('tsd_me_token'))) || '';
  let can = null, asking = null;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PAUSE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="vertical-align:-2px;margin-right:6px"><rect x="6.5" y="5" width="3.6" height="14" rx="1"></rect><rect x="13.9" y="5" width="3.6" height="14" rx="1"></rect></svg>';

  async function api(qs, body) {
    const h = { Authorization: 'Bearer ' + tokenFn() };
    const r = await fetch(API + (qs || ''), body ? { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, h), body: JSON.stringify(body) } : { headers: h, cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false || j.error) throw new Error(j.error || "Couldn't do that. Check the connection and try again.");
    return j;
  }
  function ready() {
    if (can !== null) return Promise.resolve(can);
    if (!tokenFn()) return Promise.resolve(false);   // not logged in yet: ask again once there's a login
    if (!asking) asking = api('?can=1').then(j => (can = !!j.can)).catch(() => (can = false)).finally(() => { asking = null; });
    return asking;
  }

  const css = `#tsdhold{position:fixed;inset:0;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;padding:16px;z-index:3000;font-family:var(--body,Barlow,'Segoe UI',Arial,sans-serif)}
#tsdhold .b{background:var(--panel,#323333);color:var(--ink,#fff);border:1px solid var(--line,#474949);border-radius:14px;padding:20px;width:100%;max-width:440px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 50px -12px rgba(0,0,0,.45)}
#tsdhold h3{margin:0;font-size:18px;display:flex;align-items:center}
#tsdhold .s{color:var(--muted,#B9BCBC);font-size:13px}
#tsdhold label{font-size:12px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--muted,#B9BCBC);margin-top:4px}
#tsdhold textarea{width:100%;box-sizing:border-box;min-height:90px;resize:vertical;background:var(--bg,#262727);color:var(--ink,#fff);border:1px solid var(--line,#474949);border-radius:9px;padding:10px;font:inherit;font-size:15px}
#tsdhold textarea:focus{outline:2px solid var(--accent,#EED107);border-color:transparent}
#tsdhold .i{font-size:13px;color:var(--muted,#B9BCBC);line-height:1.45}
#tsdhold .e{color:var(--bad,#FF7A6B);font-size:13px;min-height:16px}
#tsdhold .r{display:flex;gap:8px;justify-content:flex-end}
#tsdhold button{font:inherit;font-weight:700;font-size:14px;border-radius:9px;padding:10px 16px;cursor:pointer;border:1px solid var(--line,#474949);background:var(--panel2,#3B3C3C);color:var(--ink,#fff)}
#tsdhold button.ok{background:var(--accent,#EED107);border-color:var(--accent,#EED107);color:var(--on-accent,#262727)}
#tsdhold button:disabled{opacity:.5;cursor:not-allowed}
#tsdhold-t{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#111;color:#fff;padding:10px 16px;border-radius:10px;z-index:3001;display:none;font-family:var(--body,Barlow,'Segoe UI',Arial,sans-serif);font-size:14px}`;
  function mount() {
    if (document.getElementById('tsdhold')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const o = document.createElement('div'); o.id = 'tsdhold'; o.addEventListener('click', e => { if (e.target === o) close(); }); document.body.appendChild(o);
    const t = document.createElement('div'); t.id = 'tsdhold-t'; document.body.appendChild(t);
  }
  function close() { const o = document.getElementById('tsdhold'); if (o) o.style.display = 'none'; }
  function toast(m) { mount(); const t = document.getElementById('tsdhold-t'); t.textContent = m; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => (t.style.display = 'none'), 4000); }

  function open(o) {
    if (!o || !o.id) return;
    mount();
    const box = document.getElementById('tsdhold');
    box.innerHTML = `<div class="b" role="dialog" aria-modal="true" aria-labelledby="tsdhold-h">
      <h3 id="tsdhold-h">${PAUSE}Hold this order</h3>
      <div class="s">${esc(o.no || '')}${o.customer ? ' · ' + esc(o.customer) : ''}</div>
      <label for="tsdhold-n">Why's it being held?</label>
      <textarea id="tsdhold-n" placeholder="e.g. customer wants to swap a line, waiting on them to confirm"></textarea>
      <div class="i">It comes off every warehouse screen straight away and goes on Held orders, where the office can add notes, release it back to the warehouse or cancel it.</div>
      <div class="e" id="tsdhold-e"></div>
      <div class="r"><button type="button" id="tsdhold-x">Close</button><button type="button" class="ok" id="tsdhold-ok">Hold order</button></div></div>`;
    box.style.display = 'flex';
    const n = document.getElementById('tsdhold-n'), err = document.getElementById('tsdhold-e'), ok = document.getElementById('tsdhold-ok');
    setTimeout(() => n.focus(), 30);
    document.getElementById('tsdhold-x').onclick = close;
    ok.onclick = async () => {
      const note = n.value.trim();
      if (!note) { err.textContent = 'Say why it\'s being held, so whoever picks it up knows what\'s going on.'; n.focus(); return; }
      ok.disabled = true; ok.textContent = 'Holding…'; err.textContent = '';
      try {
        const j = await api('', { action: 'hold', id: o.id, note });
        close(); toast(`${j.no || o.no || 'Order'} is on hold and off the warehouse screens`);
        if (typeof TSDHold.onDone === 'function') TSDHold.onDone(o.id, j);
      } catch (e) { err.textContent = e.message; ok.disabled = false; ok.textContent = 'Hold order'; }
    };
  }
  function button(o, cls) {
    if (can !== true || !o || !o.id) return '';
    return `<button type="button" class="${esc(cls || '')}" data-tsdhold="${esc(o.id)}" data-no="${esc(o.no || '')}" data-cust="${esc(o.customer || '')}">${PAUSE}Hold order</button>`;
  }
  // any [data-tsdhold] button on the page opens the pop-up, whatever re-renders it
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-tsdhold]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    open({ id: b.dataset.tsdhold, no: b.dataset.no, customer: b.dataset.cust });
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  window.TSDHold = {
    ready, open, button, api, close, toast, onDone: null,
    get ok() { return can === true; },
    setToken(fn) { tokenFn = () => (fn() || ''); can = null; },
  };
})();
