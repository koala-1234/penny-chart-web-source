// Penny Chart web: stands in for the desktop host. The original preload.cjs and a few of the original main-process modules
// (preferences, layouts, presentation, coin data) run unchanged on top of this; files they write live in localStorage.
// Loaded as a classic script before every other script of the page. MODULES and STRINGS are filled in by build.cjs.
'use strict';
if(!window.pennyWorkspace){
  const notice=()=>{const p=document.createElement('p');p.setAttribute('role','alert');p.textContent=/^ko/i.test(navigator.language)?'웹 버전이 업데이트되었습니다. 안전하게 화면을 열려면 새로고침해 주세요.':'Penny Chart was updated. Reload to open your workspace safely.';Object.assign(p.style,{position:'fixed',inset:'0',margin:'0',padding:'40px',zIndex:'99999',background:'#161616',color:'#fff'});document.body.append(p);};
  if(document.body)notice();else document.addEventListener('DOMContentLoaded',notice,{once:true});
  throw Error('Reload for the scoped workspace');
}
const FILE_PREFIX = 'penny.web.file.', USER_DATA = '/user', memory = new Map();
// Workspace storage is already initialized and scoped by web/bootstrap.mjs. Never apply legacy unowned pending restores here.
// the page reads this key before the settings file, so a first visit needs it from the start
if (!localStorage.getItem('penny.ui.language.v1')) {
  let saved = ''; try { saved = JSON.parse(localStorage.getItem('penny.web.file./user/app-preferences.json')).language; } catch { /* first visit */ }
  localStorage.setItem('penny.ui.language.v1', saved || (/^ko\b/i.test(navigator.language) ? 'ko' : 'en'));
}
// views saved before the page got the full look of the PC app: its button rows and tabs come back, charts and layout stay
if (localStorage.getItem('penny.web.ui') !== '2') {
  localStorage.removeItem(FILE_PREFIX + USER_DATA + '/presentation-settings.json');
  for (const k of ['breadthTab', 'coinFlowTab', 'socialTab', 'verdictTab', 'insightTab']) localStorage.removeItem(`desk.${k}.v1`);
  localStorage.setItem('penny.web.ui', '2');
}
// The side panels: the ones that work here come first, the ones that need the installed app wait behind the + of the tab row.
// Done once, also for views saved earlier; a side that showed one of those is folded so the chart gets its width.
const WEB_PANELS = ['watch', 'coinflow', 'news', 'compass'], PC_PANELS = ['order', 'account', 'flow', 'social', 'verdict', 'macro'];
if (localStorage.getItem('penny.web.dock') !== '2') {
  const file = FILE_PREFIX + USER_DATA + '/presentation-settings.json', uniq = (...a) => [...new Set(a.flat())];
  try {
    const p = JSON.parse(localStorage.getItem(file) || '{"version":1,"presetVersion":8}');
    p.panels = uniq((p.panels || []).filter(k => !PC_PANELS.includes(k)), WEB_PANELS); p.panelOrder = uniq(WEB_PANELS, p.panelOrder || [], PC_PANELS); if (Array.isArray(p.panelAddable)) p.panelAddable = uniq(p.panelAddable, WEB_PANELS, PC_PANELS);
    localStorage.setItem(file, JSON.stringify(p)); for (const k of ['breadthTab', 'coinFlowTab', 'socialTab', 'verdictTab']) localStorage.setItem(`desk.${k}.v1`, '1');
  } catch (e) { console.warn('panels', e); }
  for (const [k, v] of Object.entries(localStorage)) if (k.startsWith('desktop.dock.v1.')) try {
    const d = JSON.parse(v), side = d.sides?.right, g = side?.group; if (!g || !PC_PANELS.includes(g.active)) continue;
    g.active = g.tabs.find(t => !PC_PANELS.includes(t)); side.collapsed = innerWidth < 1800; localStorage.setItem(k, JSON.stringify(d));
  } catch (e) { console.warn('dock', e); }
  localStorage.setItem('penny.web.dock', '1');
}
/*BAR_STORE*/
/*RECORDS*/
const isBars = p => p.startsWith(USER_DATA + '/crypto-history/');
// settings brought in from a file wait for the next start of this tab only (they can be larger than what is left of localStorage)
const PENDING = USER_DATA + '/bundle-pending.json', pendingPrefix='penny.workspace.bundle.'+window.pennyWorkspace.key+':', pendingShelf={getItem:k=>sessionStorage.getItem(pendingPrefix+k),setItem:(k,v)=>sessionStorage.setItem(pendingPrefix+k,v),removeItem:k=>sessionStorage.removeItem(pendingPrefix+k)}, shelfOf = p => p === PENDING ? pendingShelf : localStorage;
const enoent = p => Object.assign(new Error('ENOENT: ' + p), { code: 'ENOENT' });
const fs = {
  mkdirSync() {},
  existsSync: p => records.holds(p) ? records.get(p) !== undefined : shelfOf(p).getItem(FILE_PREFIX + p) !== null,
  statSync: p => ({ isFile: () => true, isDirectory: () => false, size: String(fs.readFileSync(p)).length }), rmSync: p => fs.unlinkSync(p),
  readdirSync: p => records.names(p),
  readFileSync(p) { const v = records.holds(p) ? records.get(p) : isBars(p) ? barStore.read(p) : shelfOf(p).getItem(FILE_PREFIX + p); if (v === null || v === undefined) throw enoent(p); return v; },
  // the modules write "<file>.tmp" and rename it: the temporary copy stays in memory, so a full storage fails at the rename
  writeFileSync(p, v) { if (/\.(tmp|import)$/.test(p)) memory.set(p, v); else if (records.holds(p)) records.set(p, v); else if (isBars(p)) barStore.write(p, v); else shelfOf(p).setItem(FILE_PREFIX + p, String(v)); },
  renameSync(a, b) { if (!memory.has(a)) throw enoent(a); const v = memory.get(a); memory.delete(a); fs.writeFileSync(b, v); },
  unlinkSync(p) { memory.delete(p); if (records.holds(p)) records.set(p); else if (!isBars(p)) shelfOf(p).removeItem(FILE_PREFIX + p); },
};
const path = { join: (...a) => a.join('/').replace(/\/+/g, '/'), dirname: p => p.slice(0, p.lastIndexOf('/')) || '/', basename: p => p.slice(p.lastIndexOf('/') + 1), isAbsolute: p => p.startsWith('/') };
const BufferShim = { byteLength: s => new TextEncoder().encode(s).length, from: v => v };
const processShim = { env: {}, argv: [], platform: 'web', versions: {}, resourcesPath: '/resources' };

