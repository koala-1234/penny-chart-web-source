// Every option / settings window of the app becomes a real OS window (movable anywhere, also outside the main window, always on top).
//   · the app's own <dialog>s: HTMLDialogElement.prototype.show() is wrapped, so every dialog.show() / showModal() pops it out
//   · the chart engine's centred dialogs (.oac-dialog: indicator picker, indicator / drawing / chart settings, ...): a MutationObserver
//     pops each one out the moment it is inserted
// The node itself is moved into the popup document (listeners and references keep working). Lookups through `document` fall back to
// the popup documents. If a popup cannot be opened the dialog simply stays inline, as before. Anchored pop-overs (.oac-pop, menus) stay.
import {anchorIndicatorDropdown} from './indicator-dropdown.mjs';
import {tidyAlertEditor} from './draw-alerts.mjs';
import {t as l10n,style as uiStyle} from './i18n.mjs';
import {lightCss} from './light-transform.mjs';
const STYLE = `html,body{height:100%;margin:0;overflow:hidden;background:#191919;color:#e2e2e2}
.popout-bar{position:fixed;top:0;left:0;right:0;height:32px;z-index:2147483000;display:flex;align-items:center;padding:0 150px 0 12px;box-sizing:border-box;background:#191919;border-bottom:1px solid #262626;color:#9d9d9d;font:600 12px system-ui,'Segoe UI',sans-serif;-webkit-app-region:drag;user-select:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
[data-popout]{position:fixed!important;inset:0!important;transform:none!important;translate:none!important;width:100vw!important;max-width:none!important;height:100vh!important;max-height:none!important;margin:0!important;border-radius:0!important;box-shadow:none!important;border:0!important;box-sizing:border-box!important;overflow:auto!important}
[data-popout-root]{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;min-width:0!important;margin:0!important;padding:0!important;transform:none!important;border:0!important;overflow:hidden!important;background:transparent!important}
dialog[data-popout]:not([open]){display:none!important}
#optionsDialog[data-popout]{overflow:hidden!important}
#optionsDialog[data-popout]{display:flex!important;flex-direction:column;min-width:0!important;min-height:0!important}
#optionsDialog[data-popout]:not([open]){display:none!important}
#optionsDialog[data-popout]>.hd-head{flex:none}
#optionsDialog[data-popout] .options-layout{flex:1;min-height:0!important;height:auto!important;overflow:hidden}
#optionsDialog[data-popout] .options-move-grip{display:none!important}
[data-popout] .hd-head{cursor:default!important}
/* 3.2.45: one head row for every popup window (app dialogs .hd-head, chart dialogs .oac-dialog__head, the info dock header):
   the same dark band, title size and bordered × close; the band moves the frameless window */
.pp-head{-webkit-app-region:drag!important;display:flex!important;align-items:center!important;gap:8px;box-sizing:border-box!important;min-height:48px!important;padding:8px 150px 8px 16px!important;background:#1f1f1f!important;border-bottom:1px solid #333!important;border-radius:0!important;cursor:default!important}
.pp-head :is(h2,h3,.oac-dialog__title){font-size:16px!important;font-weight:650!important;margin:0!important;color:#ececec!important}
.pp-x{margin-left:auto!important;flex:none!important;width:30px!important;height:30px!important;min-width:30px!important;min-height:30px!important;padding:0!important;display:grid!important;place-items:center!important;border:1px solid #3e3e3e!important;border-radius:7px!important;background:transparent!important;color:#c8c8c8!important;font:400 17px/1 system-ui,'Segoe UI',sans-serif!important;cursor:pointer!important}
.pp-x:hover{background:#2a2a2a!important;color:#fff!important}
.pp-head :is(button,a,input,select,textarea,label,[role=button],[role=tab],[tabindex]){-webkit-app-region:no-drag!important}
body::after{content:'';position:fixed;inset:0;border:1px solid #3a3a3a;pointer-events:none;z-index:2147483647}
/* 4.0.16 (user): minimize / maximize / close side by side in every popup window, the same buttons as the main window's (rust-host/shim.js
   #pennyCaption). The head's own × stays in the page for the close logic, unseen. */
.pp-head>.pp-x{display:none!important}
#pennyPopCaption{position:fixed;top:0;right:0;height:47px;z-index:2147483646;display:flex;-webkit-app-region:no-drag;user-select:none;color:#c1c1c1}
#pennyPopCaption.is-bar{height:31px}
#pennyPopCaption button{all:unset;box-sizing:border-box;width:46px;height:100%;display:flex;align-items:center;justify-content:center;color:inherit!important;background:transparent!important;cursor:default;-webkit-app-region:no-drag}
#pennyPopCaption button:hover{background:rgba(255,255,255,.12)!important}
#pennyPopCaption button:focus-visible{outline:2px solid #8ab4f8;outline-offset:-3px}
#pennyPopCaption button[data-op=close]:hover{background:#c42b1c!important;color:#fff!important}
html[data-style=light] #pennyPopCaption{color:#524e43}
html[data-style=light] #pennyPopCaption button:not([data-op=close]):hover{background:rgba(38,35,29,.1)!important}
`;
const wins = new Map();   // node -> {win, poll, sync, done}
let seq = 0, installed = false;
const popupDocs = () => [...wins.values()].map(e => e.win).filter(w => w && !w.closed).map(w => w.document);

