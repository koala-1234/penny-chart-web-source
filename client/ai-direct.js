// AI answers with the visitor's own API key. The key stays in this browser (IndexedDB, apart from the settings that are saved to an
// account or a backup file) and is sent only to the AI company itself: the page calls it directly, no server of ours in between.
const AI = {
  claude: {
    name: 'Claude', keysAt: 'https://platform.claude.com/settings/keys',
    headers: key => ({ 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' }),
    models: async (get) => (await get('https://api.anthropic.com/v1/models?limit=100')).data.map(m => ({ id: m.id, name: m.display_name || m.id, max: m.max_tokens })),
    first: list => list.find(m => m.id === 'claude-opus-5-5') || list[0],
    request: (model, text, files) => ['https://api.anthropic.com/v1/messages', { model: model.id, max_tokens: Math.min(64000, model.max || 64000), stream: true, messages: [{ role: 'user', content: [...files.map(f => ({ type: f.type === 'application/pdf' ? 'document' : 'image', source: { type: 'base64', media_type: f.type, data: f.data } })), { type: 'text', text }] }] }],
    read: e => e.type === 'content_block_delta' && e.delta?.type === 'text_delta' ? { text: e.delta.text } : e.type === 'error' ? { error: e.error?.message } : e.type === 'message_delta' ? { end: { refusal: 'refused', max_tokens: 'cut' }[e.delta?.stop_reason] || 'ok' } : null,
  },
  codex: {
    name: 'OpenAI', keysAt: 'https://platform.openai.com/api-keys',
    headers: key => ({ authorization: 'Bearer ' + key }),
    models: async (get) => (await get('https://api.openai.com/v1/models')).data.filter(m => /^(gpt-|o\d)/.test(m.id) && !/audio|realtime|image|transcribe|tts|search|instruct|embed|moderation/.test(m.id)).sort((a, b) => b.created - a.created).map(m => ({ id: m.id, name: m.id })),
    first: list => list.find(m => !/-\d{4}-\d{2}-\d{2}$/.test(m.id)) || list[0],
    request: (model, text, files) => ['https://api.openai.com/v1/responses', { model: model.id, stream: true, store: false, input: [{ role: 'user', content: [...files.map(f => f.type === 'application/pdf' ? { type: 'input_file', filename: f.name, file_data: `data:${f.type};base64,${f.data}` } : { type: 'input_image', image_url: `data:${f.type};base64,${f.data}` }), { type: 'input_text', text }] }] }],
    read: e => e.type === 'response.output_text.delta' ? { text: e.delta } : e.type === 'error' ? { error: e.message || e.error?.message } : e.type === 'response.failed' ? { error: e.response?.error?.message } : e.type === 'response.refusal.done' ? { end: 'refused' } : e.type === 'response.incomplete' ? { end: 'cut' } : e.type === 'response.completed' ? { end: 'ok' } : null,
  },
  opencode: {
    name: 'Gemini', keysAt: 'https://aistudio.google.com/apikey',
    headers: key => ({ 'x-goog-api-key': key }),
    models: async (get) => (await get('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000')).models.filter(m => /^models\/gemini-/.test(m.name) && m.supportedGenerationMethods?.includes('generateContent') && !/tts|image|audio|live|embed|robotics|computer/.test(m.name)).map(m => ({ id: m.name.slice(7), name: m.displayName || m.name.slice(7) })).sort((a, b) => b.id.localeCompare(a.id, 'en', { numeric: true })),
    first: list => list.find(m => m.id === 'gemini-flash-latest') || list.find(m => /flash(?!-lite)/.test(m.id) && !/preview|exp/.test(m.id)) || list[0],
    request: (model, text, files) => [`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model.id)}:streamGenerateContent?alt=sse`, { contents: [{ role: 'user', parts: [...files.map(f => ({ inlineData: { mimeType: f.type, data: f.data } })), { text }] }] }],
    read: e => {
      if (e.error) return { error: e.error.message };
      if (e.promptFeedback?.blockReason) return { end: 'refused' };
      const c = e.candidates?.[0], text = (c?.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join('');
      return { text, end: c?.finishReason ? c.finishReason === 'STOP' ? 'ok' : c.finishReason === 'MAX_TOKENS' ? 'cut' : 'refused' : undefined };
    },
  },
};
const aiSay = (ko, en) => isKorean() ? ko : en;
const aiKeys = (() => {
  const open = () => new Promise((yes, no) => { const r = indexedDB.open('penny-web-keys', 1); r.onupgradeneeded = () => r.result.createObjectStore('keys'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
  const run = async (mode, fn) => { const d = await open(); try { return await new Promise((yes, no) => { const tx = d.transaction('keys', mode), r = fn(tx.objectStore('keys')); tx.oncomplete = () => yes(r.result); tx.onerror = tx.onabort = () => no(tx.error); }); } finally { d.close(); } };
  // Every key is encrypted (AES-GCM) before it is written. The lock is a CryptoKey the browser made and does not hand out: a copied entry
  // is useless without it. It does not protect from someone who uses this browser profile, or from code that runs in this page.
  const LOCK = '#lock', raw = id => run('readonly', s => s.get(id)); let lock = null;
  const locked = () => lock ||= (async () => {
    const had = await raw(LOCK); if (had) return had;
    const made = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    try { await run('readwrite', s => s.add(made, LOCK)); return made; } catch (e) { const other = await raw(LOCK).catch(() => null); if (other) return other; throw e; }      // another tab was first
  })().catch(e => { lock = null; throw e; });
  const how = (id, iv) => ({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(id) });
  async function seal(id, value, lock) { const iv = crypto.getRandomValues(new Uint8Array(12)); return { v: 1, iv, data: await crypto.subtle.encrypt(how(id, iv), lock, new TextEncoder().encode(JSON.stringify(value))) }; }
  async function set(id, value) { await ready; const sealed = await seal(id, value, await locked()); await run('readwrite', s => s.put(sealed, id)); }
  // Keys written before they were encrypted: all are encrypted at once. The browser may keep what was
  // overwritten in its own files for a while; a page cannot make it erase them (tried: clearing, deleting the database, writing over it).
  const ready = (async () => {
    const [names, rows] = await Promise.all([run('readonly', s => s.getAllKeys()), run('readonly', s => s.getAll())]), plain = i => !names[i].startsWith('#') && !(rows[i]?.v === 1 && rows[i].data);
    if (!names.some((_, i) => plain(i))) return;
    const lock = await locked(), next = await Promise.all(names.map(async (id, i) => plain(i) ? await seal(id, rows[i], lock) : rows[i]));
    await run('readwrite', s => { let q = s.put(lock, LOCK); names.forEach((id, i) => { if (id !== LOCK) q = s.put(next[i], id); }); return q; });
  })().catch(e => console.warn('keys', e));
  async function get(id) {
    await ready; const r = await raw(id); if (r === undefined) return undefined;
    if (r?.v !== 1 || !r.data) return r;                      // could not be encrypted at the start: tried again next time
    try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(how(id, r.iv), await locked(), r.data))); } catch (e) { console.warn('keys', id, e.name); return undefined; }
  }
  const ids = async () => (await ready, await run('readonly', s => s.getAllKeys())).filter(id => !id.startsWith('#'));
  return { get, set, remove: async id => { await ready; await run('readwrite', s => s.delete(id)); }, ids };
})();
const aiHas = new Set(), aiModels = new Map(), aiRuns = new Map();
const aiStart = aiKeys.ids().then(ids => Promise.all(ids.map(async id => { if (await aiKeys.get(id) !== undefined && AI[id]) aiHas.add(id); }))).catch(() => {});
const AI_MODEL = { claude: 'claudeModel', codex: 'codexModel', opencode: 'opencodeModel' };
const aiSettings = () => ({ codexModel: '', codexReasoning: '', claudeModel: '', claudeReasoning: '', opencodeModel: '', opencodeVariant: '', opencodeFreeOnly: false, aiEngine: 'claude', grokModel: '', grokReasoning: '', aiTradingEnabled: false, aiMaxKRW: 0, aiMaxUSD: 0, ...json('ai-settings.json', {}), ...(AI[json('ai-settings.json', {}).aiEngine] ? {} : { aiEngine: 'claude' }) });
function aiSave(patch) {
  const next = json('ai-settings.json', {}), id = /^[\w][\w.:/-]{0,199}$/;
  if (AI[patch.aiEngine]) next.aiEngine = patch.aiEngine;
  for (const k of Object.values(AI_MODEL)) if (typeof patch[k] === 'string' && (patch[k] === '' || id.test(patch[k]))) next[k] = patch[k];
  store('ai-settings.json', next); setTimeout(() => emit('ai:settings-changed', aiSettings()), 0); return aiSettings();
}
// an answer of the company, in words for the visitor; the key itself never appears in a message
async function aiProblem(res, name) {
  let said = ''; try { const j = await res.json(); said = String((Array.isArray(j) ? j[0] : j)?.error?.message || '').slice(0, 300); } catch { /* no text */ }
  if (res.status === 401 || res.status === 403 || res.status === 400 && /api[ _-]?key/i.test(said)) return Object.assign(new Error(aiSay(`${name} API 키가 맞지 않거나 권한이 없습니다.`, `The ${name} API key is not valid or lacks permission.`)), { badKey: true });
  if (res.status === 429) return new Error(aiSay(`${name} 사용 한도에 걸렸거나 잔액이 없습니다.`, `${name} usage limit reached or no credit left.`) + (said ? ' ' + said : ''));
  return new Error(`${name} ${res.status}${said ? ': ' + said : ''}`);
}
const aiOffline = name => new Error(aiSay(`${name}에 연결하지 못했습니다. 인터넷 연결이나 광고 차단 확장 프로그램을 확인해 주세요.`, `Could not reach ${name}. Check your connection or ad-blocking extensions.`));
async function aiList(id, key) {
  const a = AI[id];
  return a.models(async url => { let r; try { r = await fetch(url, { headers: a.headers(key), credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) }); } catch { throw aiOffline(a.name); } if (!r.ok) throw await aiProblem(r, a.name); return r.json(); });
}
async function aiModelsOf(id) {
  await aiStart; if (!aiHas.has(id)) return [];
  if (!aiModels.has(id)) aiModels.set(id, await aiList(id, await aiKeys.get(id)));
  return aiModels.get(id);
}
const aiNote = id => aiHas.has(id) ? aiSay(`${AI[id]?.name} 키 연결됨 · 이 브라우저에만 저장`, `${AI[id]?.name} key connected · kept in this browser only`) : AI[id] ? aiSay(`${AI[id].name} API 키가 필요합니다`, `${AI[id].name} API key needed`) : '';
const aiAccess = Object.freeze({
  list: async () => { await aiStart; return Object.entries(AI).map(([id, a]) => ({ id, name: a.name, keysAt: a.keysAt, has: aiHas.has(id) })); },
  note: aiNote,
  async save(id, key) {
    key = String(key || '').trim(); if (!AI[id] || !/^[\x21-\x7e]{20,400}$/.test(key)) throw new Error(aiSay('API 키 형식이 아닙니다.', 'This does not look like an API key.'));
    const list = await aiList(id, key); if (!list.length) throw new Error(aiSay('이 키로 쓸 수 있는 모델이 없습니다.', 'No model is available for this key.'));
    await aiKeys.set(id, key); aiHas.add(id); aiModels.set(id, list);
    const now = aiSettings()[AI_MODEL[id]]; aiSave({ aiEngine: id, [AI_MODEL[id]]: list.some(m => m.id === now) ? now : AI[id].first(list).id });
  },
  async remove(id) { await aiKeys.remove(id); aiHas.delete(id); aiModels.delete(id); aiSave({}); },
});
answer('ai:settings-get', aiSettings);
answer('ai:settings-save', aiSave);
answer('ai:status', async () => { await aiStart; return { settings: aiSettings(), configured: {}, codex: aiHas.has('codex'), opencode: aiHas.has('opencode'), claude: aiHas.has('claude'), claudeAuth: { state: aiHas.has('claude') ? 'authenticated' : 'signedOut' }, grok: { connected: false }, grokCli: { state: 'missing' } }; });
// every engine in one list; the picker keeps it, so saving a key asks for it again (penny:ai-keys)
answer('ai:models', async () => { const models = []; for (const id of Object.keys(AI)) for (const m of await aiModelsOf(id).catch(() => [])) models.push({ engine: id, id: m.id, name: m.name, variants: [], available: true, tools: true, free: false }); return { models, settings: aiSettings(), configured: {}, error: null }; });
const AI_TEXT = /^(text\/|application\/(json|xml|csv|x-yaml))/, AI_TEXT_NAME = /\.(txt|csv|tsv|md|json|xml|ya?ml|pine|js|mjs|py|log)$/i;
// say: where the pieces of the answer go; whole: an answer that did not arrive in full counts as an error (the agents work on with it)
async function aiRun(id, runId, prompt, attachments, stop, { use = '', say = e => emit('ai:event', e), whole = false } = {}) {
  const a = AI[id], tell = (type, text) => { if (whole && type === 'done' && text) { say({ runId, type: 'error', text }); text = ''; } say({ runId, type, text }); }, files = []; let end = '', got = false;
  try {
    for (const f of attachments) {
      if (/^(image\/(png|jpeg|gif|webp)|application\/pdf)$/.test(f.type)) files.push(f);
      else if (AI_TEXT.test(f.type) || AI_TEXT_NAME.test(f.name)) prompt += `\n\n[${f.name}]\n` + new TextDecoder().decode(Uint8Array.from(atob(f.data), c => c.charCodeAt(0)));
      else tell('status', aiSay(`${f.name}: 웹에서는 이미지, PDF, 텍스트 파일만 보낼 수 있어 뺐습니다.`, `${f.name}: left out. The web version sends images, PDF and text files only.`));
    }
    const models = await aiModelsOf(id), wanted = aiSettings()[AI_MODEL[id]], model = models.find(m => m.id === use) || models.find(m => m.id === wanted) || a.first(models);
    tell('status', `${a.name} · ${model.name}`);
    const [url, body] = a.request(model, prompt, files); let res;
    try { res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...a.headers(await aiKeys.get(id)) }, body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal }); }
    catch (e) { throw stop.signal.aborted ? e : aiOffline(a.name); }
    if (!res.ok) throw await aiProblem(res, a.name);
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
    const take = line => {
      if (!line.startsWith('data:')) return; const data = line.slice(5).trim(); if (!data || data === '[DONE]') return;
      const r = a.read(JSON.parse(data)); if (!r) return;
      if (r.error !== undefined) throw new Error(`${a.name}: ${r.error || aiSay('알 수 없는 오류', 'unknown error')}`);
      if (r.text) { got = true; tell('text', r.text); } if (r.end) end = r.end;
    };
    for (;;) { const { done, value } = await reader.read(); if (done) break; const lines = (rest + value).split(/\r?\n/); rest = lines.pop(); lines.forEach(take); }
    take(rest);
    tell('done', end === 'refused' ? aiSay('AI 회사가 이 질문에 답하기를 거절했습니다.', 'The AI company declined to answer this question.') : end === 'cut' ? aiSay('답이 길이 한도에서 잘렸습니다.', 'The answer was cut at the length limit.') : end === '' ? aiSay('연결이 중간에 끊겨 답이 다 오지 않았을 수 있습니다.', 'The connection ended early; the answer may be incomplete.') : '');
  } catch (e) {
    if (stop.signal.aborted) tell('done', aiSay('중지했습니다.', 'Stopped.'));
    else if (got) { tell('error', e.message); tell('done', ''); } else tell('done', e.message);
  } finally { aiRuns.delete(runId); }
}
async function aiNeeds(id) {
  await aiStart; if (!aiHas.has(id)) { dispatchEvent(new CustomEvent('penny:ai-key-needed', { detail: id })); throw new Error(aiSay(`${AI[id].name} API 키를 먼저 넣어 주세요.`, `Add your ${AI[id].name} API key first.`)); }
}
answer('ai:run', async p => {
  const id = AI[p.engine] ? p.engine : aiSettings().aiEngine; await aiNeeds(id);
  if (typeof p.prompt !== 'string' || !p.prompt || typeof p.runId !== 'string') throw new Error('bad request');
  const stop = new AbortController(); aiRuns.set(p.runId, stop);
  void aiRun(id, p.runId, p.prompt, Array.isArray(p.attachments) ? p.attachments : [], stop, { use: String(p.model || '') }); return { runId: p.runId };
});
answer('ai:cancel', p => { aiRuns.get(p.runId)?.abort(); return true; });