// ---- ipc: main side and renderer side in one page
const handlers = new Map(), syncHandlers = new Map(), listeners = new Map(), unsupported = new Map();
const emit = (ch, ...args) => { for (const fn of [...(listeners.get(ch) || [])]) try { fn({ sender: webContents, senderId: 1, ports: [] }, ...carry(args)); } catch (e) { console.error(ch, e); } };
const webContents = { id: 1, send: emit, once() {}, on() {}, isDestroyed: () => false, getURL: () => location.href };
const mainWindow = { id: 1, webContents, isDestroyed: () => false, isVisible: () => !document.hidden, isMinimized: () => false };
const BrowserWindow = { getAllWindows: () => [mainWindow], fromWebContents: () => mainWindow };
const ipcMain = { handle: (ch, fn) => handlers.set(ch, fn), on: (ch, fn) => syncHandlers.set(ch, fn) };
const app = { getPath: () => USER_DATA, getVersion: () => VERSION, isPackaged: true, on() {}, whenReady: () => Promise.resolve() };
let hostReady = Promise.resolve();
// what a real process boundary would carry: data only (functions, AbortSignal, DOM objects are dropped)
function carry(v) {
  if (typeof v === 'function' || typeof v === 'symbol') return undefined;
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(carry);
  const proto = Object.getPrototypeOf(v);
  if (proto === null || Object.getPrototypeOf(proto) === null) { const o = {}; for (const k of Object.keys(v)) { const x = carry(v[k]); if (x !== undefined) o[k] = x; } return o; }
  if (v instanceof Error) return { message: v.message };
  try { return structuredClone(v); } catch { return undefined; }
}
const isKorean = () => { try { return JSON.parse(fs.readFileSync(USER_DATA + '/app-preferences.json')).language !== 'en'; } catch { return true; } };
/*INSTALLED_ONLY*/
const ipcRenderer = {
  async invoke(ch, ...args) {
    await hostReady;
    const fn = handlers.get(ch);
    if (!fn) { unsupported.set(ch, (unsupported.get(ch) || 0) + 1); askedInstalledApp(ch); return { ok: false, error: { message: NOTE(), code: 'WEB_UNSUPPORTED' } }; }
    return carry(await fn({ sender: webContents }, ...carry(args)));
  },
  send(ch, ...args) { const fn = syncHandlers.get(ch); if (fn) fn({ sender: webContents }, ...args); },
  sendSync(ch, ...args) { const fn = syncHandlers.get(ch), event = { sender: webContents, returnValue: undefined }; if (fn) fn(event, ...args); return event.returnValue; },
  on(ch, fn) { if (!listeners.has(ch)) listeners.set(ch, new Set()); listeners.get(ch).add(fn); return ipcRenderer; },
  once(ch, fn) { const once = (...a) => { ipcRenderer.removeListener(ch, once); fn(...a); }; return ipcRenderer.on(ch, once); },
  removeListener(ch, fn) { listeners.get(ch)?.delete(fn); return ipcRenderer; },
  removeAllListeners(ch) { listeners.delete(ch); return ipcRenderer; },
};
const contextBridge = { exposeInMainWorld(name, api) { Object.defineProperty(window, name, { value: Object.freeze(api), enumerable: true }); } };
const electron = { app, ipcMain, ipcRenderer, BrowserWindow, contextBridge, webUtils: { getPathForFile: f => { droppedFile = f; return 'dropped'; } }, dialog: {} };
const zlib = { gzipSync: v => v, gunzipSync: v => v };   // bar-store.js compresses
const strings = (key, values = {}) => { const k = isKorean() ? 'ko' : 'en', text = STRINGS[k][key] ?? STRINGS.ko[key] ?? key; return text.replace(/\{(\w+)\}/g, (m, n) => Object.hasOwn(values, n) ? String(values[n]) : m); };
const natives = { electron, fs, path, zlib, crypto: { randomUUID: () => crypto.randomUUID() }, './main-locale.cjs': { t: strings, language: () => isKorean() ? 'ko' : 'en' } };
natives.events = { EventEmitter: class { on(k, fn) { ((this.heard ||= {})[k] ||= []).push(fn); return this; } emit(k, v) { for (const fn of this.heard?.[k] || []) fn(v); return true; } } };   // for broker-engine.cjs
const loaded = new Map();
function requireModule(name) {
  if (Object.hasOwn(natives, name)) return natives[name];
  const id = name.replace(/^\.\//, '');
  if (loaded.has(id)) return loaded.get(id).exports;
  if (!MODULES[id]) throw new Error('web host: module not included: ' + name);
  const module = { exports: {} }; loaded.set(id, module);
  MODULES[id](module, module.exports, requireModule, processShim, BufferShim);
  return module.exports;
}

// ---- constants the page asks for at start
const ok = data => ({ ok: true, data });
const answer = (ch, fn) => handlers.set(ch, async (_e, p) => { try { return ok(await fn(p || {})); } catch (e) { return { ok: false, error: { message: e.message } }; } });
const json = (file, fallback) => { try { return JSON.parse(fs.readFileSync(USER_DATA + '/' + file)); } catch { return fallback; } };
const store = (file, value) => { fs.writeFileSync(USER_DATA + '/' + file + '.tmp', JSON.stringify(value)); fs.renameSync(USER_DATA + '/' + file + '.tmp', USER_DATA + '/' + file); return value; };
syncHandlers.set('app:test-mode', e => { e.returnValue = false; });
answer('window:context', () => ({ id: 1, detached: false, panelOnly: false, chartOnly: false }));
answer('window:render-visibility', () => ({ visible: !document.hidden, minimized: false }));
document.addEventListener('visibilitychange', () => emit('window:render-visibility', { visible: !document.hidden, minimized: false }));
answer('window:fullscreen', async () => { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); return { fullscreen: !!document.fullscreenElement }; });
// this page is always the newest version
for (const ch of ['update:state', 'update:check', 'update:auto']) answer(ch, () => ({ configured: true, enabled: true, auto: true, status: 'uptodate', version: VERSION, current: VERSION }));
const showWebVersion=()=>{const v=document.querySelector('#aboutVersion');if(v)v.textContent=VERSION+(isKorean()?' · 웹':' · web');}; if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',showWebVersion,{once:true});else showWebVersion();
answer('window:edit-tools', () => true);
answer('app:background-state', () => ({ enabled: false, quitting: false, tray: false, windows: 1, hidden: 0, notifications: 0, version: VERSION }));
answer('security:state', () => ({ enabled: false, locked: false }));
answer('app:open-link', p => { const u = new URL(LINKS[p.id] || (typeof p === 'string' ? p : p.url)); if (u.protocol !== 'https:') throw new Error('https only'); window.open(u.href, '_blank', 'noopener,noreferrer'); return true; });
const SETTINGS = { mockMode: false, accountSeq: '', liveOrdersEnabled: false, smoothRendering: true, wickDisplay: 'soft', priceView: 'body', sessionMode: 'all', notifications: true, theme: 'dark', accent: 'cyan', density: 'compact', defaultSymbol: 'BTCUSDT', hasClientId: false, hasClientSecret: false, encryptionAvailable: false };
const KEPT = { smoothRendering: v => typeof v === 'boolean', wickDisplay: v => ['original', 'soft', 'hidden'].includes(v), priceView: v => ['body', 'native'].includes(v), sessionMode: v => ['all', 'regular'].includes(v) };
const settings = () => ({ ...SETTINGS, ...json('settings.json', {}) });
answer('settings:get', settings);
answer('settings:save', p => { if (p.clientId || p.clientSecret) throw new Error(noBrowser('toss')); const next = json('settings.json', {}); for (const [k, valid] of Object.entries(KEPT)) if (Object.hasOwn(p, k) && valid(p[k])) next[k] = p[k]; store('settings.json', next); return settings(); });
answer('broker:subscribe', () => ({ state: 'idle' }));

