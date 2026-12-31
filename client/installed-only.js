// The page looks like the PC app. What only the installed app can do answers with one short note instead of doing nothing.
const NOTE = () => isKorean() ? '설치판에서 제공하는 기능입니다.' : 'This feature is available in the installed app.';
let noteAt = 0, noteFor = '';
function installedOnly(name) {
  const now = Date.now();
  if (now - noteAt < 300 || !name && now - noteAt < 1500 || name === noteFor && now - noteAt < 700) return;   // one click, one note
  noteAt = now; noteFor = name;
  let box = document.getElementById('pennyInstalledOnly');
  if (!box) { box = document.createElement('div'); box.id = 'pennyInstalledOnly'; box.setAttribute('role', 'status'); }
  const text = document.createElement('span'), title = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40), get = document.createElement('a'), x = document.createElement('button');
  if (title) { const b = document.createElement('b'); b.textContent = title; text.append(b, ' · '); }
  text.append(NOTE()); get.href = isKorean() ? '/#download' : '/en#download'; get.target = '_blank'; get.rel = 'noopener'; get.textContent = isKorean() ? '설치판 받기' : 'Get the app';
  x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', isKorean() ? '닫기' : 'Close'); x.onclick = () => box.remove();
  box.replaceChildren(text, get, x);
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(box);   // an open dialog covers everything outside it
  clearTimeout(installedOnly.timer); installedOnly.timer = setTimeout(() => box.remove(), 6000);
}

// 1. buttons that start something only the installed app has: the click stops here
const LOCKED_ACTIONS = /^(mobileSync|detach)$/;
const LOCKED_BUTTONS = '#hideToBackground,#dockMonitor,.flow-alert,[data-menu-action=campus]';
// 2. tabs without data here: they open as in the PC app, every control inside answers with the note
const LOCKED_PANELS = ['order', 'account', 'flow', 'social'];
const LOCKED_OPTIONS = ['models', 'system'];
const PANEL_OF_ACTION = { orderPanel: 'order', accountPanel: 'account' };
const LOCKED_AREAS = LOCKED_PANELS.map(k => `#${k}Tab`).join(',') + ',#campusTab,' + LOCKED_OPTIONS.map(k => `#options-${k}`).join(',') + ',#options-about .error-report,#options-about .op-update';
const CONTROL = 'button,input,select,textarea,a,summary,label,[role=button],[role=tab],[contenteditable=true],[tabindex]';
const label = el => (el.getAttribute('aria-label') || el.title || el.innerText || '').split('\n')[0].split(' · ')[0];
let gestureAt = 0;
function locked(e) {
  if (!(e.target instanceof Element) || e.target.closest('#pennyInstalledOnly,.penny-local,#openHistory,#downloadBadge')) return null;
  if (e.target.closest('label,section')?.querySelector('#drawAlertButton')) return null;      // a setting of the charts among those of the installed app
  const shelf = e.target.closest('[data-shelf-action]');
  if (shelf && LOCKED_ACTIONS.test(shelf.dataset.shelfAction)) return shelf;
  const button = e.target.closest(LOCKED_BUTTONS);
  if (button) return button;
  const area = e.target.closest(LOCKED_AREAS);
  return area ? e.target.closest(CONTROL) && area.contains(e.target.closest(CONTROL)) ? e.target.closest(CONTROL) : null : null;
}
addEventListener('pointerdown', e => { if (!e.isTrusted) return; gestureAt = Date.now(); if (locked(e)) e.stopImmediatePropagation(); }, true);
addEventListener('mousedown', e => { if (locked(e)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
addEventListener('keydown', e => {
  if (e.isTrusted) gestureAt = Date.now();
  const el = (e.key === 'Enter' || e.key === ' ' || e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) && document.activeElement?.matches(CONTROL) && locked({ target: document.activeElement });
  if (el) { e.preventDefault(); e.stopImmediatePropagation(); installedOnly(label(el)); }
}, true);
addEventListener('click', e => {
  const el = locked(e);
  if (el) { e.preventDefault(); e.stopImmediatePropagation(); installedOnly(label(el)); return; }
  if (!(e.target instanceof Element)) return;
  // opening one of those tabs: it opens, and says so once
  const t = e.target.closest('[data-panel-key],[data-rail],[data-rail-extra],[data-shelf-action],[data-menu-action^=panel-],[data-options-tab],[data-menu-action^=settings-]');
  if (!t || e.target.closest('.dock-tab-close,[data-float-action]')) return;
  const d = t.dataset, key = d.panelKey || d.rail || d.railExtra || PANEL_OF_ACTION[d.shelfAction] || d.menuAction?.replace(/^panel-/, ''), option = d.optionsTab || (d.menuAction?.startsWith('settings-') ? d.menuAction.slice(9) : '');
  if (LOCKED_PANELS.includes(key) || LOCKED_OPTIONS.includes(option) && option !== 'models') setTimeout(() => installedOnly(label(t)), 60);
}, true);
// 3. anything else that asks the installed app to do something right after a click (menus, shortcuts, dialogs)
const DOES = /:(open|open-[a-z-]+|save|run|place|cancel|configure|remove|probe|test|export|import|install|download|apply|check|detach|monitor|login|pair|joinOwner|dictate|translate|export-folder-[a-z]+|folder-choose|location-set|range-start|download-start|charts-[a-z]+|bookmark|ai|unlock|enable|hide-background|quit)$/;
function askedInstalledApp(channel) { if (DOES.test(channel) && Date.now() - gestureAt < 1500) installedOnly(''); }
