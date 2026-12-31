// The PC app's separate windows (screener, market compass with the heatmap, Factory, backtest lab, TradingAgents) as pages lying over
// the charts, each with a tab beside the chart tabs at the top (a narrow screen has no room for those: there the page has its own title bar). Each is the original page in a frame; web/child.js hands it the functions the PC app's preload gives it.
const PAGES = {
  screener: { file: 'screener.html', open: 'screener:open', name: ['스크리너', 'Screener'] }, compass: { file: 'compass-window.html', open: 'compass:open', name: ['나침반', 'Compass'] },
  strategyLab: { file: 'strategy-lab.html', open: 'strategy-lab:open', name: ['Factory', 'Factory'] }, backtestLab: { file: 'backtest-lab.html', open: 'backtest-lab:open', name: ['백테스트', 'Backtest'] },
  tradingAgents: { file: 'trading-agents.html', open: 'trading-agents:open', name: ['TradingAgents', 'TradingAgents'] }, help: { file: 'help-chat.html', open: 'analysis:open', name: ['도움말', 'Help'] },
};
const pages = new Map(); let pageTop = 8000;
function letGo(page) { for (const off of page.offs) try { off?.(); } catch { /* gone with its page */ } page.offs.clear(); }
function closePage(id) { const page = pages.get(id); if (!page) return; letGo(page); page.box.remove(); pages.delete(id); page.tab.remove(); pageTabs.paint(); }
function hidePage(id) { const page = pages.get(id); if (!page || page.box.classList.contains('is-away')) return; if (page.box.contains(document.activeElement)) document.activeElement.blur(); page.box.classList.add('is-away'); page.box.inert = true; window.focus(); pageTabs.paint(); }
const hidePages = () => { for (const id of pages.keys()) hidePage(id); };
const pageTabs = {
  host: null,
  start() {
    const add = document.querySelector('#newWorkspace'), head = document.querySelector('#workspaceHeader'), charts = document.querySelector('#workspaceTabs'); if (this.host || !add || !charts) return;
    const host = this.host = document.createElement('div'); host.id = 'pageTabs'; host.setAttribute('role', 'tablist'); host.setAttribute('aria-label', say('기능 화면 탭', 'Feature tabs')); add.before(host);
    // a chart tab, the + and the other header buttons belong to the charts, so they come back to the front first
    head.addEventListener('click', e => { if (!host.contains(e.target) && !e.target.closest('.workspace-tab-close') && e.target.closest('button,a,[role=button],.app-mark,#topMarketTicker *')) hidePages(); }, true);
    const front = () => charts.querySelector('.workspace-tab.active')?.dataset.tabId; let active = front();
    new MutationObserver(() => { const now = front(); if (now && now !== active) { active = now; hidePages(); } }).observe(charts, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    new ResizeObserver(() => this.paint()).observe(head); addEventListener('resize', () => this.paint()); new MutationObserver(() => this.paint()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  },
  make(id, title) {
    const tab = document.createElement('div'), open = document.createElement('button'), close = document.createElement('button');
    tab.className = 'workspace-tab page-tab'; tab.dataset.page = id; open.type = close.type = 'button'; open.className = 'workspace-tab-open'; open.textContent = open.title = title; open.setAttribute('role', 'tab');
    close.className = 'workspace-tab-close'; close.textContent = '×'; close.title = say('닫기', 'Close'); close.setAttribute('aria-label', title + ' ' + close.title);
    open.onclick = () => frontPage(pages.get(id)); close.onclick = () => closePage(id); tab.onauxclick = e => { if (e.button === 1) { e.preventDefault(); closePage(id); } };
    tab.append(open, close); return tab;
  },
  paint() {
    if (!this.host) return;
    this.host.hidden = ![...pages.keys()].some(id => id !== 'compass' || !document.querySelector('#openCompass'));
    const tabbed = this.host.getClientRects().length > 0, fixed = document.querySelector('#openCompass'), bottom = Math.round(document.querySelector('#workspaceHeader').getBoundingClientRect().bottom); let any = false;
    for (const { id, box, tab } of pages.values()) {
      const front = !box.classList.contains('is-away'), shown = id === 'compass' && fixed ? fixed.getClientRects().length > 0 : tabbed, top = shown ? bottom : 0; any ||= front && shown; tab.classList.toggle('active', front); tab.firstChild.setAttribute('aria-selected', String(front));
      box.classList.toggle('has-tab', shown); box.style.top = top + 'px'; box.setAttribute('role', shown ? 'tabpanel' : 'dialog');
    }
    document.documentElement.classList.toggle('page-front', any);
    const compass = pages.get('compass'); fixed?.setAttribute('aria-pressed', String(!!compass && !compass.box.classList.contains('is-away')));
  },
};
// windows that lie loose over the charts: the options, the chart display list
function closeLoose() {
  if (document.querySelector('#pdsPop')) { window.pennyDisplayStyle?.close(); return true; }
  const options = document.querySelector('#optionsDialog'); if (options?.open) { options.close(); return true; }
  // a floating window closes itself while it has the focus; here the front one closes when nothing has it (after a click on an empty place)
  if (document.activeElement && document.activeElement !== document.body) return false;
  const front = [...document.querySelectorAll('dialog.pc-float[open]')].sort((a, b) => (+b.style.zIndex || 0) - (+a.style.zIndex || 0))[0];
  if (!front) return false; if (front.dispatchEvent(new Event('cancel', { cancelable: true }))) front.close(); return true;
}
// on a phone the side panel lies over the chart: the button that opened it closes it again
const RAIL_PANELS = { watchPanel: 'watch', newsPanel: 'news', aiPanel: 'ai', macroPanel: 'macro' };
addEventListener('click', e => {
  const key = innerWidth <= 700 && RAIL_PANELS[e.target.closest?.('[data-shelf-action]')?.dataset.shelfAction]; if (!key) return;
  const side = window.dockWorkspace?.getState?.().sides.right; if (!side?.visible || side.collapsed || side.group.active !== key) return;
  e.preventDefault(); e.stopImmediatePropagation(); window.dockWorkspace.collapseSide('right', true);
}, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && !document.querySelector('dialog:modal,#welcomeTour')) closeLoose(); });
function frontPage(page) {
  if (!page) return; for (const id of pages.keys()) if (id !== page.id) hidePage(id);
  closeLoose();
  page.box.classList.remove('is-away'); page.box.inert = false; page.box.style.zIndex = ++pageTop; pageTabs.paint(); page.tab.scrollIntoView({ block: 'nearest', inline: 'nearest' }); page.frame.focus();
}
function makePage(id, query) {
  const title = PAGES[id].name[isKorean() ? 0 : 1], box = document.createElement('section'), bar = document.createElement('header'), name = document.createElement('b'), frame = document.createElement('iframe');
  const button = (text, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.title = label; b.setAttribute('aria-label', label); b.onclick = fn; return b; };
  box.className = 'penny-page'; box.dataset.page = id; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', title); name.textContent = title; frame.title = title; frame.dataset.pennyPage = id;
  bar.append(name, button('–', say('차트로 돌아가기 (이 창은 그대로 둡니다)', 'Back to the charts (this window stays open)'), () => hidePage(id)), button('×', say('닫기', 'Close'), () => closePage(id)));
  const page = { id, box, frame, offs: new Set(), win: null, tab: pageTabs.make(id, title) }; pages.set(id, page); pageTabs.start(); pageTabs.host?.append(page.tab); box.append(bar, frame); document.body.append(box); frame.src = PAGES[id].file + query; return page;
}
// the pages that read stocks ask for the key first and open afterwards (market-ui.mjs); the screener works with coins as well
async function openPage(id, _p, query = '') {
  await stocksReady;
  if (!hasStocks() && !['help', 'screener'].includes(id)) { askKey('page:' + id); throw noKey(); }
  const page = pages.get(id) || makePage(id, query); frontPage(page); return page;
}
// the page has loaded its modules and can be told something
async function whenUp(page, name) { for (let i = 0; i < 200 && pages.get(page.id) === page; i++) { if (page.win?.[name]) { await page.win.ready?.catch?.(() => {}); return true; } await pause(100); } return false; }
async function chartOf({ symbol, exchange }) {
  symbol = String(symbol || '').toUpperCase(); if (!/^[0-9A-Z.\-]{1,24}$/.test(symbol)) throw new Error(say('종목 코드가 올바르지 않습니다.', 'Invalid symbol.'));
  const to = { symbol, ...(exchange ? { exchange } : {}) }; if (blocked(to)) return { opened: '' };
  hidePages(); await window.desktopUI.newTab(); await window.openChartSymbol(to); return { opened: symbol };
}