// ---- watch list (same checks as watch:save of the desktop host)
const COLORS = ['red', 'orange', 'green', 'blue', 'purple', 'yellow', 'teal', 'pink', 'none', 'crypto', 'macro'];
const coin = (symbol, name) => ({ symbol, name, label: name.slice(0, 4), color: 'red', market: 'CRYPTO' });
const firstWatch = () => ({ revision: 0, items: [coin('BTCUSDT', 'Bitcoin'), coin('ETHUSDT', 'Ethereum'), coin('SOLUSDT', 'Solana'), coin('XRPUSDT', 'XRP'), coin('BNBUSDT', 'BNB')], names: { red: isKorean() ? '북마크' : 'Bookmarks' }, groupOrder: [...COLORS], removedGroups: COLORS.filter(c => c !== 'red'), groupsVersion: 1, seededVersion: 3 });
const watch = () => { const w = json('watchlist.json', null); return w && Array.isArray(w.items) ? w : firstWatch(); };
answer('watch:get', watch);
answer('watch:save', p => {
  const current = watch();
  if ((Number(p.revision) || 0) !== (Number(current.revision) || 0)) throw new Error(strings('ui.dc84beeee734'));
  if (!Array.isArray(p.items) || p.items.length > 500) throw new Error(strings('ui.8b8b13f85a28'));
  const items = p.items.map(i => ({ symbol: String(i.symbol || '').trim().toUpperCase(), name: String(i.name || i.symbol).slice(0, 60), label: Array.from(String(i.label || i.symbol)).slice(0, 4).join(''), color: COLORS.includes(i.color) ? i.color : 'none', ...(['MACRO', 'CRYPTO'].includes(i.market) ? { market: i.market } : {}) }));
  if (items.some(i => !/^[0-9A-Z.\-]{1,20}$/.test(i.symbol))) throw new Error(strings('ui.5b82b8d45349'));
  const known = list => [...new Set((Array.isArray(list) ? list : []).filter(k => COLORS.includes(k)))], names = {};
  for (const c of COLORS) names[c] = String(p.names?.[c] || c).slice(0, 30);
  const saved = store('watchlist.json', { revision: (Number(current.revision) || 0) + 1, items: [...new Map(items.map(i => [i.symbol + '|' + i.color, i])).values()], names, groupOrder: [...new Set([...known(p.groupOrder), ...COLORS])], removedGroups: known(p.removedGroups), groupsVersion: Math.max(0, Number(p.groupsVersion) || 0), seededVersion: Math.max(1, Number(p.seededVersion) || 3) });
  emit('watch:changed', saved); return saved; // the list on screen follows a change that came from the account
});

