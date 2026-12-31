import {t as l10n} from "./i18n.mjs";
// Header button next to the window controls: hide the window and keep alerts / downloads running (tray icon reopens it).
const ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><path d="M9.5 10l2.5 2.5 2.5-2.5"/></svg>';
export function initBackgroundButton() {
  const host = document.querySelector('#workspaceHeader');
  if (!host) return;
  const btn = document.createElement('button');
  btn.id = 'hideToBackground'; btn.type = 'button'; btn.className = 'large';
  btn.title = l10n("ui.30763f935355");
  btn.setAttribute('aria-label', l10n("menus.9c0f8d8e84a8")); btn.innerHTML = ICON;
  btn.onclick = () => window.tossDesk.hideToBackground?.();
  // keep this button directly left of the update status button (update-ui.mjs), otherwise at the end of the header
  const dock = () => {
    const status = host.querySelector('#updateBtn');
    if (status) { if (btn.nextElementSibling !== status) host.insertBefore(btn, status); }
    else if (btn.parentElement !== host || host.lastElementChild !== btn) host.append(btn);
  };
  setInterval(dock, 800); dock();
}