// ---- pictures of a page: its own HTML drawn on a canvas
const base64Of = blob => new Promise((yes, no) => { const f = new FileReader(); f.onload = () => yes(f.result.slice(f.result.indexOf(',') + 1)); f.onerror = () => no(f.error); f.readAsDataURL(blob); });
const fileOf = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return name; };
async function pagePicture(win, rect) {
  const doc = win.document, root = doc.documentElement, x = rect?.x || 0, y = rect?.y || 0, width = Math.ceil(rect?.width || root.clientWidth), height = Math.ceil(rect?.height || root.clientHeight), scale = Math.max(width, height) > 6000 ? 1 : Math.min(2, win.devicePixelRatio || 1);
  const copy = root.cloneNode(true), real = [...root.querySelectorAll('*')], twin = [...copy.querySelectorAll('*')];
  real.forEach((el, i) => {
    const c = twin[i];
    if (el.tagName === 'CANVAS') { const img = doc.createElement('img'), b = el.getBoundingClientRect(); for (const a of el.attributes) img.setAttribute(a.name, a.value); img.style.width = b.width + 'px'; img.style.height = b.height + 'px'; try { img.setAttribute('src', el.toDataURL()); } catch { /* left empty */ } c.replaceWith(img); }
    else if (el.tagName === 'INPUT') { c.setAttribute('value', el.value); c.toggleAttribute('checked', el.checked); }
    else if (el.tagName === 'SELECT') [...c.options].forEach((o, k) => o.toggleAttribute('selected', k === el.selectedIndex));
  });
  let css = '';
  for (const s of doc.styleSheets) try { if (s.disabled) continue; const text = [...s.cssRules].map(r => r.cssText).join('\n'); css += s.media.mediaText ? `@media ${s.media.mediaText}{${text}}\n` : text + '\n'; } catch { /* another site's sheet */ }
  copy.querySelectorAll('script,link,style,iframe,noscript,.compass-toast').forEach(e => e.remove());
  for (const img of copy.querySelectorAll('img')) { const src = img.getAttribute('src') || ''; if (src && !src.startsWith('data:')) try { const b = await (await fetch(new URL(src, doc.baseURI))).blob(); img.setAttribute('src', `data:${b.type};base64,` + await base64Of(b)); } catch { img.removeAttribute('src'); } }
  const style = doc.createElement('style'); style.textContent = css + '\n*{animation:none!important;transition:none!important}'; copy.querySelector('head').append(style); copy.style.width = root.clientWidth + 'px'; copy.style.height = root.clientHeight + 'px';
  const full = Math.ceil(Math.max(root.scrollHeight, y + height)), svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="${x} ${y} ${width} ${height}"><foreignObject x="0" y="0" width="${root.clientWidth}" height="${full}">${new XMLSerializer().serializeToString(copy)}</foreignObject></svg>`;
  const c = document.createElement('canvas'); c.width = width * scale; c.height = height * scale;
  const g = c.getContext('2d'), img = new Image(); g.fillStyle = win.getComputedStyle(doc.body).backgroundColor; g.fillRect(0, 0, c.width, c.height);
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await img.decode(); await pause(50); g.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise(done => c.toBlob(done, 'image/png')); if (!blob) throw new Error('empty picture');
  return { blob, width: c.width, height: c.height };
}

// ---- what a page gets: the PC app's functions, daily bars from the day store (days.js), pictures of itself
const reply = fn => async (...a) => { try { return ok(await fn(...a)); } catch (e) { return { ok: false, error: { message: e.message, ...(e.code ? { code: e.code } : {}) } }; } };
const dailyBars = how => async p => {
  const [r] = await dayStore.get([p.symbol], how); if (r.error) throw r.error;
  const before = Date.parse(p.before); return { candles: r.bars.length ? dayStore.candles(p.symbol, r.bars, Math.min(50000, Number(p.limit) || 5000), Number.isFinite(before) ? before / 1000 : Infinity) : [], local: { daily: r.bars.length / 6, aggregated: 0, closeOnly: 0 }, nextBefore: null, provider: 'toss', source: 'alpaca' };
};
function childOf(id, win) {
  const page = pages.get(id); if (!page) return null;
  letGo(page); page.win = win;
  const desk = { ...window.tossDesk }, here = () => page.win === win && pages.get(id) === page;
  for (const [k, real] of Object.entries(desk)) if (/^on[A-Z]/.test(k)) desk[k] = fn => { const off = real(v => { if (here()) fn(v); }); page.offs.add(off); return () => { page.offs.delete(off); off?.(); }; };
  const how = id === 'strategyLab' || id === 'backtestLab' ? { years: 5 } : { years: 2, live: id === 'screener' };
  const one = reply(dailyBars(how)), many = async list => { await dayStore.get(list.map(p => p.symbol), how); return Promise.all(list.map(one)); };
  Object.assign(desk, { getCompassHistory: one, getCompassHistoryBatch: many, getCachedHistoryBatch: many, getBrokerHistory: one, getBrokerCandles: p => one({ ...p, limit: 5000 }) });
  delete desk.lanChartCache;
  // other lengths come one stock at a time through the chart store: a long scan waits when the requests of the minute are used up
  const patient = fn => async p => { for (let i = 0; ; i++) { const r = await fn(p); if (r.ok || i > 7 || !here() || !/1분 뒤|in a minute/.test(r.error?.message || '')) return r; await pause(10000); } };
  for (const k of ['getCachedHistory', 'getCandles']) { const real = patient(desk[k]); desk[k] = p => p?.interval === '1d' && !COIN.test(p.symbol) ? one(p) : real(p); }
  desk.widgetQuotes = reply(async () => []);           // the VIX has no free source: the page goes on without it
  if (id === 'help') desk.openTour = () => { hidePages(); window.welcomeTour?.open(0); };
  if (id === 'tradingAgents') desk.aiModels = reply(async p => {           // without any key the engines are listed too: starting one asks for its key
    const r = await window.tossDesk.aiModels(p); if (!r.ok) throw new Error(r.error.message); const models = r.data.models.map(m => ({ ...m, provider: AI[m.engine]?.name }));
    if (!models.length) for (const [engine, a] of Object.entries(AI)) models.push({ engine, id: '', name: '', provider: a.name, variants: [], available: true });
    const mine = aiSettings().aiEngine; return { ...r.data, models: models.sort((a, b) => (b.engine === mine) - (a.engine === mine)) };
  });
  const keyed = () => { if (here()) win.dispatchEvent(new win.Event('penny:ai-keys')); }; addEventListener('penny:ai-keys', keyed); page.offs.add(() => removeEventListener('penny:ai-keys', keyed));
  desk.captureChart = reply(async p => {
    if (p.kind === 'copy') { const shot = await pagePicture(win, p.rect); await win.navigator.clipboard.write([new win.ClipboardItem({ 'image/png': shot.blob })]); return { width: shot.width, height: shot.height }; }
    const shot = await pagePicture(win, p.rect), d = new Date(), n = v => String(v).padStart(2, '0'), name = String(p.name || 'page').slice(0, 60);
    const file = p.folder ? `${p.folder} ${name}.png` : `Penny-${name}-${d.getFullYear()}${n(d.getMonth() + 1)}${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}.png`;
    return { file: say('다운로드', 'Downloads') + '/' + fileOf(shot.blob, file), width: shot.width, height: shot.height };
  });
  desk.captureData = reply(async p => ({ base64: await base64Of((await pagePicture(win, p.rect)).blob) }));
  const give = { tossDesk: Object.freeze(desk), pennyWeb: window.pennyWeb }, ask = ch => p => ipcRenderer.invoke(ch, p);
  if (id === 'strategyLab') give.strategyLab = { context: ask('strategy-lab:context'), exported: ask('strategy-lab:exported'), chart: ask('strategy-lab:chart') };
  if (id === 'backtestLab') give.backtestLab = { context: ask('backtest-lab:context'), chart: ask('backtest-lab:chart'), onApply: fn => { const h = (_e, p) => fn(p); ipcRenderer.on('backtest-lab:apply', h); page.offs.add(() => ipcRenderer.removeListener('backtest-lab:apply', h)); } };
  return give;
}

function startWindows() {
  const packs = ids => requireModule('./history-packs.cjs').filter(p => !ids || ids.includes(p.id)).map(p => ({ id: p.id, name: p.name, asOf: p.asOf, symbols: p.symbols }));
  answer('analysis:open', async p => { if (p.kind === 'help') await openPage('help', p); else await window.desk.selectTab('backtest'); return true; });
  // ---- screener
  const { normalizeSnapshot } = requireModule('./research-snapshot.cjs');
  answer('screener:open', async p => { const page = await openPage('screener', p); if (Object.keys(p).length) void whenUp(page, 'screenerEmbed').then(up => { if (up) emit('screener:apply', p); }); return true; });
  answer('screener:context', () => ({ packs: packs(['sp500', 'nasdaq100', 'dow30']), provider: 'toss' }));
  answer('screener:groups', () => ({ names: window.desk?.getWatch?.().names || {}, active: window.desk?.activeGroups?.() || null }));
  answer('screener:bookmark', p => {
    const list = (Array.isArray(p.symbols) ? p.symbols : []).map(s => String(s).toUpperCase()).filter(s => /^[0-9A-Z.\-]{1,20}$/.test(s)).slice(0, 500); if (!list.length) throw new Error(strings('ui.6417a66646b8'));
    if (!COLORS.includes(p.color)) throw new Error(strings('ui.a23296ab1ef7')); return window.desk.bookmarkMany(list, p.color);
  });
  answer('screener:ai', async p => {
    const q = String(p.text || '').trim().slice(0, 2000); if (!q) throw new Error(strings('ui.93aa9ef24b47'));
    const engine = AI[p.engine] ? p.engine : aiSettings().aiEngine; await aiNeeds(engine); return window.screenerAiRun(q, { engine, model: String(p.model || ''), context: String(p.context || '').slice(0, 6000) });
  });
  answer('screener:symbol-ai', async p => { if (!/^[0-9A-Z.\-]{1,20}$/.test(String(p.symbol || ''))) throw new Error(strings('ui.cd949058546a')); if (p.preset !== 'tradingAgents') hidePages(); return window.symbolAI?.ask(p.symbol, String(p.name || p.symbol).slice(0, 60), String(p.preset || '')); });
  answer('screener:ai-stop', () => window.screenerAiStop?.() ?? false);
  syncHandlers.set('screener:ai-forward', (_e, p) => emit('screener:ai-event', p));
  answer('screener:send-panels', async p => { const data = normalizeSnapshot(p), r = await window.researchWorkspace.receive(data); store('research-results.json', data); hidePage('screener'); return r; });
  answer('research:results', () => { try { return normalizeSnapshot(json('research-results.json', null)); } catch { return null; } });
  for (const ch of ['screener:chart', 'strategy-lab:chart', 'backtest-lab:chart', 'trading-agents:chart']) answer(ch, chartOf);

  // ---- market compass and heatmap
  answer('compass:open', async p => { const to = typeof p.page === 'string' && /^[a-z]{1,20}$/.test(p.page) ? p.page : '', had = pages.has('compass'), page = await openPage('compass', p, to ? '?page=' + to : ''); if (had && to) void whenUp(page, 'setCompassPage').then(up => { if (up) page.win.setCompassPage(to); }); return true; });
  answer('compass:context', () => ({ version: VERSION, provider: 'free', packs: packs(['sp500', 'nasdaq100', 'dow30', 'kospi', 'kosdaq']) }));
  answer('compass:open-options', () => { hidePages(); window.optionsTabs.open('compass'); return true; });
  answer('compass:send-ai', async p => {
    await aiNeeds(aiSettings().aiEngine); hidePages(); await window.desk.selectTab('ai'); await pause(250);
    const name = String(p.name || 'market-compass.png').slice(0, 80), run = window.aiPanel.ask(String(p.text || ''), p.image ? { payload: [{ name, type: 'image/png', size: Math.floor(p.image.length * 0.75), data: p.image }], names: [name] } : null);
    if (!run) throw new Error(say('AI가 다른 답을 쓰는 중입니다.', 'The AI is busy with another answer.')); return true;
  });

  // ---- Factory and the backtest lab
  const factory = requireModule('./factory.json');
  const labContext = () => { const w = window.desk?.getWatch?.(); return { packs: packs(), groups: { names: w?.names || {}, items: (w?.items || []).map(i => ({ symbol: i.symbol, color: i.color, market: i.market })) }, version: VERSION }; };
  answer('labs:catalog', () => [{ id: factory.id, moduleVersion: factory.version, state: 'enabled', name: factory.name, description: { ko: '전략을 구성하고 백테스트한 뒤 지표로 내보내는 실험 기능입니다.', en: 'An experimental tool for composing strategies, backtesting and exporting indicators.' } }]);
  answer('strategy-lab:open', async p => { await openPage('strategyLab', p, '?v=' + factory.version); return true; });
  answer('strategy-lab:context', labContext);
  answer('strategy-lab:exported', async p => { const id = typeof p.add === 'string' && /^[\w-]{1,60}$/.test(p.add) ? p.add : null, added = await window.strategyLabSync?.(id) ?? null; if (id) hidePages(); return { added }; });
  let preset = null;
  const clean = p => {
    const o = {}; if (typeof p.indicator === 'string' && /^(builtin|script|lab):[\w.\-:]{1,80}$/.test(p.indicator)) o.indicator = p.indicator;
    if (Array.isArray(p.symbols)) o.symbols = p.symbols.map(String).filter(s => /^[0-9A-Za-z.\-]{1,24}$/.test(s)).slice(0, 3000); if (p.label) o.label = String(p.label).slice(0, 40);
    if (Array.isArray(p.result?.rows)) o.result = p.result; return Object.keys(o).length ? o : null;
  };
  answer('backtest-lab:open', async p => { const next = clean(p), had = pages.has('backtestLab'); if (!had) preset = next; await openPage('backtestLab', p); if (had && next) emit('backtest-lab:apply', next); return true; });
  answer('backtest-lab:context', () => { const p = preset; preset = null; return { ...labContext(), preset: p }; });

  // ---- TradingAgents: the PC app's engine, with the visitor's own AI key
  natives['./market-data/sources.cjs'] = { marketOf: s => isKr(s) ? 'KR' : 'US' };
  natives['./market-data/merge.cjs'] = { candleDay: (_stamp, ms, market) => (market === 'KR' ? seoul : ny)(Math.floor(ms / 1000)).date };
  natives['./market-data/engine.cjs'] = { marketData: () => ({ async getDaily({ symbol, limit }) { const [r] = await dayStore.get([symbol], { years: limit > 480 ? 5 : 2, live: true }); if (r.error) throw r.error; return { candles: dayStore.candles(symbol, r.bars, limit), local: { scope: 'Alpaca' } }; } }) };
  app.openalgoNews = { async get({ market, query }) {
    const s = market === 'US' ? 'US stock market' : market === 'KR' ? '코스피' : symbolOf(query) + ' stock', xml = new DOMParser().parseFromString(await (await siteFetch('feed', { q: s, l: market === 'KR' ? 'ko' : 'en' })).text(), 'text/xml'), of = (n, t) => n.querySelector(t)?.textContent.trim() || '';
    return { source: 'Google News', query: s, items: [...xml.querySelectorAll('item')].slice(0, 25).map(n => ({ title: of(n, 'title').slice(0, 300), source: of(n, 'source').slice(0, 60), published: Number.isFinite(Date.parse(of(n, 'pubDate'))) ? new Date(of(n, 'pubDate')).toISOString() : '' })) };
  } };
  const TA = requireModule('./trading-agents.cjs'), dir = USER_DATA + '/trading-agents', runs = new Map(), jobs = new Map(); let asked = null;
  const bridge = {
    async start(sender, { engine, prompt, runId, model }) { const id = AI[engine] ? engine : aiSettings().aiEngine; await aiNeeds(id); const stop = new AbortController(); runs.set(runId, stop); void aiRun(id, runId, prompt, [], stop, { use: String(model || ''), say: e => sender.send('ai:event', e), whole: true }).finally(() => runs.delete(runId)); return { runId }; },
    cancel: runId => runs.get(runId)?.abort(),
  };
  const engine = TA.createEngine({ dir, llm: TA.createBridgeLlm({ getBridge: () => bridge, senderId: 1 }), data: TA.createAppData({ app, getRoot: () => null }) });
  const report = async id => { await records.ready(); id = String(id || ''); const v = TA.ID_RE.test(id) && records.get(`${dir}/${id}.json`); if (!v) throw new Error(say('보고서를 찾을 수 없습니다.', 'Report not found.')); return JSON.parse(v); };
  answer('trading-agents:open', async p => { const symbol = String(p.symbol || '').toUpperCase(), had = pages.has('tradingAgents'); if (/^[0-9A-Z.^=\-]{1,24}$/.test(symbol)) asked = { symbol, name: String(p.name || '').slice(0, 80) }; await openPage('tradingAgents', p); if (had && asked) { emit('trading-agents:event', { type: 'context', ...asked }); asked = null; } return true; });
  answer('trading-agents:context', () => { const w = window.grid?.active?.()?.widget, now = asked || { symbol: String(w?.symbol?.() || '').toUpperCase(), name: String(w?.name?.() || '').slice(0, 80) }; asked = null; return { ...now, date: TA.localDate(), language: isKorean() ? 'ko' : 'en' }; });
  answer('trading-agents:run', async p => {
    if (jobs.size >= 2) throw new Error(say('동시에 돌릴 수 있는 분석은 2개까지입니다.', 'At most 2 analyses can run at the same time.'));
    const opts = TA.normalizeOptions(p); await aiNeeds(AI[opts.engine] ? opts.engine : aiSettings().aiEngine); await Promise.all([records.ready(), keysRead]);
    const jobId = 'ta' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), stop = new AbortController(); jobs.set(jobId, stop);
    void engine.run({ ...opts, jobId }, e => emit('trading-agents:event', e), stop.signal).finally(() => jobs.delete(jobId)); return { jobId };
  });
  answer('trading-agents:cancel', p => { const j = jobs.get(String(p.jobId || '')); j?.abort(); return { cancelled: !!j }; });
  answer('trading-agents:history', async () => {
    await records.ready(); const rows = [];
    for (const n of records.names(dir)) try { const r = JSON.parse(records.get(`${dir}/${n}`)); rows.push({ id: n.slice(0, -5), symbol: r.symbol, name: typeof r.name === 'string' ? r.name.slice(0, 80) : '', date: r.date, createdAt: r.createdAt, rating: r.rating, engine: r.engine }); } catch { /* damaged */ }
    return rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  });
  answer('trading-agents:load', async p => TA.withSvg(await report(p.id)));
  answer('trading-agents:export', async p => { const r = await report(p.id), md = p.format === 'md'; return { path: fileOf(new Blob([md ? TA.toMarkdown(r) : TA.toHtml(r)], { type: md ? 'text/markdown' : 'text/html' }), `TradingAgents-${r.id}.${md ? 'md' : 'html'}`) }; });
  addEventListener('beforeunload', e => { if (jobs.size) { e.preventDefault(); e.returnValue = ''; } });      // a running analysis would be lost
}
