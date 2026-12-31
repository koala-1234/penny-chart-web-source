import {t as l10n} from "./i18n.mjs";
// First-run welcome walkthrough.
//   1) welcome  2) connect a broker + Alpaca (prices, history)  3) AI login (Claude Code / Codex)  4) alerts (Discord, phone)
// Shown once; the "?" button in the header opens it again.
import { call } from './toss-feed.mjs';
import { keyGuideStep, keyStatus, mountKeyGuideButton } from './key-guide.mjs';

const KEY = 'desktop.welcome.v1';
const $ = s => document.querySelector(s);
const seen = () => { try { return localStorage.getItem(KEY) === 'done'; } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(KEY, 'done'); } catch { /* storage may be blocked */ } };

// Chart tour. `target` lists CSS selectors: the first one that is on screen is ringed (every one of them when `all` is set).
const CHART_STEPS = [
  { name: l10n("ui.b9a99e85b11e"), target: [l10n("ui.9e9edf2f79f4")], text: l10n("ui.b1808c74a502") },
  { name: l10n("ui.c2cf7996cbae"), target: ['[data-shelf-action^="interval_"]', l10n("ui.725b7c3ea647")], text: l10n("ui.aa8a28a9b962") },
  { name: l10n("ui.2a1bedd82e73"), target: [l10n("ui.e17c7c162515"), l10n("ui.6f1b09b7d030")], text: l10n("ui.2c036b448b08") },
  { name: l10n("ui.0628fd7c0e7e"), target: ['.oac-rail', '#shelf-left'], text: l10n("ui.3f7d51ab8360") },
  { name: l10n("ui.890f8393ef01"), target: ['[data-region="chart-grid"]'], center: true, text: l10n("ui.77997bfa426c") },
  { name: l10n("ui.be327d99781f"), target: ['[data-region="side-panel"]'], center: true, text: l10n("ui.6b0510a6451a") },
  { name: l10n("ui.9d63d19ebc8b"), target: ['#fixedAi', '#fixedAiChat'], all: true, text: l10n("ui.d1761db33f24") },
  { name: l10n("ui.f9a9fbdeb314"), target: ['[data-shelf-action=screener]', '[data-shelf-action=folder]'], text: l10n("ui.79fdcc103652") },
  { name: l10n("ui.e62a8e642e4a"), target: ['#setupBadge', '#fixedSetup'], text: l10n("ui.d3674aca3cd6") },
  { name: l10n("ui.575333a98e46"), target: ['#hideToBackground'], text: l10n("ui.643c264f83c7") }
];

