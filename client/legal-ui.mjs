// What the sign-up window shows about information: what is collected, what is not, and the boxes to tick. Full texts: legal/ of the site that runs it.
const KO = window.pennyWeb.isKorean(), page = kind => `legal/${kind}${KO ? '' : '-en'}`;
export const LEGAL = KO ? {
  title: '수집하는 정보와 하지 않는 정보', takes: '수집합니다', not: '수집하지 않습니다',
  rows: [['아이디', '계정을 삭제할 때까지'], ['비밀번호·복구 코드의 해시', '원문은 저장 안 함 · 계정을 삭제할 때까지'], ['저장한 화면 (차트·그림·지표·북마크·설정·화면에 적은 글)', '계정을 삭제할 때까지'], ['가입·저장·동의 시각', '계정을 삭제할 때까지'], ['마지막 접속 시각', '계정을 삭제할 때까지'], ['로그인 표시 (쿠키)', '최대 30일'], ['IP 주소의 해시', '로그인 15분 · 가입은 그날까지'], ['사람 확인 (Cloudflare가 IP·브라우저 정보를 봄)', '우리 서버에는 저장 안 함']],
  none: ['이름, 이메일, 전화번호, 생년월일', '계좌번호, 보유 종목, 거래 내역', '시세·자료 API 키 (이 브라우저에만 암호화해 저장)', '방문 통계, 광고 추적'],
  use: '로그인, 화면 저장, 부정 이용을 막는 데만 쓰고 다른 회사에 팔거나 주지 않습니다. 해외 회사인 Cloudflare(미국)의 서버에 보관합니다.',
  privacy: '개인정보 처리방침', terms: '이용약관', full: '전문 보기', age: '만 14세 이상입니다', agree1: '이용약관에 동의합니다', read: '개인정보 처리 안내를 확인했습니다', must: '필수',
  againTitle: '이용약관과 개인정보 안내', again: '웹 버전의 이용약관과 개인정보 처리방침이 생겼습니다. 내용을 확인하고 동의해 주세요.', agree: '동의하고 계속',
  err: { terms_needed: '필수 항목 세 가지를 모두 확인해 주세요. 표시했는데도 이 문구가 나오면 페이지를 새로고침해 주세요.' },
} : {
  title: 'What is collected and what is not', takes: 'Collected', not: 'Not collected',
  rows: [['ID', 'Until you delete the account'], ['Hashes of password and recovery code', 'Originals not stored · until you delete the account'], ['Saved view (charts, drawings, indicators, bookmarks, settings, text on the screen)', 'Until you delete the account'], ['Times of sign-up, saving and agreement', 'Until you delete the account'], ['Time you were last here', 'Until you delete the account'], ['Sign-in mark (cookie)', 'At most 30 days'], ['Hash of the IP address', 'Sign-in 15 minutes · sign-up that day'], ['Human check (Cloudflare looks at IP and browser details)', 'Not stored on our server']],
  none: ['Name, email, phone number, date of birth', 'Account numbers, holdings, trades', 'Price and data API keys (encrypted, in this browser only)', 'Visitor statistics, ad tracking'],
  use: 'Used only for signing in, saving your view and stopping abuse. Not sold or given to other companies. Stored on servers of Cloudflare (United States).',
  privacy: 'Privacy notice', terms: 'Terms of use', full: 'Full text', age: 'I am at least 14 years old', agree1: 'I agree to the terms of use', read: 'I have read the privacy information', must: 'required',
  againTitle: 'Terms and privacy', again: 'The web version now has terms of use and a privacy notice. Please read them and agree.', agree: 'Agree and continue',
  err: { terms_needed: 'Please tick all three required boxes. If they are ticked and you still see this, reload the page.' },
};
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const out = (kind, text) => el('a', { className: 'pa-link', href: page(kind), target: '_blank', rel: 'noopener', textContent: text });
export const legalLinks = () => [out('privacy', LEGAL.privacy), out('terms', LEGAL.terms)];
export const legalSummary = () => el('section', { className: 'pl-legal', ariaLabel: LEGAL.title }, el('h4', { textContent: LEGAL.title }),
  el('b', { textContent: LEGAL.takes }), el('dl', {}, ...LEGAL.rows.map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v })))),
  el('b', { textContent: LEGAL.not }), el('ul', {}, ...LEGAL.none.map(textContent => el('li', { textContent }))), el('p', { textContent: LEGAL.use }));
const check = (name, text, kind) => el('div', { className: 'pl-check' }, el('label', {}, el('input', { type: 'checkbox', name }), el('span', { textContent: `${text} (${LEGAL.must})` })), ...(kind ? [out(kind, LEGAL.full)] : []));
export const legalChecks = () => el('div', { className: 'pl-checks' }, check('age', LEGAL.age), check('terms', LEGAL.agree1, 'terms'), check('privacy', LEGAL.read, 'privacy'));
export const legalMissing = v => { if (!v.age || !v.terms || !v.privacy) throw { code: 'terms_needed' }; };
