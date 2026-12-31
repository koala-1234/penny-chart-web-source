import {t as l10n} from "./i18n.mjs";
// "사진찍기": save (Alt+S) or copy (Alt+Shift+S) the selected chart exactly as it looks on screen.
// Shift while pressing the toolbar button captures the whole chart area (every visible chart) instead of the selected one.
// The pixels come from the window itself (chart-capture.cjs), so legends, notes, the score badge and drawings are included.
const $ = s => document.querySelector(s);

function toast(text, action) {
  const st = $('#status'); if (st) st.textContent = text;     // the status bar keeps the last result too
  let t = $('#captureToast');
  if (!t) { t = document.createElement('div'); t.id = 'captureToast'; document.body.append(t); }
  t.replaceChildren();
  const span = document.createElement('span'); span.textContent = text; t.append(span);
  if (action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = action.label; b.onclick = () => { action.run(); t.classList.remove('on'); }; t.append(b); }
  t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), action ? 7000 : 3600);
}

// Capture range, chosen in the camera menu and shared by pictures and recordings ('desktop.camera.scope'):
//   chart  - the selected chart with its legend, price axis, time axis and indicator panes (the default)
//   window - the whole Penny Chart window: head tabs, toolbars, bookmarks, every chart, side panels and the status bar
// Shift while clicking takes the whole window for one shot.
export const SCOPES = ['chart', 'window'];
export function captureScope() { try { return localStorage.getItem('desktop.camera.scope') === 'window' ? 'window' : 'chart'; } catch { return 'chart'; } }
export function setCaptureScope(v) { if (!SCOPES.includes(v)) return; try { localStorage.setItem('desktop.camera.scope', v); } catch {} window.dispatchEvent(new Event('camera:mode')); }

function target(scope = captureScope()) {
  if (scope === true || scope === 'window') return document.documentElement;   // old callers passed "whole"
  if(window.desktopWindow?.panelOnly||location.pathname.endsWith('tool-panel.html'))return document.body;
  const grid = window.grid, area = document.querySelector('[data-region="chart-grid"]') || $('#terminal');
  return (grid?.active && grid.active()?.element) || area;
}

function nameOf() {
  try { const w = window.grid.active().widget; return String(w.symbol()) + '-' + String(w.interval()); } catch { return 'chart'; }
}

async function run(kind, scope) {
  if (!window.tossDesk?.captureChart) { toast(l10n("ui.5bcb474fcbc9")); return; }
  const el = target(scope);
  const r = el === document.documentElement ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : el?.getBoundingClientRect();
  if (!r || r.width < 8 || r.height < 8) { toast(l10n("ui.d36745ad2bbf")); return; }
  // toasts are always hidden; the floating AI panel only for a chart shot (it is part of the picture of the whole program)
  document.body.classList.add('capturing'); document.body.classList.toggle('capturing-window', el === document.documentElement);
  try {
    // two frames so the hidden overlays are really gone before the pixels are read
    // (frames stop while the window is fully covered, so this waits at most a moment instead of forever)
    await Promise.race([new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res))), new Promise(res => setTimeout(res, 250))]);
    const res = await window.tossDesk.captureChart({ kind, rect: { x: r.left, y: r.top, width: r.width, height: r.height }, whole: el === document.documentElement, name: nameOf() });
    if (!res?.ok) { toast(l10n("ui.344c3dcf3c57") + (res?.error?.message || l10n("ui.5e9f6b8027f2"))); return; }
    if (kind === 'copy') toast(l10n("ui.59abf36465fd"));
    else toast(l10n("ui.b7eec8509190"), { label: l10n("ui.eb8f6b72ef36"), run: () => window.tossDesk.revealCapture({ file: res.data.file }) });
  } catch (e) {
    toast(l10n("ui.344c3dcf3c57") + (e?.message || e));
  } finally {
    document.body.classList.remove('capturing', 'capturing-window');
  }
}

export function initChartCapture() {
  window.chartCapture = {
    save: (e) => run('save', e?.shiftKey ? 'window' : captureScope()),
    copy: (e) => run('copy', e?.shiftKey ? 'window' : captureScope()),
    get scope() { return captureScope(); }, setScope: setCaptureScope,
    target, name: nameOf   // screen-record.mjs records the same area
  };
}
