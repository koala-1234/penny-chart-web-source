// API keys for the AI tab: a line above the question box and one window to add or erase a key (the calls are in ai-direct.js).
const KO = window.pennyWeb.isKorean(), ai = window.pennyWeb.ai;
const T = KO ? {
  title: 'AI API 키', open: 'API 키 넣기', manage: 'API 키 관리', none: 'AI를 쓰려면 본인의 API 키가 필요합니다.',
  safe: '키는 암호화해서 지금 쓰는 이 브라우저에만 저장합니다. Penny Chart 서버로 보내지 않고, 질문과 차트 자료도 AI 회사로 바로 보냅니다. 계정 저장과 백업 파일에도 넣지 않습니다.',
  cost: '사용 요금은 AI 회사가 키 주인에게 청구합니다. 같이 쓰는 컴퓨터에서는 다 쓴 뒤 키를 지우세요. 브라우저 확장 프로그램이 키를 볼 수도 있으니 AI 회사에서 사용 한도를 정해 두는 것이 좋습니다.',
  company: 'AI 회사', key: 'API 키', get: '키 만들러 가기', save: '확인하고 저장', checking: '확인 중…', saved: '저장했습니다. 이제 AI 탭에서 물어볼 수 있습니다.', has: '저장됨', erase: '키 지우기', erased: '이 브라우저에서 키를 지웠습니다.',
} : {
  title: 'AI API keys', open: 'Add API key', manage: 'Manage API keys', none: 'The AI needs your own API key.',
  safe: 'The key is encrypted and kept in this browser only. It is not sent to a Penny Chart server; questions and chart data go straight to the AI company. It is not part of the account save or the backup file either.',
  cost: 'The AI company bills the owner of the key. On a shared computer, erase the key when you are done. Browser extensions may be able to read it, so set a spending limit at the AI company.',
  company: 'AI company', key: 'API key', get: 'Get a key', save: 'Check and save', checking: 'Checking…', saved: 'Saved. You can now ask in the AI tab.', has: 'saved', erase: 'Erase key', erased: 'The key was erased from this browser.',
};
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

export async function keyForm(first) {
  const list = await ai.list(), note = el('p', { className: 'pa-note pl-note', role: 'status' });
  const company = el('select', { name: 'company' }, ...list.map(c => new Option(c.name, c.id)));
  const key = el('input', { name: 'key', type: 'password', autocomplete: 'off', spellcheck: false, maxLength: 400 }), get = el('a', { target: '_blank', rel: 'noopener noreferrer', textContent: T.get }), go = el('button', { type: 'submit', className: 'pa-main', textContent: T.save }), erase = el('button', { type: 'button', textContent: T.erase });
  const now = () => list.find(c => c.id === company.value), paint = () => { get.href = now().keysAt; erase.hidden = !now().has; key.placeholder = now().has ? T.has : ''; };
  company.value = list.some(c => c.id === first) ? first : (list.find(c => c.has) || list[0]).id; company.onchange = () => { key.value = ''; note.textContent = ''; paint(); };
  const changed = async text => { for (const c of await ai.list()) list.find(x => x.id === c.id).has = c.has; paint(); note.textContent = text; dispatchEvent(new Event('penny:ai-keys')); };
  erase.onclick = async () => { await ai.remove(company.value); await changed(T.erased); };
  const form = el('form', { className: 'pa-form', noValidate: true, autocomplete: 'off' }, el('label', { className: 'pa-field' }, el('span', { textContent: T.company }), company), el('label', { className: 'pa-field' }, el('span', { textContent: T.key }), key), el('p', { className: 'pa-text' }, get), note, el('div', { className: 'pa-choices' }, go, erase));
  form.onsubmit = async e => {
    e.preventDefault(); if (go.disabled) return; go.disabled = true; go.textContent = T.checking; note.textContent = '';
    try { await ai.save(company.value, key.value); key.value = ''; await changed(T.saved); } catch (err) { note.textContent = err.message; } finally { go.disabled = false; go.textContent = T.save; go.focus(); }   // a disabled button loses the focus, and Escape with it
  };
  paint();
  return [el('p', { className: 'pa-safe', textContent: T.safe }), form, el('p', { className: 'pa-text', textContent: T.cost })];
}
// the line in the AI tab
export const keyTitle = T.title;
export function keyLine(open) {
  document.addEventListener('options:tab', e => {                      // Settings > AI: the same window
    const area = document.querySelector('#options-models'); if (e.detail !== 'models' || !area || area.querySelector('.penny-local')) return;
    area.prepend(el('section', { className: 'penny-local' }, el('h3', { textContent: T.title }), el('p', { textContent: T.safe }), el('div', { className: 'pl-row' }, el('button', { type: 'button', className: 'pl-main', textContent: T.manage, onclick: () => open() }))));
  });
  const text = el('span'), button = el('button', { type: 'button', onclick: () => open() }), line = el('div', { id: 'pennyAiKeys' }, text, button);
  const paint = async () => { const has = (await ai.list()).filter(c => c.has).map(c => c.name); text.textContent = has.length ? has.join(', ') : T.none; button.textContent = has.length ? T.manage : T.open; };
  document.querySelector('#aiTab .ai-compose')?.prepend(line);
  addEventListener('penny:ai-keys', () => void paint()); addEventListener('penny:ai-key-needed', e => open(e.detail)); void paint();
}