export function initWelcomeTour() {
  let overlay = null, step = 0, waitingReturn = false;
  const status = { broker: null, alpaca: null, ai: null, discord: null, fmp: null, sec: null, dart: null };

  async function refresh() {
    try {
      const [s, b] = await Promise.all([call('getSettings'), call('getBrokers')]);
      status.broker = Boolean((s?.hasClientSecret && !s.mockMode) || b?.providers?.some(p => p.configured));
    } catch { status.broker = null; }
    try { const a = await call('alpacaStatus'); status.alpaca = Boolean(a?.configured); } catch { status.alpaca = null; }
    try { const a = await call('aiStatus'); status.ai = a?.claudeAuth?.state === 'authenticated' || a?.codexAuth?.state === 'authenticated' || Boolean(a?.grok?.connected); } catch { status.ai = null; }
    { const k = await keyStatus(call); status.fmp = k.fmp; status.sec = k.sec; status.dart = k.dart; }
    try { const d = await call('discordStatus'); status.discord = Boolean(d?.configured); } catch { status.discord = null; }
    paint();
  }
  const badge = v => v === null ? '' : '<span class="wt-badge ' + (v ? 'on' : 'off') + '">' + (v ? l10n("ui.ca3372f3bce7") : l10n("ui.a9be38fe8894")) + '</span>';

  const steps = [
    () => ({
      title: l10n("ui.9867627460ff"),
      body:
        '<div class="wt-hero"><img src="./assets/penny.png" alt=""></div>' +
        `<p class="wt-lead">${l10n("ui.3ab1eb6be3de")}</p>` +
        `<ol class="wt-list"><li><b>${l10n("ui.dd42ab9cc2e3")}</b> ${l10n("ui.3fe1ae02b7a3")}</li><li><b>AI</b> ${l10n("ui.6008cec9e7e9")}</li><li><b>${l10n("ui.e29d147ed582")}</b> ${l10n("ui.8602d89202bd")}</li></ol>` +
        `<p class="wt-sub">${l10n("ui.335445137bba")}</p>`
    }),
    () => keyGuideStep(status),
    () => ({
      title: l10n("ui.06a3c6ca2111"),
      body:
        '<div class="wt-card"><div class="wt-card-head"><b>Claude Code · Codex</b>' + badge(status.ai) + `</div><p>${l10n("ui.2ab3a97fa5aa")}</p></div>` +
        `<button type="button" class="wt-go" data-go="models">${l10n("ui.850c5a9149c9")}</button>`
    }),
    () => ({
      title: l10n("ui.a3701af79d76"),
      body:
        `<div class="wt-card"><div class="wt-card-head"><b>${l10n("ui.c72a4b423b4c")}</b>` + badge(status.discord) + `</div><p>${l10n("ui.8e43ec885483")}</p></div>` +
        `<ol class="wt-list"><li>${l10n("ui.8f0b833cf0fe")}</li><li>${l10n("ui.15c171afcad7")}</li><li>${l10n("ui.e42b80364375")}</li></ol>` +
        `<p class="wt-sub">${l10n("ui.35b17f6a9e62")}</p>` +
        `<button type="button" class="wt-go" data-go="system">${l10n("ui.bae9a79fc745")}</button>`
    }),
    ...CHART_STEPS.map((c, i) => () => ({
      title: l10n("ui.70e0a35f7813") + (i + 1) + '/' + CHART_STEPS.length + ' · ' + c.name,
      body: '<p class="wt-lead">' + c.text + '</p>',
      spot: c
    }))
  ];

  // union of every element that matches the step's selectors
  function rectOf(selectors, all) {
    let r = null;
    for (const sel of selectors) {
      if (r && !all) break;
      for (const el of document.querySelectorAll(sel)) {
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        r = r ? { left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom) } : { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
      }
    }
    return r && { ...r, width: r.right - r.left, height: r.bottom - r.top };
  }

  function place() {
    const card = overlay.querySelector('.wt-card-main'), ring = overlay.querySelector('.wt-ring');
    const s = steps[step]();
    const r = s.spot ? rectOf(s.spot.target, s.spot.all) : null;
    overlay.classList.toggle('spot', !!r);
    if (!r) { ring.hidden = true; card.style.left = card.style.top = ''; card.classList.remove('placed'); return; }
    const pad = 6;
    ring.hidden = false;
    Object.assign(ring.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    card.classList.add('placed');
    const w = card.offsetWidth, h = card.offsetHeight, vw = innerWidth, vh = innerHeight;
    let x, y;
    if (s.spot.center || r.height > vh * 0.5 || r.width > vw * 0.5) {
      x = r.left + (r.width - w) / 2; y = r.top + (r.height - h) / 2;
    } else {
      x = r.left + r.width / 2 - w / 2;
      y = r.bottom + 18 + h <= vh ? r.bottom + 18 : r.top - 18 - h;
    }
    card.style.left = Math.max(12, Math.min(vw - w - 12, x)) + 'px';
    card.style.top = Math.max(12, Math.min(vh - h - 12, y)) + 'px';
  }

  function paint() {
    if (!overlay) return;
    const s = steps[step]();
    overlay.classList.toggle('wide', !!s.wide);
    overlay.querySelector('.wt-title').textContent = s.title;
    overlay.querySelector('.wt-body').innerHTML = s.body;
    const bar = overlay.querySelector('.wt-bar');
    bar.style.width = ((step + 1) / steps.length * 100) + '%';
    overlay.querySelector('[data-nav="prev"]').hidden = step === 0;
    overlay.querySelector('[data-nav="next"]').textContent = step === steps.length - 1 ? l10n("ui.389b82de7bd6") : l10n("ui.854c76f3bcc6");
    place();
  }
  function close() {
    markSeen();
    removeEventListener('resize', place);
    overlay?.remove();
    overlay = null;
  }
  function open(at = 0) {
    if (overlay) return;
    step = Math.max(0, Math.min(steps.length - 1, at));
    overlay = document.createElement('div');
    overlay.id = 'welcomeTour';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML =
      '<div class="wt-ring" hidden></div>' +
      '<div class="wt-card-main">' +
        `<button type="button" class="wt-skip" data-nav="skip" aria-label="${l10n("ui.76bb07ecef0f")}">${l10n("ui.88130ab9ba71")}</button>` +
        '<h2 class="wt-title"></h2><div class="wt-body"></div>' +
        `<div class="wt-foot"><div class="wt-progress"><i class="wt-bar"></i></div><div class="wt-btns"><button type="button" data-nav="prev">${l10n("ui.dc03452ea52e")}</button><button type="button" class="primary" data-nav="next">${l10n("ui.854c76f3bcc6")}</button></div></div>` +
      '</div>';
    overlay.addEventListener('click', e => {
      const nav = e.target.closest('[data-nav]')?.dataset.nav;
      const go = e.target.closest('[data-go]')?.dataset.go;
      if (nav === 'skip') close();
      else if (nav === 'prev') { step = Math.max(0, step - 1); paint(); }
      else if (nav === 'next') { if (step >= steps.length - 1) close(); else { step++; paint(); } }
      else if (go) {
        waitingReturn = true;
        overlay.hidden = true;
        if (go === 'connections') $('#openConnect')?.click();
        else window.optionsTabs?.open(go);
      }
    });
    overlay.addEventListener('keydown', e => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') overlay.querySelector('[data-nav="next"]').click();
      else if (e.key === 'ArrowLeft' && step > 0) overlay.querySelector('[data-nav="prev"]').click();
    });
    document.body.append(overlay);
    addEventListener('resize', place);
    paint();
    void refresh();
    overlay.querySelector('[data-nav="next"]').focus();
  }

  // coming back from the settings window: show the walkthrough again with fresh connection badges
  document.addEventListener('close', e => {
    if (waitingReturn && e.target?.tagName === 'DIALOG' && overlay) { waitingReturn = false; overlay.hidden = false; void refresh(); }
  }, true);

  // header "?" button
  const dock = () => {
    const host = $('#workspaceHeader');
    if (!host) return;
    let b = $('#openWelcome');
    if (!b) {
      b = document.createElement('button');
      b.id = 'openWelcome'; b.type = 'button'; b.className = 'large';
      b.title = l10n("ui.63881a6e0781"); b.setAttribute('aria-label', l10n("ui.da26f1bb1447"));
      b.textContent = '?';
      b.title = l10n("ui.4c2a442be40c"); b.setAttribute('aria-label', l10n("ui.4c2a442be40c"));
      b.onclick = () => window.tossDesk.openAnalysis({kind:'help'});
    }
    const bg = $('#hideToBackground');
    if (bg && b.nextElementSibling !== bg) host.insertBefore(b, bg);
    else if (!bg && !b.isConnected) host.append(b);
  };
  setInterval(dock, 800); dock();

  window.welcomeTour = { open, steps: () => steps.length };
  mountKeyGuideButton(open);
  if (!seen() && !window.tossDesk?.testMode && localStorage.getItem('penny.ui.setup.v1')==='1') setTimeout(() => { if (!seen()) open(0); }, 2200);
}