// ---- live coin bars: one socket per pair and interval, straight from the visitor's browser to Binance
const sockets = new Map(), owners = new Map();
const INTERVAL = { '1W': '1w', '1mo': '1M' };
function closeSocket(s) { s.closed = true; clearTimeout(s.timer); s.ws?.close(); sockets.delete(s.key); }
function unsubscribe(id) { const s = sockets.get(owners.get(id)); owners.delete(id); if (s) { s.ids.delete(id); if (!s.ids.size) closeSocket(s); } }
function connect(s) {
  if (s.closed) return;
  const tell = event => { for (const id of s.ids) emit('crypto:event', { subscriptionId: id, ...event }); };
  const ws = s.ws = new WebSocket(`wss://data-stream.binance.vision/ws/${s.symbol.toLowerCase()}@kline_${INTERVAL[s.interval] || s.interval}`);
  ws.onopen = () => { s.delay = 1000; tell({ type: 'state', state: 'connected' }); };
  ws.onmessage = e => { try { tell({ type: 'message', data: JSON.parse(e.data) }); } catch { /* not JSON */ } };
  ws.onclose = () => { if (s.closed) return; tell({ type: 'state', state: 'reconnecting' }); s.timer = setTimeout(() => connect(s), s.delay); s.delay = Math.min(30000, s.delay * 2); };
}
handlers.set('crypto:subscribe', async (_e, { subscriptionId, symbol, interval }) => {
  try {
    requireModule('./crypto-backend.cjs').validate(symbol, interval);
    if (symbol.startsWith('KRW-')) throw new Error(NOTE());
    if (owners.size >= 24) throw new Error('too many live charts');
    unsubscribe(subscriptionId);
    const key = symbol + '|' + interval; let s = sockets.get(key);
    if (!s) { s = { key, symbol, interval, ids: new Set(), delay: 1000, closed: false }; sockets.set(key, s); s.timer = setTimeout(() => connect(s), 100); }
    s.ids.add(subscriptionId); owners.set(subscriptionId, key);
    if (s.ws?.readyState === 1) setTimeout(() => emit('crypto:event', { subscriptionId, type: 'state', state: 'connected' }), 0);
    return { ok: true };
  } catch (e) { return { ok: false, error: { message: e.message } }; }
});
handlers.set('crypto:unsubscribe', async (_e, { subscriptionId }) => { unsubscribe(subscriptionId); return { ok: true }; });

