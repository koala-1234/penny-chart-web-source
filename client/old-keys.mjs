// The web version had AI (your own API key) and Korean broker keys until 2026-12-24. Nothing reads them any more. If this browser still
// has some, Settings > Connections offers to erase them; there is no field to enter one.
const KO = window.pennyWeb.isKorean(), old = window.pennyWeb.oldKeys;
const T = KO ? { title: '이제 쓰지 않는 자료', text: names => `웹 버전에서 AI와 국내 증권사 연결을 뺐습니다. 이 브라우저에 남아 있는 것: ${names}. 지우면 되돌릴 수 없습니다.`, talk: 'AI 대화 기록', erase: '지우기', done: '지웠습니다.' }
  : { title: 'No longer used', text: names => `The AI and the Korean brokers were taken out of the web version. Still in this browser: ${names}. Erasing cannot be undone.`, talk: 'AI conversations', erase: 'Erase', done: 'Erased.' };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const talks = () => Object.keys(localStorage).filter(k => k.startsWith('desktop.ai.history'));
const said = () => talks().some(k => !['', '[]', '{}', 'null'].includes(localStorage.getItem(k)));

export function oldKeysLine() {
  document.addEventListener('options:tab', async e => {
    const area = document.querySelector('#options-connections'); if (e.detail !== 'connections' || !area) return;
    const names = [...await old.list(), ...(said() ? [T.talk] : [])]; document.querySelector('#pennyOldKeys')?.remove(); if (!names.length) return;
    const text = el('p', { textContent: T.text(names.join(', ')) }), go = el('button', { type: 'button', textContent: T.erase });
    go.onclick = async () => { go.disabled = true; await old.erase(); for (const k of talks()) localStorage.removeItem(k); text.textContent = T.done; go.remove(); };
    area.append(el('section', { className: 'penny-local', id: 'pennyOldKeys' }, el('h3', { textContent: T.title }), text, el('div', { className: 'pl-row' }, go)));
  });
}