function patchDocument() {
  const q = document.querySelector.bind(document), qa = document.querySelectorAll.bind(document), g = document.getElementById.bind(document);
  document.querySelector = s => { const r = q(s); if (r) return r; for (const d of popupDocs()) { const x = d.querySelector(s); if (x) return x; } return null; };
  document.getElementById = id => { const r = g(id); if (r) return r; for (const d of popupDocs()) { const x = d.getElementById(id); if (x) return x; } return null; };
  document.querySelectorAll = s => { const a = [...qa(s)]; for (const d of popupDocs()) a.push(...d.querySelectorAll(s)); return a; };
}
// the chart information dock (자료 / 객체) has no head: its window is named after the open tab, not the first section heading
const titleOf = node => (node.classList.contains('oac-panel-dock') ? node.querySelector("[role=tab][aria-selected=true],.oac-btn[aria-pressed=true]")?.textContent : node.querySelector('.oac-dialog__title,.hd-head h2,.wm-head strong,.ud-head strong,h2,h3')?.textContent || '')?.trim() || 'Penny Chart';
const HEADS = '.hd-head,.oac-dialog__head,.oac-panel-dock__header,.wm-head,.ud-head';
// 3.2.45: the popup's head row gets one look (.pp-head) and its close button, whether it read 닫기, × or an icon, becomes the same ×.
// A head inside a padded dialog is pulled out to the window edges so every window starts with the same band.
function unifyHead(node) {
  const head = node.querySelector(HEADS); if (!head) return;
  head.classList.add('pp-head');
  (node.ownerDocument.defaultView || window).setTimeout(() => pullHead(node, head), 80);   // measured once the window's styles are in
  const x = head.querySelector('.hd-x,.oac-panel-dock__close') || [...head.querySelectorAll('button')].find(b => /^(×|✕|x|close|닫기)$/i.test(b.textContent.trim()) || /close|닫기/i.test(b.getAttribute('aria-label') || ''));
  if (!x) return;
  x.classList.add('pp-x'); x.textContent = '×'; x.setAttribute('aria-label', l10n('ui.94b7dba15907')); x.title = l10n('ui.94b7dba15907');
  if (x.parentElement !== head) head.append(x);
}
function pullHead(node, head) {
  const n = node.getBoundingClientRect(), h = head.getBoundingClientRect(), top = h.top - n.top - node.clientTop, left = h.left - n.left - node.clientLeft, right = n.right - h.right - (node.offsetWidth - node.clientWidth - node.clientLeft);
  if (top > 0.5 || left > 0.5 || right > 0.5) { const cs = getComputedStyle(head), m = p => parseFloat(cs[p]) || 0; head.style.setProperty('margin', `${m('marginTop') - top}px ${m('marginRight') - right}px 12px ${m('marginLeft') - left}px`, 'important'); }
}
function closeButtonOf(node) {
  return node.querySelector('.pp-x,.oac-dialog__head button[aria-label*="lose" i],.oac-dialog__head button[aria-label*="닫기"],.oac-dialog__close,.oac-panel-dock__close')
    || [...node.querySelectorAll('button')].find(b => /^(×|✕|x|close|닫기)$/i.test(b.textContent.trim()) || /close|닫기/i.test(b.getAttribute('aria-label') || ''));
}
// 4.0.16 (user): the window buttons. They live beside the dialog, not in it, so a head the page draws again keeps them.
// `__pennyWin` comes from the host's pop-up script (options_popup.rs), a moment after window.open returns; the Electron edition has no such
// call, so only the close button shows there.
const CAP_ICON = {
  minimize: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 5h10" stroke="currentColor"/></svg>',
  maximize: '<svg width="10" height="10" viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" fill="none" stroke="currentColor"/></svg>',
  restore: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M2.5 2.5v-2h7v7h-2M.5 2.5h7v7h-7z" fill="none" stroke="currentColor"/></svg>',
  close: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 0l10 10M10 0L0 10" stroke="currentColor" fill="none"/></svg>'
};
function addCaption(node, win, bar) {
  const d = win.document, box = d.createElement('div'), op = name => win.__pennyWin?.(name), name = k => l10n('popout.win.' + k);
  box.id = 'pennyPopCaption'; box.classList.toggle('is-bar', bar);
  const button = (kind, run) => { const b = d.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.dataset.op = kind; b.innerHTML = CAP_ICON[kind]; b.title = name(kind); b.setAttribute('aria-label', name(kind)); b.onclick = run; box.append(b); return b; };
  if (window.__pennyOpenWrapped) {
    button('minimize', () => op('minimize'));
    const max = button('maximize', () => op('toggleMaximize'));
    const sync = async () => { const on = await op('isMaximized') === true, kind = on ? 'restore' : 'maximize'; max.innerHTML = CAP_ICON[kind]; max.title = name(kind); max.setAttribute('aria-label', name(kind)); };
    win.addEventListener('resize', () => void sync());
  }
  button('close', () => { const x = bar ? null : closeButtonOf(node); if (x) x.click(); else win.close(); });
  d.body.append(box);
}
function mirrorRoot(win) {
  const copy = (from, to) => {
    to.className = from.className; to.setAttribute('style', from.getAttribute('style') || '');
    for (const a of [...to.attributes]) if (a.name.startsWith('data-') && !from.hasAttribute(a.name)) to.removeAttribute(a.name);
    for (const a of from.attributes) if (a.name.startsWith('data-')) to.setAttribute(a.name, a.value);
  };
  const run = () => { if (win.closed) return; copy(document.documentElement, win.document.documentElement); copy(document.body, win.document.body); };
  run(); const mo = new MutationObserver(run), o = { attributes: true }; mo.observe(document.documentElement, o); mo.observe(document.body, o); return mo;
}
// The alert editor opens inside the alert list window (list on top, form below) instead of a second window.
// Opened from elsewhere (chart menu, drawing), the list is opened first so both always show together.
const alertListEntry = () => [...wins].find(([n, e]) => !e.done && !e.win.closed && n.classList?.contains('oac-alerts'));
function mergeAlertEditor(editor) {
  let found = alertListEntry();
  if (!found) {
    const widget = window.grid?.cells?.().map(c => c.widget).find(w => w?.root?.contains(editor));
    if (!widget?.openAlerts) return false;
    widget.openAlerts();
    const list = [...document.querySelectorAll('.oac-alerts')].find(n => n.ownerDocument === document && !n.__pop);
    if (!list || !popOut(list)) return false;
    found = alertListEntry();
    if (!found) return false;
  }
  const [list, entry] = found, d = entry.win.document;
  list.querySelector(':scope > .oac-alert-editor')?.querySelector('.oac-dialog__head button')?.click();   // one form at a time
  editor.__pop = true; editor.setAttribute('data-merged', '');
  list.querySelector(':scope > .oac-dialog__foot').before(d.adoptNode(editor));
  const ex = editor.querySelector('.oac-dialog__head button'); if (ex) { ex.classList.add('pp-x'); ex.textContent = '×'; }   // 3.2.45: the form's close looks like the window's
  // Fit the window to list + form with no empty band: widen first (the form is two columns from 700px), then measure the height.
  const w = entry.win, frame = () => w.outerHeight - w.innerHeight;
  const content = x => [...x.children].reduce((s, y) => s + y.offsetHeight, 0) + 24;   // the stretched body: its rows plus padding and gaps
  const need = () => [...list.children].reduce((h, c) => h + (c === editor ? [...editor.children].reduce((s, x) => s + (x.classList.contains('oac-dialog__body') ? content(x) : x.offsetHeight), 0) : c.offsetHeight), 0);
  try { if (w.outerWidth < 700) w.resizeTo(700, w.outerHeight); } catch { /* fixed size */ }
  w.setTimeout(() => { try { w.resizeTo(w.outerWidth, Math.min(w.screen.availHeight - 40, need() + frame() + 36)); } catch { /* fixed size */ } }, 120);
  w.focus(); (editor.querySelector('select,input:not([type=hidden])') || editor).focus?.();
  return true;
}
function finish(node, userClosed) {
  const e = wins.get(node); if (!e || e.done) return;
  if (userClosed) node.querySelector?.(':scope > .oac-alert-editor')?.querySelector('.oac-dialog__head button')?.click();   // closing the list closes its form
  e.done = true; clearInterval(e.poll); e.sync.disconnect(); wins.delete(node);
  if (node.localName === 'dialog') {
    if (node.ownerDocument !== document) document.body.append(node);
    if (node.open) node.close();
  } else if (node.isConnected && node.ownerDocument !== document && userClosed) {   // the user closed the window: let the engine close its own dialog
    const b = closeButtonOf(node);
    if (b) b.click();
    else { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); if (node.isConnected) node.remove(); }
  }
  delete node.__pop; node.removeAttribute('data-popout');   // back in the main page: let the inline fallback styles apply again
  try { if (!e.win.closed) e.win.close(); } catch { /* already gone */ }
}
const kindOf = node => {
  if (node.id) return 'id:' + node.id;
  if (node.classList.contains('oac-pick')) return 'indicator-picker';
  const t = titleOf(node);
  return /\bsettings$/i.test(t) && !/^chart\b/i.test(t) ? 'indicator-settings:' + t : 'title:' + t;
};
const discard = node => {   // throw away the freshly opened duplicate
  if (node.localName === 'dialog') { try { node.close(); } catch { /* ignore */ } return; }
  const b = closeButtonOf(node); if (b) b.click(); else node.remove();
};
export function focusPopout(node){const entry=wins.get(node);if(!entry||entry.done||entry.win.closed)return false;entry.win.focus();window.tossDesk?.focusPopup?.(entry.name);return true;}
export function popOut(node) {
  if (!node || node.__pop || node.ownerDocument !== document) return false;
  if(node.classList.contains('oac-pick')){anchorIndicatorDropdown(node);return true;}
  if(node.classList.contains('tag-dialog'))return false;
  if(node.id==='symbolSearchDialog')return false;   // 3.2.94: symbol search drops down under the search box in the main window   // the bookmark right-click tag picker opens where it was clicked
  if (node.classList.contains('oac-alert-editor')) tidyAlertEditor(node);   // common rows first, the rest behind '자세히'
  if (node.classList.contains('oac-alert-editor') && mergeAlertEditor(node)) return true;
  const kind = kindOf(node), isInd = k => k === 'indicator-picker' || k.startsWith('indicator-settings:');
  for (const [other, e] of [...wins]) {
    if (other === node || e.done) continue;
    const ok = kindOf(other);
    if (ok === kind) { if (!focusPopout(other)) try { e.win.focus(); } catch { /* ignore */ } discard(node); return true; }   // already open: bring it forward (3.2.11: also out of the taskbar when minimized)
    if (isInd(kind) && isInd(ok)) finish(other, true);                                              // picker <-> indicator settings: only one
  }
  const isOptions = node.id === 'optionsDialog', isIndicatorSettings=node.classList.contains('oac-indset'), r = node.getBoundingClientRect();
  const w = isOptions ? 1100 : isIndicatorSettings ? 960 : Math.round(Math.min(1100, Math.max(460, r.width + 40))), h = isOptions ? 820 : isIndicatorSettings ? 800 : Math.round(Math.min(820, Math.max(320, r.height + 60)));
  let win = null;
  const popupName='pennyPopup'+(++seq);
  try { win = window.open('', popupName, `popup=yes,width=${w},height=${h},minWidth=${isOptions?740:isIndicatorSettings?420:460},minHeight=${isOptions?540:340}`); } catch { win = null; }
  if (!win) return false;
  const d = win.document; d.open(); d.write('<!doctype html><html lang="ko"><head><meta charset="utf-8"><title></title></head><body></body></html>'); d.close();
  d.title = isOptions ? l10n('popout.options') : titleOf(node);
  const addCss = css => { const st = d.createElement('style'); st.textContent = css; d.head.append(st); };
  for (const sheet of [...document.styleSheets]) {
    const n = sheet.ownerNode;
    if (n && n.tagName === 'LINK') { const c = d.importNode(n, true); c.href = n.href; d.head.append(c); continue; }
    try { addCss([...sheet.cssRules].map(x => x.cssText).join(' ')); }
    catch { if (n) d.head.append(d.importNode(n, true)); }
  }
  for (const sheet of [...(document.adoptedStyleSheets || [])]) { try { addCss([...sheet.cssRules].map(x => x.cssText).join(' ')); } catch { /* ignore */ } }
  const extra = d.createElement('style'); extra.textContent = STYLE; d.head.append(extra);
  // 3.2.107: in the light style the popup's own head band, close button and form controls follow it too (they stayed dark: #1f1f1f band,
  // dark checkboxes); the page's sheets above already carry their light versions
  if (uiStyle === 'light') { const lc = lightCss(STYLE); if (lc) addCss(lc); d.documentElement.dataset.style = 'light'; d.documentElement.style.colorScheme = 'light'; d.body.classList.add('light'); }
  // 3.2.45: the window is frameless. Its own head row moves it; a dialog without one gets a thin bar (title, ×) to hold and close.
  const bare = !node.querySelector(HEADS);
  if (bare) { const bar = d.createElement('div'), t = d.createElement('span'); bar.className = 'popout-bar'; t.textContent = d.title; bar.append(t); d.body.append(bar); addCss('[data-popout],[data-popout-root]{top:32px!important;height:calc(100vh - 32px)!important}'); }
  const entry = { win, name:popupName, poll: 0, sync: mirrorRoot(win), done: false }; wins.set(node, entry); node.__pop = true; node.setAttribute('data-popout', '');
  let mount = d.body;
  if (node.localName !== 'dialog') {
    const chain = [];
    for (let a = node.parentElement; a && a !== document.body; a = a.parentElement) { chain.unshift(a); if (a.classList.contains('oac-widget')) break; }
    if (chain.length && chain[0].classList.contains('oac-widget')) {
      for (const a of chain) { const c = d.importNode(a, false); c.removeAttribute('id'); c.setAttribute('data-popout-root', ''); mount.append(c); mount = c; }
    }
  }
  mount.append(node);
  unifyHead(node);
  addCaption(node, win, bare);
  if (node.localName === 'dialog' && !node.open) node.setAttribute('open', '');
  const hd = node.querySelector('.hd-head'); if (hd) hd.removeAttribute('title');   // "drag the title row" is for the inline dialog; the window's title bar moves this one
  d.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || ev.defaultPrevented) return;
    if (node.localName === 'dialog') { const c = new Event('cancel', { cancelable: true }); node.dispatchEvent(c); if (!c.defaultPrevented) node.close(); }
    else { const b = closeButtonOf(node); if (b) b.click(); }
  });
  win.addEventListener('pagehide', () => finish(node, true));
  node.addEventListener('close', () => finish(node, false));
  entry.poll = setInterval(() => {
    if (win.closed) finish(node, true);
    // 3.2.45: also when the chart took its panel back into the main page: the frameless window would stay as an empty box nobody can close
    else if (node.ownerDocument !== win.document || (node.localName === 'dialog' ? !node.open : !node.isConnected)) finish(node, false);
  }, 400);
  window.addEventListener('beforeunload', () => { try { win.close(); } catch { /* ignore */ } }, { once: true });
  win.focus(); (node.querySelector('input:not([type=hidden]),select,textarea,button') || node).focus?.();
  if (isIndicatorSettings) fitIndicatorSettings(node, win);
  return true;
}
// Indicator settings open at 960 wide; the height follows the first tab's cards instead of a fixed 800 with an empty band.
function fitIndicatorSettings(node, w) {
  const fit = grow => {
    const pane = node.querySelector('.oac-indset__pane'); if (!pane || w.closed) return;
    node.__sectionState?.refit?.();
    const top = pane.getBoundingClientRect().top, used = Math.max(0, ...[...pane.children].map(c => c.getBoundingClientRect().bottom - top));
    const need = node.scrollHeight - pane.clientHeight + used + 12, frame = w.outerHeight > w.innerHeight ? w.outerHeight - w.innerHeight : 40;
    const h = Math.max(360, Math.min(w.screen.availHeight - 40, need + frame));
    if (!grow || h > w.outerHeight) try { w.resizeTo(w.outerWidth, h); } catch { /* fixed size */ }
  };
  node.__fitWindow = () => w.setTimeout(() => fit(true), 60);   // another tab: grow when it needs more room, never shrink under the user
  w.setTimeout(() => fit(false), 150);
}
export function installPopouts() {
  if (installed) return; installed = true; patchDocument();
  const proto = HTMLDialogElement.prototype, orig = proto.show;
  proto.show = function (...a) { if(focusPopout(this))return;orig.apply(this, a); try { if (this.ownerDocument === document) popOut(this);document.dispatchEvent(new CustomEvent('options:opened',{detail:this.id})); } catch (e) { console.error(e); } };
  new MutationObserver(muts => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      const list = n.matches?.('.oac-dialog') ? [n] : [...(n.querySelectorAll?.('.oac-dialog') || [])];
      for (const p of list) if (p.ownerDocument === document && !p.__pop) try { popOut(p); } catch (e) { console.error(e); }
    }
  }).observe(document.body, { childList: true, subtree: true });
}
