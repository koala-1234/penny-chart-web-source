import {t as l10n} from "./i18n.mjs";
// Start-up unlock page (see vault.cjs). Talks to the main process only through window.vaultBridge.
const $ = id => document.getElementById(id);
const bridge = window.vaultBridge;
let timer = 0;

function setMsg(text, ok) { const m = $('msg'); m.textContent = text || ''; m.className = ok ? 'ok' : ''; }
function busy(on) { $('go').disabled = on; $('pass').disabled = on; }

// a delay after wrong tries: count it down and keep the form closed
function cooldown(ms, prefix) {
  clearInterval(timer);
  const until = Date.now() + ms;
  busy(true);
  const tick = () => {
    const left = Math.ceil((until - Date.now()) / 1000);
    if (left <= 0) { clearInterval(timer); busy(false); setMsg(''); $('pass').focus(); return; }
    setMsg((prefix ? prefix + ' ' : '') + left + l10n("ui.f6b860c788c3"));
  };
  tick(); timer = setInterval(tick, 500);
}

$('eye').onclick = () => {
  const hidden = $('pass').type === 'password';
  $('pass').type = hidden ? 'text' : 'password';
  $('eye').textContent = hidden ? l10n("ui.d7bb4b75b1f4") : l10n("ui.58d6978a3e34");
  $('pass').focus();
};

$('form').onsubmit = async e => {
  e.preventDefault();
  const value = $('pass').value;
  if (!value) { setMsg(l10n("ui.fd08fa0c93e3")); return; }
  busy(true); setMsg(l10n("ui.77717ad19531"), true);
  const r = await bridge.unlock(value);
  if (r.ok) { setMsg(l10n("ui.e7d958f2b03a"), true); return; }
  const err = r.error || {};
  $('pass').value = '';
  if (err.wiped) { setMsg(err.message); busy(true); return; }
  if (err.corrupt || err.pepper) { setMsg(err.message); busy(false); return; }
  if (err.retryAfterMs > 0) { setMsg(err.message); cooldown(err.retryAfterMs, err.message); return; }
  busy(false); setMsg(err.message || l10n("ui.5be0d72b8558")); $('pass').focus();
};

$('skip').onclick = () => bridge.skip();
$('quit').onclick = () => bridge.quit();
$('forgot').onclick = () => { $('confirm').hidden = false; $('doReset').focus(); };
$('cancelReset').onclick = () => { $('confirm').hidden = true; $('pass').focus(); };
$('doReset').onclick = async () => { $('doReset').disabled = true; await bridge.reset(); };

// show a delay that is still running from earlier tries (a restart does not reset it)
(async () => {
  const s = await bridge.status();
  if (s.ok && s.data.corrupt) setMsg(l10n("ui.dfc0d1a8c8fe"));
  else if (s.ok && s.data.retryAfterMs > 0) cooldown(s.data.retryAfterMs, l10n("ui.030011b5ae0b"));
  $('pass').focus();
})();
