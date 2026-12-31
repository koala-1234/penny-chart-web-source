import {t as l10n} from "./i18n.mjs";
// "Close the window?" dialog drawn in the app's own style (the main process asks for it when the window is closed).
// Choices: end the program / keep running in the background (alerts and downloads continue) / cancel.
// "다음부터 이 선택으로" saves quit or background as the default, so the next close skips this dialog (changeable in 옵션 › 실행 · 알림).
export function initCloseDialog() {
  if (!window.tossDesk?.onCloseRequest) return;
  let overlay = null;
  const answer = choice => {
    const remember = choice !== 'cancel' && overlay?.querySelector('#closeRemember')?.checked === true;
    overlay?.remove();
    overlay = null;
    window.tossDesk.closeChoice(choice, remember);
  };
  const build = () => {
    const el = document.createElement('div');
    el.id = 'closeDialog';
    el.setAttribute('role', 'alertdialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'closeDialogTitle');
    el.innerHTML =
      '<div class="cd-card"><div class="cd-orbit cd-orbit-one"></div><div class="cd-orbit cd-orbit-two"></div><div class="cd-eyebrow">PENNY CHART · WORKSPACE</div>' +
        `<div class="cd-head"><img src="./assets/penny.png" alt=""><div><strong id="closeDialogTitle">${l10n("ui.051db9253960")}</strong><span>${l10n("ui.f4ac451170e1")}</span></div></div>` +
        '<div class="cd-actions">' +
          `<button type="button" class="cd-bg" data-choice="background"><b>${l10n("ui.ad8fa931c509")}</b><small>${l10n("ui.7468211487b1")}</small></button>` +
          `<button type="button" class="cd-quit" data-choice="quit"><b>${l10n("ui.d2dacd1cfe83")}</b><small>${l10n("ui.1a67390ebfd8")}</small></button>` +
        '</div>' +
        `<label class="cd-remember"><input type="checkbox" id="closeRemember"><span>${l10n("ui.7a89ade8a96d")}</span></label>` +
        `<button type="button" class="cd-cancel" data-choice="cancel">${l10n("ui.19b2d19bc141")}</button>` +
        `<p class="cd-tip">${l10n("ui.46b2d1faa8d5")}</p>` +
      '</div>';
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-choice]');
      if (b) answer(b.dataset.choice);
      else if (e.target === el) answer('cancel');
    });
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); answer('cancel'); }
    });
    return el;
  };
  const show=() => {
    window.tossDesk.closeAck();
    if (overlay) return;
    overlay = build();
    document.body.append(overlay);
    overlay.querySelector('.cd-cancel').focus();
  };window.tossDesk.onCloseRequest(show);return {show};
}
