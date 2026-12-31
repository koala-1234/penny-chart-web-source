// Every secondary window floats: it never blocks the main window and it can be dragged by its title area.
//  · native <dialog>.showModal() (the app's own dialogs) is shown non-modally: no inert page, no backdrop, no focus trap, Esc still closes it;
//  · the chart engine's centred dialogs (indicator settings, indicator picker, alerts, templates ...) lose their scrim (vendor widget patch) and are
//    dragged here.
// Drag: press on a dialog's top 46 px (its title bar) anywhere that is not a button / field and move; the window stays inside its area.
const css = `
/* Modal stack above floating docks (8000-8200), #dockToolbar (12000), #optionsDialog (15000). */
dialog.pc-float[open]{position:fixed;inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);margin:0;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);overflow:auto;z-index:16000;box-shadow:0 18px 60px rgba(0,0,0,.55)}
dialog.pc-float.pc-moved[open],.oac-dialog.pc-moved,.oac-panel.pc-moved{transform:none!important}
/* Inline fallback when popout window.open fails: engine uses position:absolute inside .oac-widget,
   which loses to sibling .dock-floating / #watchTab. Force viewport-centered fixed + high z-index.
   Recenter with left/top 50% so leftover absolute pixel coords do not park the dialog off-screen.
   Not the chart menu (.oac-ctx) and the levels pop-up (.oac-levels): those belong at the mouse / their button.
   Not the alert form inside the alert list window ([data-merged]): it fills that window. */
.oac-widget .oac-dialog:not([data-popout]):not(.pc-moved):not([data-merged]),
.oac-dialog:not([data-popout]):not(.pc-moved):not([data-merged]),
.oac-panel:not([data-popout]):not(.pc-moved):not(.oac-ctx):not(.oac-levels):not([data-merged]),
.oac-alerts:not([data-popout]):not(.pc-moved),
.oac-alert-editor:not([data-popout]):not(.pc-moved):not([data-merged]),
.oac-props:not([data-popout]):not(.pc-moved),
.oac-indset:not([data-popout]):not(.pc-moved){
  position:fixed!important;
  left:50%!important;
  top:50%!important;
  right:auto!important;
  bottom:auto!important;
  transform:translate(-50%,-50%)!important;
  z-index:16000!important;
}
.oac-widget .oac-dialog:not([data-popout]).pc-moved,
.oac-dialog:not([data-popout]).pc-moved,
.oac-panel:not([data-popout]).pc-moved,
.oac-alerts:not([data-popout]).pc-moved,
.oac-alert-editor:not([data-popout]).pc-moved,
.oac-props:not([data-popout]).pc-moved,
.oac-indset:not([data-popout]).pc-moved{
  position:fixed!important;
  z-index:16000!important;
}
.pc-dragging{user-select:none!important}
.pc-dragging *{cursor:grabbing!important}
`;
let z = 16000;
const SKIP = 'button,input,select,textarea,a,label,[role=tab],[role=button],[contenteditable],summary,option';

function install() {
  if (!document.getElementById('pc-float-style')) { const s = document.createElement('style'); s.id = 'pc-float-style'; s.textContent = css; document.head.append(s); }
}

// ---- native dialogs: showModal() -> a floating, non-blocking window
const nativeShowModal = HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal = function () {
  if (this.hasAttribute('data-modal')) { if (!this.open) nativeShowModal.call(this); return; }   // opt back in per dialog if one ever needs it
  if (this.open) { this.show(); return; }
  install();
  this.classList.add('pc-float');
  this.show();
  this.style.zIndex = String(++z);
};

// ---- dragging (capture phase: the engine's dialogs stop pointerdown from bubbling)
let drag = null;
function windowOf(target) {
  const d = target.closest?.('dialog.pc-float[open], .oac-dialog, .oac-panel');
  return d && d.isConnected ? d : null;
}
document.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const d = windowOf(e.target);
  if (!d) return;
  d.style.zIndex = String(++z);   // clicked window comes to the front
  if (e.target.closest(SKIP)) return;
  const r = d.getBoundingClientRect();
  if (e.clientY - r.top > 46) return;   // only the title area drags
  const fixed = getComputedStyle(d).position === 'fixed', box = fixed ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : d.offsetParent?.getBoundingClientRect() || { left: 0, top: 0, width: innerWidth, height: innerHeight };
  drag = { d, fixed, box, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, moved: false };
  d.setPointerCapture?.(e.pointerId);
}, true);
document.addEventListener('pointermove', e => {
  if (!drag) return;
  const { d, box, dx, dy, w } = drag;
  if (!drag.moved) { if (Math.abs(e.movementX) + Math.abs(e.movementY) === 0) return; drag.moved = true; install(); d.classList.add('pc-moved'); document.body.classList.add('pc-dragging'); }
  const left = Math.max(-(w - 90), Math.min(box.width - 90, e.clientX - box.left - dx)), top = Math.max(0, Math.min(box.height - 40, e.clientY - box.top - dy));
  d.style.left = Math.round(left) + 'px'; d.style.top = Math.round(top) + 'px'; d.style.right = 'auto'; d.style.bottom = 'auto';
  e.preventDefault();
}, true);
const end = () => { if (drag) { document.body.classList.remove('pc-dragging'); drag = null; } };
document.addEventListener('pointerup', end, true);
document.addEventListener('pointercancel', end, true);

// ---- Esc closes the floating window that has the focus (a modal dialog did this on its own)
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  const d = [...document.querySelectorAll('dialog.pc-float[open]')].find(x => x.contains(document.activeElement));
  if (!d) return;
  if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close();
  e.stopPropagation();
});

export const initFloatWindows = install;
install();