// ---- price alerts: a note in the page, and a browser notification when the visitor allowed them (only while the page is open)
answer('alerts:notify', p => {
  const title = `${p.symbol || ''} ${p.title || (isKorean() ? '알림' : 'Alert')}`.trim().slice(0, 100), text = [p.interval, Number.isFinite(p.price) ? p.price : '', p.message].filter(Boolean).join(' · ').slice(0, 300);
  let host = document.getElementById('pennyWebNotes');
  if (!host) { host = document.createElement('div'); host.id = 'pennyWebNotes'; host.setAttribute('role', 'status'); document.body.append(host); }
  const note = document.createElement('div'), b = document.createElement('b'), t = document.createElement('span'), x = document.createElement('button');
  b.textContent = title; t.textContent = text; x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', isKorean() ? '닫기' : 'Close'); x.onclick = () => note.remove(); note.append(b, x, t);
  const can = typeof Notification === 'function';
  if (can && Notification.permission === 'default') { const on = document.createElement('button'); on.type = 'button'; on.className = 'on'; on.textContent = isKorean() ? '브라우저 알림 켜기' : 'Turn on browser notifications'; on.onclick = async () => { await Notification.requestPermission(); on.remove(); }; note.append(on); }
  while (host.children.length > 4) host.firstChild.remove();
  host.append(note); setTimeout(() => note.remove(), 30000);
  if (can && Notification.permission === 'granted') try { new Notification(title, { body: text, tag: String(p.alertId || title) }); } catch { /* phones allow this only from a service worker */ }
  return { shown: true };
});

