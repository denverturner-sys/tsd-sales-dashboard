// Gone direct (22 Dec): the one "Gone direct" button and pop-up used on Sales orders, Backorders, the Release queue and
// Pick & Dispatch. When the supplier is delivering straight to the customer, the office marks the order with the PO number.
// It comes off Backorders, the release queue, every warehouse screen, pick lists and the backorder-ready emails, so stock
// arriving later never gets sent out for it. Nothing changes in Cin7: complete the order there once it's delivered.
// Only admins, purchasing and people ticked for Held orders see the button; a shared warehouse screen login never does.
//   TSDDirect.ready()          -> Promise<boolean>, can this login mark orders? (asked once)
//   TSDDirect.ok               -> the same, once ready() has answered
//   TSDDirect.button(o, cls)   -> '<button ...>Gone direct</button>' for an order {id, no, customer}, or '' if not allowed
//   TSDDirect.open(o)          -> the pop-up (PO number required); calls TSDDirect.onDone(id, result) afterwards
//   TSDDirect.undo(o)          -> put a hand-marked order back (asks first); calls onDone too
//   TSDDirect.api(qs, body)    -> call the server function with this login
//   TSDDirect.setToken(fn)     -> use this page's own login instead of guessing it
(function () {
  const API = 'https://uppxdrihpxsygaorffro.supabase.co/functions/v1/direct';
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  let tokenFn = () => (inFrame ? (get('tsd_me_token') || get('tsd_wh_token')) : (get('tsd_wh_token') || get('tsd_me_token'))) || '';
  let can = null, asking = null;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TRUCK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><path d="M2 6h11v9H2zM13 9h4l3 3v3h-7z"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/></svg>';

  async function api(qs, body) {
    const h = { Authorization: 'Bearer ' + tokenFn() };
    const r = await fetch(API + (qs || ''), body ? { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, h), body: JSON.stringify(body) } : { headers: h, cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false || j.error) throw new Error(j.error || "Couldn't do that. Check the connection and try again.");
    return j;
  }
  function ready() {
    if (can !== null) return Promise.resolve(can);
    if (!tokenFn()) return Promise.resolve(false);
    if (!asking) asking = api('?can=1').then(j => (can = !!j.can)).catch(() => (can = false)).finally(() => { asking = null; });
    return asking;
  }

  const css = `#tsddir{position:fixed;inset:0;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;padding:16px;z-index:3000;font-family:var(--body,Barlow,'Segoe UI',Arial,sans-serif)}
#tsddir .b{background:var(--panel,#323333);color:var(--ink,#fff);border:1px solid var(--line,#474949);border-radius:14px;padding:20px;width:100%;max-width:440px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 50px -12px rgba(0,0,0,.45)}
#tsddir h3{margin:0;font-size:18px;display:flex;align-items:center}
#tsddir .s{color:var(--muted,#B9BCBC);font-size:13px}
#tsddir label{font-size:12px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--muted,#B9BCBC);margin-top:4px}
#tsddir input,#tsddir textarea{width:100%;box-sizing:border-box;background:var(--bg,#262727);color:var(--ink,#fff);border:1px solid var(--line,#474949);border-radius:9px;padding:10px;font:inherit;font-size:15px}
#tsddir textarea{min-height:60px;resize:vertical}
#tsddir input:focus,#tsddir textarea:focus{outline:2px solid var(--accent,#EED107);border-color:transparent}
#tsddir .h{font-size:13px;min-height:18px;color:var(--muted,#B9BCBC)}
#tsddir .h.good{color:var(--good,#5BD08A)}
#tsddir .i{font-size:13px;color:var(--muted,#B9BCBC);line-height:1.45}
#tsddir .e{color:var(--bad,#FF7A6B);font-size:13px;min-height:16px}
#tsddir .r{display:flex;gap:8px;justify-content:flex-end}
#tsddir button{font:inherit;font-weight:700;font-size:14px;border-radius:9px;padding:10px 16px;cursor:pointer;border:1px solid var(--line,#474949);background:var(--panel2,#3B3C3C);color:var(--ink,#fff)}
#tsddir button.ok{background:var(--accent,#EED107);border-color:var(--accent,#EED107);color:var(--on-accent,#262727)}
#tsddir button:disabled{opacity:.5;cursor:not-allowed}
#tsddir-t{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#111;color:#fff;padding:10px 16px;border-radius:10px;z-index:3001;display:none;font-family:var(--body,Barlow,'Segoe UI',Arial,sans-serif);font-size:14px}`;
  function mount() {
    if (document.getElementById('tsddir')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const o = document.createElement('div'); o.id = 'tsddir'; o.addEventListener('click', e => { if (e.target === o) close(); }); document.body.appendChild(o);
    const t = document.createElement('div'); t.id = 'tsddir-t'; document.body.appendChild(t);
  }
  function close() { const o = document.getElementById('tsddir'); if (o) o.style.display = 'none'; }
  function toast(m) { mount(); const t = document.getElementById('tsddir-t'); t.textContent = m; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => (t.style.display = 'none'), 4500); }
  const done = (id, j) => { if (typeof TSDDirect.onDone === 'function') TSDDirect.onDone(id, j); };

  function open(o) {
    if (!o || !o.id) return;
    mount();
    const box = document.getElementById('tsddir');
    box.innerHTML = `<div class="b" role="dialog" aria-modal="true" aria-labelledby="tsddir-hd">
      <h3 id="tsddir-hd">${TRUCK}Gone direct</h3>
      <div class="s">${esc(o.no || '')}${o.customer ? ' · ' + esc(o.customer) : ''}</div>
      <label for="tsddir-po">PO number for the direct delivery</label>
      <input id="tsddir-po" placeholder="e.g. PO-01094" autocomplete="off" maxlength="60">
      <div class="h" id="tsddir-h"></div>
      <label for="tsddir-n">Note (optional)</label>
      <textarea id="tsddir-n" placeholder="e.g. Mapei delivering Thursday"></textarea>
      <div class="i">The whole order comes off Backorders, the release queue and every warehouse screen, so it won't get sent if stock comes in later. Nothing changes in Cin7: complete the order there once it's been delivered.</div>
      <div class="e" id="tsddir-e"></div>
      <div class="r"><button type="button" id="tsddir-x">Close</button><button type="button" class="ok" id="tsddir-ok">Mark as gone direct</button></div></div>`;
    box.style.display = 'flex';
    const po = document.getElementById('tsddir-po'), n = document.getElementById('tsddir-n'), hint = document.getElementById('tsddir-h'),
      err = document.getElementById('tsddir-e'), ok = document.getElementById('tsddir-ok');
    setTimeout(() => po.focus(), 30);
    let qt, seq = 0;
    po.oninput = () => {
      clearTimeout(qt); hint.textContent = ''; hint.className = 'h';
      const v = po.value.trim(); if (v.length < 2) return;
      qt = setTimeout(async () => {
        const my = ++seq;
        try {
          const j = await api('?po=' + encodeURIComponent(v));
          if (my !== seq) return;
          if (j.po) { hint.className = 'h good'; hint.textContent = `${j.po.no} · ${j.po.supplier || ''} · ${String(j.po.status || '').toLowerCase()}`; }
          else hint.textContent = `Not found in Cin7 yet as ${j.normal}. That's fine if it's only just been raised.`;
        } catch (e) { /* the hint is only a help */ }
      }, 350);
    };
    po.onkeydown = e => { if (e.key === 'Enter') ok.click(); };
    document.getElementById('tsddir-x').onclick = close;
    ok.onclick = async () => {
      if (!po.value.trim()) { err.textContent = 'Put in the PO number, so anyone looking later can find the delivery.'; po.focus(); return; }
      ok.disabled = true; ok.textContent = 'Saving…'; err.textContent = '';
      try {
        const j = await api('', { action: 'mark', id: o.id, po: po.value, note: n.value });
        close(); toast(`${j.no || o.no || 'Order'} marked as gone direct on ${j.po}`);
        done(o.id, j);
      } catch (e) { err.textContent = e.message; ok.disabled = false; ok.textContent = 'Mark as gone direct'; }
    };
  }
  async function undo(o) {
    if (!o || !o.id) return;
    if (!confirm(`Put ${o.no || 'this order'} back?\n\nIt goes back on Backorders and the warehouse screens as normal.`)) return;
    try { const j = await api('', { action: 'unmark', id: o.id }); toast(`${j.no || o.no} is back to normal`); done(o.id, j); }
    catch (e) { toast(e.message); }
  }
  function button(o, cls) {
    if (can !== true || !o || !o.id) return '';
    return `<button type="button" class="${esc(cls || '')}" data-tsddir="${esc(o.id)}" data-no="${esc(o.no || '')}" data-cust="${esc(o.customer || '')}">${TRUCK}Gone direct</button>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-tsddir]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    open({ id: b.dataset.tsddir, no: b.dataset.no, customer: b.dataset.cust });
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  window.TSDDirect = {
    ready, open, undo, button, api, close, toast, onDone: null,
    get ok() { return can === true; },
    setToken(fn) { tokenFn = () => (fn() || ''); can = null; },
  };
})();
