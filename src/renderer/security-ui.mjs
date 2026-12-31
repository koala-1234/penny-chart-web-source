import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
// Settings > "키 보안": how the stored API keys / webhook are protected (see vault.cjs).
//  - standard: encrypted by Windows (this PC's account), no prompt
//  - strong:   AES-256-GCM, opened by a passphrase + this PC's Windows account; asked at every start
// initLockOverlay() only shows a notice when the app was started without opening the vault.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bridge = () => window.tossDesk;
const PROTECTION = { dpapi: [l10n("menus.e601e71abd11"), 'win'], vault: [l10n("menus.41c305c8f2c6"), 'strong'], plain: [l10n("menus.5f1ffa91345a"), 'plain'] };

export function initSecurityOptions(panel) {
  const section = document.createElement('section');
  section.className = 'op-sec vault-sec';
  panel.append(section);
  let state = null, inventory = [], meterTimer = 0, dangerTimer = 0;
  const q = s => section.querySelector(s);
  const say = (text, ok) => { const el = q('.v-result'); if (el) { el.textContent = text || ''; el.className = 'v-result' + (ok ? ' ok' : text ? ' bad' : ''); } };

  async function refresh() {
    try {
      const [s, inv] = await Promise.all([bridge().vaultStatus(), bridge().vaultInventory()]);
      state = s.ok ? s.data : null; inventory = inv.ok ? inv.data : [];
    } catch { state = null; inventory = []; }
    render();
  }

  function invHtml() {
    if (!inventory.length) return `<p class="hint">${l10n("ui.cdb1ab6f9261")}</p>`;
    return '<ul class="v-inv">' + inventory.map(r => {
      const parts = [];
      for (const k of ['vault', 'dpapi', 'plain']) if (r[k]) parts.push('<em class="chip ' + PROTECTION[k][1] + '">' + PROTECTION[k][0] + (r[k] > 1 ? ' × ' + r[k] : '') + '</em>');
      return '<li><span>' + esc(r.label) + '</span>' + parts.join('') + '</li>';
    }).join('') + '</ul>';
  }

  function render() {
    if (!state) { section.innerHTML = `<h3>${l10n("ui.3367b35f4495")}</h3><p class="hint">${l10n("ui.8245aa9c0e3b")}</p>`; return; }
    const strong = state.mode === 'strong', locked = strong && !state.unlocked;
    const pill = locked ? `<span class="v-pill locked">${l10n("ui.749900469a19")}</span>`
      : strong ? `<span class="v-pill strong">${l10n("ui.09da73fb2486")}</span>` : `<span class="v-pill standard">${l10n("ui.46d473920137")}</span>`;
    const intro = strong
      ? `${l10n("ui.390a6f7085f2")} <b>${l10n("ui.1a9f9a5731c2")}</b>${l10n("ui.20bdcf5c8f8b")} <b>${l10n("ui.4dd075876bd7")}</b>${l10n("ui.da67f9a44d49")}` + (state.created ? ` <span class="v-date">${l10n("ui.7a2511e414bf")} ` + esc(new Date(state.created).toLocaleString(uiLocale())) + '</span>' : '')
      : `${l10n("ui.409be7646bf9")} <b>${l10n("ui.9e99995645c6")}</b> ${l10n("ui.d494a1fff316")}`;
    let body = `<h3>${l10n("ui.3367b35f4495")}</h3><div class="v-card"><div class="v-head"><b>${l10n("ui.f27cca770b25")}</b>` + pill + '</div><p>' + intro + '</p></div>';
    body += `<div class="v-card"><div class="v-head"><b>${l10n("ui.d0ba1474ea3e")}</b></div>` + invHtml() + '</div>';

    if (locked) {
      body += `<div class="v-card"><p>${l10n("ui.446094814b9a")}</p><div class="row"><button type="button" data-act="relaunch" class="primary">${l10n("ui.6cae77414675")}</button></div></div>`;
    } else if (!strong) {
      body += `<div class="v-card"><div class="v-head"><b>${l10n("ui.5154889ebdb5")}</b></div>` +
        `<p class="hint">${l10n("ui.0a8d03735d81")}</p>` +
        `<label class="op-row">${l10n("ui.00e19fa991a6")}<input id="vNew" type="password" autocomplete="new-password" spellcheck="false"></label>` +
        `<label class="op-row">${l10n("ui.4dcb97ca2a67")}<input id="vNew2" type="password" autocomplete="new-password" spellcheck="false"></label>` +
        `<div class="v-meter"><i></i></div><p class="v-meter-text hint">${l10n("ui.c406f400045c")}</p>` +
        `<label class="check"><input id="vWipe" type="checkbox">${l10n("ui.c64e5ae2045e")}</label>` +
        `<label class="check"><input id="vAck" type="checkbox">${l10n("ui.61f11dd69b81")}</label>` +
        `<div class="row"><button type="button" data-act="enable" class="primary">${l10n("ui.5154889ebdb5")}</button></div></div>`;
    } else {
      body += `<div class="v-card"><div class="v-head"><b>${l10n("ui.f52b4ba745db")}</b></div>` +
        `<label class="op-row">${l10n("ui.fc17ba23dfe8")}<input id="vCur" type="password" autocomplete="current-password" spellcheck="false"></label>` +
        `<label class="op-row">${l10n("ui.00e19fa991a6")}<input id="vNew" type="password" autocomplete="new-password" spellcheck="false"></label>` +
        `<label class="op-row">${l10n("ui.3b47280b594c")}<input id="vNew2" type="password" autocomplete="new-password" spellcheck="false"></label>` +
        `<div class="v-meter"><i></i></div><p class="v-meter-text hint">${l10n("ui.dccefdd55aa4")}</p>` +
        `<div class="row"><button type="button" data-act="change">${l10n("ui.f52b4ba745db")}</button></div></div>` +
        `<div class="v-card"><div class="v-head"><b>${l10n("ui.e95dc57ad810")}</b></div>` +
        '<label class="check"><input id="vWipe" type="checkbox"' + (state.wipeAfter === 10 ? ' checked' : '') + `>${l10n("ui.9443bc6e3d5b")}</label>` +
        `<label class="op-row">${l10n("ui.aa1332c9092e")}<input id="vCur2" type="password" autocomplete="current-password" spellcheck="false"></label>` +
        `<div class="row"><button type="button" data-act="wipeopt">${l10n("ui.711e12a94271")}</button></div></div>` +
        `<div class="v-card"><div class="v-head"><b>${l10n("ui.5a317fce2f11")}</b></div><p class="hint">${l10n("ui.eac4451192f5")}</p>` +
        `<label class="op-row">${l10n("ui.fc17ba23dfe8")}<input id="vCur3" type="password" autocomplete="current-password" spellcheck="false"></label>` +
        `<div class="row"><button type="button" data-act="disable">${l10n("ui.5a317fce2f11")}</button></div></div>`;
    }
    body += `<div class="v-card danger"><div class="v-head"><b>${l10n("ui.f21ddd9db4c6")}</b></div><p class="hint">${l10n("ui.c0fbdb9cf888")}</p><div class="row"><button type="button" data-act="wipeall" class="danger">${l10n("ui.05234f1b3214")}</button></div></div>`;
    body += '<p class="v-result" role="status"></p>';
    section.innerHTML = body;
    meter();
  }

  async function meter() {
    const input = q('#vNew'), bar = q('.v-meter i'), text = q('.v-meter-text');
    if (!input || !bar) return;
    clearTimeout(meterTimer);
    meterTimer = setTimeout(async () => {
      if (!input.value) { bar.style.width = '0'; bar.className = ''; return; }
      const r = await bridge().vaultAssess({ passphrase: input.value });
      if (!r.ok) return;
      const a = r.data;
      bar.style.width = ((a.score + 1) / 5 * 100) + '%';
      bar.className = 's' + a.score;
      text.textContent = a.message + (a.bits ? l10n("menus.23e34abaef99") + a.bits + l10n("menus.345d2f94c220") : '');
    }, 120);
  }

  const val = id => (q('#' + id)?.value ?? '');
  const need = (cond, msg) => { if (!cond) throw new Error(msg); };
  async function act(kind, button) {
    button.disabled = true; say(l10n("menus.dbd87dfadad8"), true);
    let done = '';
    try {
      if (kind === 'enable') {
        need(val('vNew') === val('vNew2'), l10n("ui.d52357d6a9c8"));
        need(q('#vAck')?.checked, l10n("menus.2caefab7a6be"));
        const r = await bridge().vaultEnable({ passphrase: val('vNew'), wipeAfter: q('#vWipe')?.checked ? 10 : 0 });
        need(r.ok, r.error?.message || l10n("menus.ba8330e096fe"));
        done = l10n("menus.00e0cc505e49") + r.data.migrated + l10n("menus.270e41f9d51e");
      } else if (kind === 'change') {
        need(val('vNew') === val('vNew2'), l10n("ui.d52357d6a9c8"));
        const r = await bridge().vaultChange({ current: val('vCur'), next: val('vNew') });
        need(r.ok, r.error?.message || l10n("menus.e0fb699bfc3d"));
        done = l10n("menus.6cf6aad13649");
      } else if (kind === 'wipeopt') {
        const r = await bridge().vaultSetWipe({ current: val('vCur2'), wipeAfter: q('#vWipe')?.checked ? 10 : 0 });
        need(r.ok, r.error?.message || l10n("menus.9f7f1d9d1acd"));
        done = l10n("menus.8319111cec00");
      } else if (kind === 'disable') {
        const r = await bridge().vaultDisable({ current: val('vCur3') });
        need(r.ok, r.error?.message || l10n("menus.b6b130ecdb5c"));
        done = l10n("menus.8380281bb961") + r.data.migrated + l10n("menus.96f2f497e774");
      } else if (kind === 'wipeall') {
        if (button.dataset.sure !== '1') { button.dataset.sure = '1'; button.textContent = l10n("ui.e8361137a150"); clearTimeout(dangerTimer); dangerTimer = setTimeout(() => { button.dataset.sure = ''; button.textContent = l10n("ui.05234f1b3214"); }, 4000); say(''); button.disabled = false; return; }
        const r = await bridge().vaultWipeAll({ confirm: true });
        need(r.ok, r.error?.message || l10n("menus.8489f5afab0f"));
        done = l10n("menus.f70b50df0517");
      } else if (kind === 'relaunch') {
        await bridge().vaultRelaunch(); return;
      }
      await refresh();                 // the panel is drawn again, so the message is put back afterwards
      say(done, true);
    } catch (e) {
      say(e.message || String(e));
      button.disabled = false;
    }
  }

  section.addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b) void act(b.dataset.act, b); });
  section.addEventListener('input', e => { if (e.target.id === 'vNew') meter(); });
  document.addEventListener('options:tab', e => { if (e.detail === 'security') void refresh(); });
  void refresh();
}

// A notice for the run that was started without opening the vault.
export async function initLockOverlay() {
  try {
    const r = await bridge().vaultStatus();
    if (!(r.ok && r.data.mode === 'strong' && !r.data.unlocked)) return {};
    const el = document.createElement('div');
    el.id = 'vaultNotice';
    el.innerHTML = `<span>${l10n("ui.3929c038271e")}</span><button type="button" data-a="relaunch">${l10n("ui.6cae77414675")}</button><button type="button" data-a="close" class="ghost">${l10n("ui.94b7dba15907")}</button>`;
    el.onclick = e => { const a = e.target.closest('button')?.dataset.a; if (a === 'relaunch') void bridge().vaultRelaunch(); else if (a === 'close') el.remove(); };
    document.body.append(el);
  } catch { /* the vault is not available in this build */ }
  return {};
}
