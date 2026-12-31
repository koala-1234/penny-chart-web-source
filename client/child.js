// First script of the pages that lie over the charts (client/windows.js): takes over what the PC app's preload would provide.
(() => {
  const id = window.parent !== window && window.frameElement?.dataset.pennyPage, give = id && window.parent.pennyWeb?.child(id, window);
  if (!give) { if (window.parent === window) location.replace('./'); return; }
  if(!window.parent.pennyWorkspace){window.parent.location.reload();return;} window.parent.pennyWorkspace.attachChild(window);
  for (const [name, api] of Object.entries(give)) Object.defineProperty(window, name, { value: api, enumerable: true });
  document.documentElement.classList.add('penny-web', 'penny-web-page');
})();
