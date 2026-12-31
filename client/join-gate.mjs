// The last two steps of signing up: Cloudflare's captcha, then the operator's question. The server checks both (api/gate.mjs); the answer is not in this file.
const KO = window.pennyWeb.isKorean(), T = KO ? {
  title: '가입 확인', all: '두 가지를 모두 통과해야 가입됩니다.', one: '1. 사람인지 확인 (대개 자동으로 통과됩니다)', two: '2. Penny Chart를 만든 사람의 X 닉네임을 영어 5글자로 적어 주세요', hint: '대소문자는 상관없습니다. 틀리면 가입되지 않습니다.', wait: '확인 창을 불러오는 중…',
  err: { signup_closed: '지금은 새 가입을 받지 않습니다.', wrong_answer: '만든 사람의 X 닉네임이 맞지 않습니다. 영어 5글자로 다시 적어 주세요.', captcha_needed: '사람인지 확인하는 단계를 먼저 끝내 주세요.', captcha_failed: '사람 확인이 만료됐습니다. 다시 확인된 뒤 가입을 눌러 주세요.', captcha_unknown: '사이트의 사람 확인 설정이 맞지 않아 가입할 수 없습니다. 운영자에게 알려 주세요. (캡차 키 불일치)', captcha_down: '사람 확인 창을 불러오지 못했습니다. 광고 차단을 끄거나 잠시 뒤 다시 시도해 주세요.' },
} : {
  title: 'Before you join', all: 'You need to pass both.', one: '1. Check that you are human (usually automatic)', two: '2. Type the X nickname of the maker of Penny Chart, 5 English letters', hint: 'Upper or lower case. A wrong answer stops the sign-up.', wait: 'Loading the check…',
  err: { signup_closed: 'New sign-ups are closed right now.', wrong_answer: 'That is not the X nickname of the maker. It has 5 English letters.', captcha_needed: 'Please finish the human check first.', captcha_failed: 'The human check has expired. Wait until it is done again, then sign up.', captcha_unknown: 'The human check of this site is set up wrongly, so you cannot sign up. Please tell the operator. (captcha key mismatch)', captcha_down: 'The human check could not be loaded. Turn off ad blocking or try again later.' },
};
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const fail = code => ({ code, text: T.err[code] });
let script;
// loaded only when somebody opens the sign-up tab
const turnstile = () => script ||= new Promise((ok, no) => {
  const s = el('script', { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async: true });
  s.onload = () => window.turnstile ? ok(window.turnstile) : no(fail('captcha_down')); s.onerror = () => no(fail('captcha_down'));
  document.head.append(s);
}).catch(e => { script = null; throw e; });

export function joinGate(api) {
  const spot = el('div', { className: 'pj-captcha' }), state = el('p', { className: 'pj-state', role: 'status', textContent: T.wait });
  const box = el('section', { className: 'pj-gate', ariaLabel: T.title }, el('h4', { textContent: T.title }), el('p', { textContent: T.all }), el('b', { textContent: T.one }), spot, state,
    el('label', { className: 'pa-field' }, el('span', { textContent: T.two }), Object.assign(el('input', { name: 'answer', type: 'text', required: true, autocomplete: 'off', spellcheck: false, maxLength: 20 }), { autocapitalize: 'none' }), el('small', { textContent: T.hint })));
  let token = '', widget = null, problem = null, shop = null;
  const bad = e => { problem = e?.text ? e : fail('captcha_down'); state.textContent = problem.text; };
  (async () => {
    const info = await api.joinInfo(); if (!info.open) throw fail('signup_closed');
    shop = await turnstile(); if (!spot.isConnected) return;   // the window moved on meanwhile
    widget = shop.render(spot, { sitekey: info.siteKey, language: KO ? 'ko' : 'en', size: 'flexible', theme: document.documentElement.dataset.style === 'light' ? 'light' : 'dark', 'response-field': false,
      callback: t => { token = t; problem = null; state.textContent = ''; }, 'expired-callback': () => { token = ''; }, 'error-callback': () => { token = ''; bad(); return true; } });
    state.textContent = '';
  })().catch(bad);
  return { box, async run(answer, signup) {
    if (problem) throw problem;
    if (!token) throw fail('captcha_needed');
    if (!answer?.trim()) throw fail('wrong_answer');
    try { return await signup({ answer, captcha: token }); }
    catch (e) { token = ''; if (widget !== null) shop.reset(widget); throw T.err[e?.code] ? fail(e.code) : e; }   // a pass works once
  } };
}
