import {language,t as l10n} from "./i18n.mjs";
// Host side of Penny modules (see modules.cjs for the file store and the safety model).
//  - mount(section, id)  puts a module's sandboxed page into a sub-tab and answers its window.penny calls
//  - the review dialog   lists modules the AI proposed (with a live preview) and installed ones; install makes a sub-tab
// Every call from a page is checked against the permissions the module declared; a module can only name itself.
const SYMBOL = /^[0-9A-Za-z.-]{1,20}$/;
const PERM_LABEL = {
  'quotes.read': l10n("ui.322bd47565df"),
  'candles.read': l10n("ui.efeba92e473f"),
  'symbols.open': l10n("ui.f32e46ac039b"),
  storage: l10n("ui.7a9ea2dd1ac0")
};
const TAB_PREFIX = 'custom-mod-';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initModuleHost() {
  const frames = new Set(); // {f: iframe, id, perms, preview}; matched by the iframe's CURRENT contentWindow (the window object can change after navigation)
  let summaries = { inbox: [], installed: [] };
  let addons = window.pennyAddons?.items() || [];   // installed add-ons (addons.mjs setAddons)

  const toast = (text, ms = 3200) => {
    let t = document.querySelector('#moduleToast');
    if (!t) { t = document.createElement('div'); t.id = 'moduleToast'; document.body.append(t); }
    t.textContent = String(text ?? '').slice(0, 120); t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), ms);
  };
  async function refresh() {
    const r = await window.tossDesk.modulesList();
    if (r?.ok) summaries = r.data;
    return summaries;
  }
  const permsOf = (id, preview) => (summaries[preview ? 'inbox' : 'installed'].find(m => m.id === id)?.permissions) || [];

  // The page's inline script talks to the host while it is still loading, so the frame is registered BEFORE its address is set.
  function frameFor(id, preview, parent) {
    const owner = parent.ownerDocument;
    const f = owner.createElement('iframe');
    f.className = 'module-frame';
    f.setAttribute('sandbox', 'allow-scripts');
    f.setAttribute('referrerpolicy', 'no-referrer');
    owner.defaultView.addEventListener('message', handleMessage);
    parent.append(f);
    frames.add({ f, id, preview, perms: permsOf(id, preview) });
    f.src = 'penny-module://' + (preview ? 'preview-' : '') + id + '/';
    return f;
  }

  // ---- the bridge: window.penny.* inside the iframe -> app ----
  const need = (ctx, perm) => { if (!ctx.perms.includes(perm)) throw Error(l10n("ui.01e596b235e1") + perm + l10n("ui.a1a2df6a847b")); };
  const symbols = list => {
    if (!Array.isArray(list) || !list.length || list.length > 30 || list.some(s => typeof s !== 'string' || !SYMBOL.test(s))) throw Error(l10n("ui.2d3f3e5a4cc4"));
    return list;
  };
  const store = ctx => p => window.tossDesk[ctx.addon ? 'addonsStorage' : 'modulesStorage'](p);
  const chartNow = () => { try { const w = window.grid?.active?.()?.widget; return w && !w.isDestroyed ? { symbol: w.symbol(), exchange: w.exchange(), interval: w.interval() } : null; } catch { return null; } };
  const handlers = {
    async quotes(ctx, a) { need(ctx, 'quotes.read'); return window.agentBridge.run('get_quotes', { symbols: symbols(a.symbols) }); },
    async candles(ctx, a) {
      need(ctx, 'candles.read');
      if (typeof a.symbol !== 'string' || !SYMBOL.test(a.symbol)) throw Error(l10n("ui.5b82b8d45349"));
      const count = Math.max(1, Math.min(2000, Number(a.count) || 200));
      return window.agentBridge.run('get_candles', { symbol: a.symbol, interval: a.interval === '1m' ? '1m' : '1d', count });
    },
    async openChart(ctx, a) {
      need(ctx, 'symbols.open');
      if (ctx.preview) throw Error(l10n("ui.34c2b3a85c9c"));
      if (typeof a.symbol !== 'string' || !SYMBOL.test(a.symbol)) throw Error(l10n("ui.5b82b8d45349"));
      return window.agentBridge.run('open_chart', { symbol: a.symbol });
    },
    // the chart the user is looking at (null in a panel that was moved to its own window: no chart lives there)
    async chart(ctx) { need(ctx, 'chart.read'); return chartNow(); },
    async 'storage.get'(ctx, a) { need(ctx, 'storage'); const r = await store(ctx)({ id: ctx.id, op: 'get', key: a.key }); if (!r.ok) throw Error(r.error.message); return r.data.value; },
    async 'storage.set'(ctx, a) {
      need(ctx, 'storage');
      if (ctx.preview) throw Error(l10n("ui.54b1b7a08140"));
      const r = await store(ctx)({ id: ctx.id, op: 'set', key: a.key, value: a.value });
      if (!r.ok) throw Error(r.error.message); return true;
    },
    async toast(ctx, a) { toast(a.text); return true; }
  };
  async function handleMessage(e) {
    const ctx = [...frames].find(c => c.f.isConnected && c.f.contentWindow === e.source), d = e.data;
    if (!ctx || !d || d.penny !== 1) return;
    if (ctx.addon && d.pong) { ctx.missed = 0; return; }
    if (ctx.addon && d.fault) { window.pennyAddons?.fault(ctx.id, d.fault); return; }
    if (typeof d.method !== 'string') return;
    const reply = body => { try { e.source.postMessage({ penny: 1, id: d.id, ...body }, '*'); } catch { /* frame is gone */ } };
    const fn = Object.prototype.hasOwnProperty.call(handlers, d.method) ? handlers[d.method] : null;
    if (ctx.addon && tooMany(ctx)) return reply({ ok: false, error: l10n('addons.err.rate') });
    if (!fn) return reply({ ok: false, error: l10n("ui.dd4c2fdd2ec6") + String(d.method).slice(0, 30) });
    try { reply({ ok: true, data: await fn(ctx, d.args || {}) }); } catch (err) { reply({ ok: false, error: String(err?.message || err).slice(0, 200) }); }
  }

  // ---- add-on panels (addons.mjs): same bridge, own permissions, plus a watch on pages that stop answering ----
  const RATE = 40, PING = 4000, MISSED = 3;
  // at most RATE calls a second from one page, so a page that calls in a loop cannot keep the app busy
  function tooMany(ctx) { const now = Date.now(); if (now - ctx.since > 1000) { ctx.since = now; ctx.calls = 0; } return ++ctx.calls > RATE; }
  const themeNow = () => document.documentElement.dataset.style === 'light' ? 'light' : 'dark';
  const post = (ctx, body) => { try { ctx.f.contentWindow?.postMessage({ penny: 1, ...body }, '*'); } catch { /* frame is gone */ } };
  const addonSections = new Map();   // section -> "<add-on>.<panel>"
  function notice(section, text, retry) {
    const box = document.createElement('div'); box.className = 'addon-notice'; box.setAttribute('role', 'status');
    const p = document.createElement('p'); p.textContent = text; box.append(p);
    if (retry) { const b = document.createElement('button'); b.type = 'button'; b.textContent = l10n('addons.reopen'); b.onclick = retry; box.append(b); }
    section.append(box);
  }
  const clearAddon = section => {
    for (const c of [...frames]) if (c.addon && c.section === section) { c.f.remove(); frames.delete(c); }
    for (const n of section.querySelectorAll('.addon-notice')) n.remove();
  };
  function mountAddon(section, ref) {
    section.classList.add('has-module'); addonSections.set(section, ref); clearAddon(section);
    const [id, panel] = String(ref).split('.'), item = addons.find(a => a.id === id);
    if (!item?.ok || !item.enabled || item.blocked || !item.panels.some(p => p.id === panel)) { notice(section, l10n('addons.unavailable')); return; }
    const f = section.ownerDocument.createElement('iframe');
    f.className = 'module-frame'; f.setAttribute('sandbox', 'allow-scripts'); f.setAttribute('referrerpolicy', 'no-referrer');
    f.title = item.panels.find(p => p.id === panel).title;
    section.ownerDocument.defaultView.addEventListener('message', handleMessage);
    const ctx = { f, id, panel, section, addon: true, preview: false, perms: item.permissions, calls: 0, since: 0, missed: 0, started: Date.now(), loaded: false };
    f.addEventListener('load', () => { ctx.loaded = true; ctx.missed = 0; });
    section.append(f); frames.add(ctx);
    // its own site per add-on (mods/addons.rs): a page that hangs does not take the app or another add-on with it
    f.src = 'http://penny-addon.' + id + '.localhost/' + panel + '?theme=' + themeNow() + '&lang=' + language;
  }
  const reloadAddon = id => { for (const [section, ref] of [...addonSections]) if (!section.isConnected) { clearAddon(section); addonSections.delete(section); } else if (id === null || ref.split('.')[0] === id) mountAddon(section, ref); };
  setInterval(() => {
    for (const ctx of [...frames]) {
      if (!ctx.addon) continue;
      if (!ctx.f.isConnected) { frames.delete(ctx); continue; }
      if (!ctx.loaded && Date.now() - ctx.started < 10000) continue;
      if (ctx.missed >= MISSED) {
        const { section, id, panel } = ctx; clearAddon(section); window.pennyAddons?.fault(id, l10n('addons.stopped'));
        notice(section, l10n('addons.stopped'), () => mountAddon(section, id + '.' + panel)); continue;
      }
      ctx.missed++; post(ctx, { ping: 1 });
    }
  }, PING);
  let lastChart = '';
  setInterval(() => {
    const list = [...frames].filter(c => c.addon && c.perms.includes('chart.read')); if (!list.length) return;
    const now = chartNow(), key = JSON.stringify(now); if (key === lastChart) return; lastChart = key;
    if (now) for (const c of list) post(c, { event: 'chart', data: now });
  }, 500);
  new MutationObserver(() => { for (const c of frames) if (c.addon) post(c, { event: 'theme', data: themeNow() }); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-style'] });

  // ---- sub-tab integration (custom-panels.mjs calls this for a tab that has a "module" field) ----
  async function mount(section, id) {
    section.classList.add('has-module');
    await refresh();
    frameFor(id, false, section);
  }

  // ---- review dialog ----
  let dialog = null;
  const tabIdOf = id => TAB_PREFIX + id;
  async function installModule(id) {
    const r = await window.tossDesk.modulesInstall({ id });
    if (!r.ok) throw Error(r.error.message);
    const info = r.data.installed, st = (await window.tossDesk.presentationGet()).data, tabId = tabIdOf(info.id);
    const tab = { id: tabId, title: info.name, content: '', symbols: [], module: info.id };
    const customTabs = [...(st.customTabs || []).filter(t => t.id !== tabId), tab];
    const s = await window.tossDesk.presentationSave({ customTabs, panels: [...new Set([...st.panels, tabId])], panelOrder: [...new Set([...st.panelOrder, tabId])] });
    if (!s.ok) throw Error(s.error.message);
    window.customPanels?.sync?.(); window.customPanels?.select?.(tabId);
    return info;
  }
  async function removeModule(id) {
    const r = await window.tossDesk.modulesRemove({ id });
    if (!r.ok) throw Error(r.error.message);
    const st = (await window.tossDesk.presentationGet()).data, tabId = tabIdOf(id);
    if ((st.customTabs || []).some(t => t.id === tabId)) {
      await window.tossDesk.presentationSave({ customTabs: st.customTabs.filter(t => t.id !== tabId), panels: st.panels.filter(v => v !== tabId), panelOrder: st.panelOrder.filter(v => v !== tabId) });
      window.customPanels?.sync?.();
    }
  }
  const permList = perms => perms.length ? perms.map(p => '<li>' + esc(PERM_LABEL[p] || p) + '</li>').join('') : `<li>${l10n("ui.539afdc735ed")}</li>`;
  async function draw() {
    await refresh();
    const box = dialog.querySelector('.mr-body');
    for (const c of [...frames]) if (!c.f.isConnected) frames.delete(c);
    const inbox = summaries.inbox, installed = summaries.installed;
    box.innerHTML =
      `<h4>${l10n("ui.94c3e4765c37")} <small>${l10n("ui.2edb989da186")}</small></h4>` +
      (inbox.length ? inbox.map(m => m.error ? '<p class="mr-bad">' + esc(m.id) + ` ${l10n("ui.311fdb293fce")}</p>` :
        '<article class="mr-card" data-id="' + esc(m.id) + '"><header><b>' + esc(m.name) + '</b> <small>v' + esc(m.version) + '</small></header>' +
        (m.description ? '<p>' + esc(m.description) + '</p>' : '') + '<ul class="mr-perms">' + permList(m.permissions) + '</ul>' +
        `<div class="mr-preview"></div><div class="mr-row"><button type="button" data-act="discard">${l10n("ui.6db5f96bd1eb")}</button><button type="button" class="primary" data-act="install">${l10n("ui.d563c2cec55c")}</button></div></article>`).join('')
        : `<p class="mr-empty">${l10n("ui.d84ac150697a")}</p>`) +
      `<h4>${l10n("ui.9ca5ef0c9e72")}</h4>` +
      (installed.length ? installed.map(m => m.error ? '' : '<div class="mr-line" data-id="' + esc(m.id) + '"><span><b>' + esc(m.name) + '</b> <small>v' + esc(m.version) + `</small></span><button type="button" data-act="remove">${l10n("ui.fc81e222b97c")}</button></div>`).join('') : `<p class="mr-empty">${l10n("ui.d076293feb73")}</p>`);
    for (const card of box.querySelectorAll('.mr-card')) frameFor(card.dataset.id, true, card.querySelector('.mr-preview'));
  }
  function openReview() {
    if (!dialog) {
      dialog = document.createElement('dialog'); dialog.id = 'moduleReview';
      dialog.innerHTML = `<div class="mr-head"><strong>${l10n("ui.037cb45d7c4a")}</strong><button type="button" class="mr-close" aria-label="${l10n("ui.94b7dba15907")}">×</button></div><p class="mr-note">${l10n("ui.308701a54df4")}</p><div class="mr-body"></div>`;
      document.body.append(dialog);
      dialog.querySelector('.mr-close').onclick = () => dialog.close();
      dialog.addEventListener('click', async e => {
        const b = e.target.closest('button[data-act]');
        if (!b) return;
        const id = b.closest('[data-id]')?.dataset.id;
        b.disabled = true;
        try {
          if (b.dataset.act === 'install') { const info = await installModule(id); toast(l10n("ui.89d9b75528ab") + info.name); }
          else if (b.dataset.act === 'discard') await window.tossDesk.modulesDiscard({ id });
          else if (b.dataset.act === 'remove') { if (!dialog.ownerDocument.defaultView.confirm(l10n("ui.2d1ceff0eb0d"))) { b.disabled = false; return; } await removeModule(id); }
        } catch (err) { toast(err.message, 5000); }
        await draw();
      });
    }
    dialog.showModal();   // 3.2.11: also when already open: brings a minimized window back
    void draw();
  }
  // the AI just proposed one: open the review right away
  const notify = () => { openReview(); };

  window.pennyModules = { mount, mountAddon, reloadAddon, setAddons: list => { addons = list; }, refresh, openReview, notify, install: installModule, remove: removeModule, list: () => structuredClone(summaries) };
  return window.pennyModules;
}