// ---- pictures: every visible canvas of the area on the page background, with the chart name (page text is not part of it)
async function picture(p) {
  const r = p.rect && p.rect.width > 0 ? p.rect : { x: 0, y: 0, width: innerWidth, height: innerHeight }, dpr = devicePixelRatio || 1, bar = 30;
  const c = document.createElement('canvas'); c.width = Math.round(r.width * dpr); c.height = Math.round((r.height + bar) * dpr);
  const g = c.getContext('2d'), light = document.documentElement.dataset.style === 'light';
  await new Promise(done => { requestAnimationFrame(done); setTimeout(done, 150); });   // a hidden page draws no frames
  g.fillStyle = light ? '#ffffff' : '#141414'; g.fillRect(0, 0, c.width, c.height);
  for (const cv of document.querySelectorAll('canvas')) {
    const b = cv.getBoundingClientRect(), st = getComputedStyle(cv);
    if (!b.width || !b.height || st.visibility === 'hidden' || st.display === 'none') continue;
    const x = b.left - r.x, y = b.top - r.y;
    if (x >= r.width || y >= r.height || x + b.width <= 0 || y + b.height <= 0) continue;
    g.globalAlpha = Number(st.opacity) || 1; g.drawImage(cv, x * dpr, (y + bar) * dpr, b.width * dpr, b.height * dpr);
  }
  g.globalAlpha = 1; g.fillStyle = light ? '#ffffff' : '#141414'; g.fillRect(0, 0, c.width, bar * dpr);
  g.fillStyle = light ? '#1a1a1a' : '#e8e8e8'; g.font = `600 ${13 * dpr}px sans-serif`; g.textBaseline = 'middle';
  g.fillText(`${String(p.name || 'chart').slice(0, 60)}  ·  ${new Date().toLocaleString()}  ·  Penny Chart`, 10 * dpr, bar / 2 * dpr);
  const blob = await new Promise(done => c.toBlob(done, 'image/png'));
  if (!blob) throw new Error('empty picture');
  return { blob, width: c.width, height: c.height };
}
answer('capture:save', async p => {
  const shot = await picture(p), a = document.createElement('a'), d = new Date(), n = v => String(v).padStart(2, '0');
  a.href = URL.createObjectURL(shot.blob); a.download = `Penny-${String(p.name || 'chart').replace(/[^A-Za-z0-9_.-]+/g, '-').slice(0, 40)}-${d.getFullYear()}${n(d.getMonth() + 1)}${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}.png`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return { file: a.download, width: shot.width, height: shot.height };
});
answer('capture:copy', async p => { const shot = await picture(p); await navigator.clipboard.write([new ClipboardItem({ 'image/png': shot.blob })]); return { width: shot.width, height: shot.height }; });
answer('capture:reveal', () => ({}));

/*AI_DIRECT*/
/*STOCKS*/
/*FINER_BARS*/
/*DAYS*/
/*KEYS*/
/*WINDOWS*/
/*PANELS*/
/*DATA_PAGE*/
/*COMMANDS*/
requireModule('./bundle-files.cjs').applyPendingFiles(USER_DATA);
// ---- original modules, then the original preload
if (!fs.existsSync(USER_DATA + '/presentation-settings.json')) store('presentation-settings.json', { version: 1, presetVersion: 8 });   // no migration from old PC settings
requireModule('./crypto-backend.cjs').register({ ipcMain, app });
startKeys();
startWindows();
startPanels();
const cryptoBars = handlers.get('crypto:bars');
handlers.set('crypto:bars', async (e, p) => {
  const symbol = String(p?.symbol).toUpperCase(), valid = /^[0-9A-Z-]{1,30}$/.test(symbol) && /^\w{2,3}$/.test(p?.interval);
  if (valid) await barStore.prepare(path.join(USER_DATA, 'crypto-history', symbol + '_' + p.interval + '.json.gz'));
  return cryptoBars(e, p);
});
requireModule('./layout-store.cjs').register({ app, ipcMain });
requireModule('./presentation.cjs').register({ app, ipcMain, BrowserWindow });
for (const op of ['export', 'import']) handlers.delete('layout:' + op);   // file dialogs: later
// first visit: language of the browser, no first-run window
if (!fs.existsSync(USER_DATA + '/app-preferences.json')) store('app-preferences.json', { version: 1, uiSetupVersion: 1, language: /^ko\b/i.test(navigator.language) ? 'ko' : 'en', style: 'dark', startMode: 'basic' });
hostReady = requireModule('./app-preferences.cjs')();
// one-time notice of the PC app that makes no sense here
for (const [k, v] of Object.entries({ 'desktop.welcome.v1': 'done' })) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
if (!localStorage.getItem('desktop.options.tab')) localStorage.setItem('desktop.options.tab', 'preferences');
requireModule('preload.cjs');
const barAccess = Object.freeze(Object.fromEntries(['folder', 'backupFolder', 'pickFolder', 'reconnect', 'leaveFolder'].map(k => [k, barStore[k]]).concat([
  ['usage', async () => { const [a, b] = await Promise.all([barStore.usage(), dayStore.usage()]); return { available: a.available, count: a.count + b.count, bytes: a.bytes + b.bytes }; }],
  ['clear', async () => { await Promise.all([barStore.clear(), dayStore.clear()]); }]])));
const panelOf = id => id.endsWith('Panel') ? id.slice(0, -5) : '';
const pageAccess = Object.freeze({ open: id => panelOf(id) ? window.dockWorkspace?.show(panelOf(id)) : handlers.get(PAGES[id].open)(null, {}), name: id => (panelOf(id) ? PANEL_NOTES[panelOf(id)] : PAGES[id].name)[isKorean() ? 0 : 1], closeAll: () => { for (const id of [...pages.keys()]) closePage(id); }, forgetReports: () => records.forget() });
startDataPage();
document.documentElement.classList.add('penny-web');
// "data collected 2026-12-24 08:12": when the bars behind a panel were fetched, in the visitor's own time
const minuteOf = ms => { const d = new Date(ms), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const collectedAt = ms => ms ? say('데이터 수집 완료 ', 'data collected ') + minuteOf(ms) : '';
const collected = (symbols, before = ' · ') => { const text = collectedAt(dayStore.newest(symbols || [])); return text && before + text; };
// Mac keyboards: Command stands for Ctrl, except with the keys Safari, Chrome or macOS take themselves (tabs, reload, quit, settings, pictures of the screen)
const mac = /Mac|iPhone|iPad/.test(navigator.platform), OWN_KEYS = /^(Digit\d|Key[RTWNQHM]|Comma|Tab|Space|Backquote)$/;
const commandKey = e => mac && !OWN_KEYS.test(e.code || '');
const keyText = text => !mac || !/(Ctrl|Alt|Shift)\+/.test(text) ? text : text.replace(/((?:(?:Ctrl|Alt|Shift)\+)+)(클릭|click|[A-Z][a-z]+\d*|F\d+|[A-Z0-9]|[^\s\w가-힣])(?![a-z가-힣])/g, (all, mods, key) => {
  const control = /^([0-9RTWNQHM,`]|Tab|Space)$/.test(key);
  return (mods.includes('Ctrl') ? control ? '⌃' : '⌘' : '') + (mods.includes('Alt') ? '⌥' : '') + (mods.includes('Shift') ? '⇧' : '') + key;
});
window.pennyWeb = Object.freeze({ mac, commandKey, keyText, commands: pageCommands, modulePage: (...a) => modulePage(...a), refusal, signedIn: async () => !!member, stocksOpen: async () => { await stocksReady; return hasStocks(); },  version: VERSION, filePrefix: FILE_PREFIX, unsupported, isKorean, installedOnly, bars: barAccess, oldKeys: oldKeyAccess, aiNote, stocks: stockAccess, blocked, finerBars, noBrowser, child: childOf, pages: pageAccess, recentBar, collected, collectedAt });
