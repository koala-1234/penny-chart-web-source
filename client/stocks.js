// Stocks in the browser: candles, quotes and live prices for the PC app's stock feed, from the sources in sources.js.
// ---- candles: one unbroken run of bars per source, symbol and length, kept on this computer
const seriesOf = new Map(), MOST = 250000;
function series(symbol, tf) {
  const src = sourceOf(symbol, tf), key = [src.id, symbol, tf].join('|'); let s = seriesOf.get(key);
  if (!s) {
    const file = path.join(USER_DATA, 'crypto-history', src.prefix + symbol.replace(/\./g, '-') + '_' + tf + '.json.gz');
    s = { symbol, tf, src, file, bars: [], tail: [], at: 0, start: false, reset: false, dirty: 0, queue: Promise.resolve() }; seriesOf.set(key, s);
    s.queue = s.ready = (async () => { await barStore.prepare(file); try { const list = JSON.parse(barStore.read(file)); if (Array.isArray(list)) s.bars = list.filter(goodBar); } catch { /* nothing saved */ } })();
  }
  return s;
}
const inTurn = (s, fn) => { const run = s.queue.then(fn); s.queue = run.catch(() => {}); return run; };
function keep(s) { if (s.bars.length > MOST) { s.bars = s.bars.slice(-MOST); s.start = false; } s.dirty ||= setTimeout(() => { s.dirty = 0; barStore.write(s.file, JSON.stringify(s.bars)); }, 1500); }
const below = (bars, end) => { let lo = 0, hi = bars.length; while (lo < hi) { const m = lo + hi >> 1; if (bars[m].time < end) lo = m + 1; else hi = m; } return lo; };
function fold(minutes, symbol, tf, cut) {
  const size = TF[tf], out = new Map();
  for (const b of minutes) {
    if (b.time + 60 <= cut) continue;
    let time = Math.floor(b.time / size) * size;
    if (tf === '1d') { const t = clockOf(symbol)(b.time); if (t.seconds < 34200 || t.seconds >= 57600) continue; time = t.midnight; }
    const g = out.get(time); if (!g) out.set(time, { ...b, time }); else { g.high = Math.max(g.high, b.high); g.low = Math.min(g.low, b.low); g.close = b.close; g.volume += b.volume; }
  }
  return [...out.values()];
}
const refresh = s => inTurn(s, async () => {
  if (Date.now() - s.at < 12000) return;
  const { symbol, tf, src } = s, cut = nowSec() - src.late, minutes = src.minutes(symbol);
  let fresh = !s.bars.length;
  if (!fresh) {
    const from = s.bars[Math.max(0, s.bars.length - 2)], got = await src.since(symbol, tf, from.time);
    // a split (with Alpaca also a dividend) changes every older price: the saved run is dropped and read again
    const same = got?.find(b => b.time === from.time);
    fresh = !got || !!same && s.bars.length > 1 && Math.abs(same.close / from.close - 1) > 0.0005;
    if (!fresh && got.length) { s.bars = [...s.bars.slice(0, below(s.bars, got[0].time)), ...got]; keep(s); }
  }
  if (fresh) { const had = s.bars.length, r = await src.before(symbol, tf, Infinity); s.bars = r.bars; s.start = r.done; if (had) { s.reset = true; setTimeout(() => redraw([symbol]), 1000); } keep(s); }
  s.tail = minutes ? fold(await minutes, symbol, tf, tf === '1m' ? (s.bars.at(-1)?.time ?? 0) + 60 : cut) : []; s.at = Date.now();
});
const older = (s, end, n, options = {}) => inTurn(s, async () => {
  while (s.bars.length && !s.start && below(s.bars, end) < n) {
    options.signal?.throwIfAborted();
    const r = await s.src.before(s.symbol, s.tf, s.bars[0].time, options);
    if (s.bars.length + r.bars.length > MOST) break;
    s.bars = [...r.bars, ...s.bars]; s.start = r.done; keep(s); options.onStep?.(s);
  }
});
function rows(s, end, n) {
  const hi = below(s.bars, end), list = s.bars.slice(Math.max(0, hi - n), hi);
  for (const t of s.tail) {
    if (t.time >= end) continue; const last = list.at(-1);
    if (!last || t.time > last.time) list.push({ ...t });
    else if (t.time === last.time) list[list.length - 1] = { ...last, high: Math.max(last.high, t.high), low: Math.min(last.low, t.low), close: t.close, volume: last.volume + t.volume };
  }
  return list.slice(-n);
}
const candle = (symbol, tf) => b => ({ timestamp: iso(b.time + (tf === '1m' ? 60 : 0)), openPrice: b.open, highPrice: b.high, lowPrice: b.low, closePrice: b.close, volume: b.volume, currency: isKr(symbol) ? 'KRW' : 'USD' });
// "before" is the label of a candle: the closing minute, or the midnight of the day
const endOf = (before, tf) => before && Number.isFinite(Date.parse(before)) ? Math.floor(Date.parse(before) / 1000) - (tf === '1m' ? 60 : 0) + 1 : Infinity;
const allowed = async (v, quiet) => { await stocksReady; const symbol = symbolOf(v); if (!hasStocks()) { if (!quiet) askKey(); throw noKey(); } return symbol; };
const redraw = symbols => { for (const symbol of new Set(symbols)) emit('market:minute-filled', { symbol, span: 1e12 }); };
const chartStocks = () => (window.grid?.cells?.() || []).map(c => String(c.widget.symbol())).flatMap(s => s.split(/[/*]| [+-] /)).map(s => s.trim()).filter(isStock);

answer('market:candles', async p => {
  const symbol = await allowed(p.symbol, p.background), tf = p.interval === '1d' ? '1d' : '1m', s = series(symbol, tf), end = endOf(p.before, tf), n = tf === '1m' ? 1000 : 2000;
  await refresh(s); await older(s, end, n);
  const page = rows(s, end, n), historyReset = s.reset || undefined; s.reset = false;
  if (!page.length && tf === '1d' && !p.before) throw new Error(say('이 종목의 시세가 없습니다: ', 'There are no prices for this symbol: ') + symbol);
  const more = page.length && !(s.start && page[0].time <= (s.bars[0]?.time ?? page[0].time));
  return { candles: page.map(candle(symbol, tf)), nextBefore: more ? iso(page[0].time + (tf === '1m' ? 60 : 0) - 1) : null, historyReset, provider: 'toss', source: s.src.id };
});
// what is already on this computer: the first paint, no request
answer('market:history', async p => { const symbol = await allowed(p.symbol, true), tf = p.interval === '1d' ? '1d' : '1m', s = series(symbol, tf); await s.ready; return { candles: rows(s, endOf(p.before, tf), Math.min(50000, Number(p.limit) || 1000)).map(candle(symbol, tf)), source: s.src.id }; });
answer('market:rollup', async p => {
  const symbol = await allowed(p.symbol, true), size = { '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400 }[p.interval]; if (!size) throw new Error('interval');
  const tf = size < 3600 ? p.interval : '1h', ratio = size / TF[tf], limit = Math.min(20000, Math.max(1, Number(p.limit) || 200)), end = Number.isFinite(p.before) ? p.before : Infinity, s = series(symbol, tf), n = limit * ratio + ratio;
  await refresh(s); await older(s, end, n);
  const list = rows(s, end, n), out = new Map();
  for (const b of list) { const time = Math.floor(b.time / size) * size, g = out.get(time); if (!g) out.set(time, { ...b, time }); else { g.high = Math.max(g.high, b.high); g.low = Math.min(g.low, b.low); g.close = b.close; g.volume += b.volume; } }
  const bars = [...out.values()]; if (ratio > 1 && list.length === n) bars.shift();     // its first part may be missing
  return bars.slice(-limit).map(b => [b.time, b.open, b.high, b.low, b.close, b.volume, b.high, b.low]);
});
// older pages of the other lengths (3m, 5m, 3h …)
answer('market:history-remote', async p => {
  const symbol = await allowed(p.symbol, true), m = /^(\d+)(m|h)$/.exec(p.interval), size = m ? m[1] * (m[2] === 'h' ? 3600 : 60) : 60, regular = p.sessionMode === 'regular';
  const tf = size % 1800 === 0 ? '30m' : size % 900 === 0 ? '15m' : '1m', end = Number(p.before) || Infinity, s = series(symbol, tf), n = Math.min(30000, Math.ceil((Math.min(5000, Number(p.limit) || 200) + 2) * size / TF[tf] * (regular ? 2.7 : 1)));
  await refresh(s); await older(s, end, n); const bars = rows(s, end, n), more = bars.length > 0 && !(s.start && bars[0].time === s.bars[0].time);
  return { bars, hasMore: more, source: s.src.id, baseSeconds: TF[tf] };
});
answer('market:fill-minute-gap', () => ({ queued: 0 }));
answer('market:session-calendar', async p => {
  if (p.market !== 'US' || !/^\d{4}-\d{2}-\d{2}$/.test(p.date)) return {};
  const near = async step => { for (let i = 1; i < 10; i++) { const d = await usDay(new Date(Date.parse(p.date + 'T12:00:00Z') + i * step * 864e5).toISOString().slice(0, 10)); if (d.regularMarket) return d; } return null; };
  return { today: await usDay(p.date), previousBusinessDay: await near(-1), nextBusinessDay: await near(1) };
});

// ---- quotes: the newest price, the change from the official close
const snapCache = new Map(), lastTick = new Map(); let snapTurn = Promise.resolve();
function snapshots(symbols) {                                  // one after the other: the watch list asks three questions about the same symbols at once
  const run = snapTurn.then(async () => {
    const want = [...new Set(symbols)], stale = []; for (const s of want) { const hit = snapCache.get(s); if (!hit || !document.hidden && Date.now() - hit.at > 8000) stale.push(s); }
    if (stale.length) { const got = await alpacaQuotes(stale); for (const s of stale) snapCache.set(s, got.has(s) ? { ...got.get(s), at: Date.now() } : { at: Date.now(), none: true }); }
    return new Map(want.map(s => { const q = snapCache.get(s), t = lastTick.get(s); return [s, q && !q.none && (t && Date.parse(t.time) > Date.parse(q.time) ? { ...q, ...t } : q)]; }).filter(([, q]) => q && !q.none));
  });
  snapTurn = run.catch(() => {}); return run;
}
// the close before a given market day
const closeBefore = (s, q, date) => { const day = clockOf(s)(q.day.time).date; return day < date ? q.day.close : day === date ? q.previous?.close : null; };
const stocksOnly = list => (Array.isArray(list) ? list : []).map(s => { try { return symbolOf(s); } catch { return ''; } }).filter(Boolean);
answer('market:quotes', async p => {
  await stocksReady; if (!hasStocks()) return [];
  const names = new Map(p.symbols.slice(0, 100).flatMap(s => stocksOnly([s]).map(u => [u, s]))); if (!names.size) return [];
  return [...await snapshots([...names.keys()])].map(([s, q]) => ({ symbol: names.get(s), lastPrice: q.price, previousClose: closeBefore(s, q, clockOf(s)(Date.parse(q.time) / 1000).date) || undefined, timestamp: q.time }));
});
answer('quotes:previousClose', async p => {
  await stocksReady; const items = (Array.isArray(p.items) ? p.items : []).filter(i => stocksOnly([i?.symbol]).length); if (!hasStocks() || !items.length) return [];
  const got = await snapshots(items.map(i => symbolOf(i.symbol))); return items.map(i => { const s = symbolOf(i.symbol), q = got.get(s), close = q && closeBefore(s, q, i.day); return { symbol: i.symbol, day: i.day, korean: isKr(s), ...(close > 0 ? { close, source: sourceOf(s).id } : {}) }; });
});
answer('quotes:lastSession', async p => {
  await stocksReady; const names = stocksOnly(p.items); if (!hasStocks() || !names.length) return [];
  const got = await snapshots(names); return names.filter(s => got.get(s)?.previous).map(symbol => { const q = got.get(symbol), c = clockOf(symbol)(q.day.time); return { symbol, price: q.day.close, previousClose: q.previous.close, day: c.date, time: iso(c.midnight + (isKr(symbol) ? 55800 : 57600)), source: sourceOf(symbol).id }; });
});
answer('widgets:feedDelay', async p => ({ source: sourceOf(symbolOf(p.symbol)).name() }));

// ---- live prices. Alpaca: trades of IEX, 8:00 to 17:00 New York time.
const live = { want: [], main: '', shown: '', sent: new Set(), ws: null, alpaca: 'idle', timer: 0, delay: 2000, polling: 0 };
const byAlpaca = () => live.want.slice(0, 30);
const stateNow = () => live.main ? live.alpaca : 'idle';
const tellState = error => { const state = stateNow(), key = state + '|' + (live.main && sourceOf(live.main).id) + '|' + (error || ''); if (key === live.shown) return; live.shown = key; emit('stream:event', { type: 'state', provider: 'toss', state, ...(error ? { error } : {}) }); };
const tick = (symbol, price, volume, timestamp) => { lastTick.set(symbol, { price, time: timestamp }); emit('stream:event', { type: 'message', provider: 'toss', topic: `trade:${isKr(symbol) ? 'KR' : 'US'}:${symbol}`, data: { symbol, price, volume, timestamp } }); };
function alpacaSend() {
  const want = new Set(byAlpaca()), add = [...want].filter(s => !live.sent.has(s)), drop = [...live.sent].filter(s => !want.has(s));
  if (drop.length) live.ws.send(JSON.stringify({ action: 'unsubscribe', trades: drop })); if (add.length) live.ws.send(JSON.stringify({ action: 'subscribe', trades: add })); live.sent = want;
}
function alpacaOpen() {
  clearTimeout(live.timer); const key = stockKeys.get('alpaca'); if (live.ws || !key || !byAlpaca().length) return;
  const ws = live.ws = new WebSocket(ALPACA_LIVE); let refused = '';
  ws.onmessage = e => {
    let list; try { list = JSON.parse(e.data); } catch { return; }
    for (const m of list) {
      if (m.T === 't' && m.p > 0) tick(m.S, m.p, m.s || 0, new Date(Date.parse(m.t)).toISOString());
      else if (m.T === 'success' && m.msg === 'connected') ws.send(JSON.stringify({ action: 'auth', key: key.id, secret: key.secret }));
      else if (m.T === 'success' && m.msg === 'authenticated') { live.delay = 2000; live.sent = new Set(); alpacaPoll(false); alpacaSend(); live.alpaca = 'connected'; tellState(); }
      else if (m.T === 'error' && m.code !== 405) { refused = m.code; ws.close(); }        // 406: another tab or program holds the one connection
    }
  };
  ws.onclose = () => { if (live.ws !== ws) return; live.ws = null; if (!byAlpaca().length) return; alpacaPoll(true); live.timer = setTimeout(alpacaOpen, refused ? 60000 : live.delay); live.delay = Math.min(60000, live.delay * 2); };
}
function alpacaPoll(on) {
  clearInterval(live.polling); live.polling = 0; if (!on) return;
  const once = async () => { const list = byAlpaca(); if (document.hidden || !list.length) return; try { for (const [s, t] of Object.entries((await alpacaGet('trades/latest', { symbols: list.join(','), feed: 'iex' })).trades || {})) if (t?.p > 0) tick(s, t.p, 0, new Date(Date.parse(t.t)).toISOString()); } catch (e) { console.warn('live prices', e); } };
  live.polling = setInterval(once, 5000); live.alpaca = 'polling'; tellState(); void once();
}
function liveUpdate() {
  if (!hasStocks()) live.want = [];
  if (live.ws && live.alpaca === 'connected') alpacaSend(); else if (!live.ws && !live.polling) alpacaOpen();
  if (!byAlpaca().length) { clearTimeout(live.timer); alpacaPoll(false); const ws = live.ws; live.ws = null; live.sent = new Set(); ws?.close(); live.alpaca = 'idle'; }
  tellState();
}
answer('stream:subscribe', async p => { await stocksReady; const charts = stocksOnly(p.chartSymbols); live.want = [...new Set([...charts, ...stocksOnly(p.symbols)])].slice(0, 60); live.main = stocksOnly([window.grid?.active?.()?.widget.symbol()])[0] || charts[0] || live.want[0] || ''; liveUpdate(); return { state: stateNow() }; });
answer('stream:state', () => ({ state: stateNow() }));
// the bars built from single trades or asked-for prices are replaced by the real ones, as far as they are out
setInterval(async () => { if (document.hidden || !hasStocks()) return; const list = [...new Set(chartStocks())]; for (const s of list) if (await trading(s)) { emit('stream:event', { type: 'resync', provider: 'toss' }); return; } }, 60000);

// ---- opening a symbol: coins for everybody, US stocks and ratios with them after adding an Alpaca key; the rest is in the installed app
function refusedAs(e) {       // '' | 'app' (not on the web) | 'key' (needs an Alpaca key)
  const s = String(e?.symbol || '').toUpperCase(), legs = s.split(/[/*]| [+-] /).map(x => x.trim()).filter(x => isKr(x) || !/^\d*\.?\d+$/.test(x));
  const macro = e?.market === 'MACRO' || /^(VIX|(US|JP|KR)(5|10|30)Y)$/.test(s);
  if (macro || !e || e.ai || e.market === 'KR' || !legs.length || !legs.every(x => COIN.test(x) || isStock(x))) return 'app';
  return hasStocks() || legs.every(x => COIN.test(x)) ? '' : 'key';
}
const refusal = async e => { await stocksReady; return refusedAs(e); };
function blocked(e) {
  const s = String(e?.symbol || '').toUpperCase(), why = refusedAs(e); if (!why) return false;
  if (why === 'app') { installedOnly(e?.name || s); return true; }
  void stocksReady.then(() => hasStocks() ? window.openChartSymbol(e) : askKey(s));
  return true;
}

// ---- a range of bars: for replay, and as a file
async function rangeBars(symbol, tf, from, to, { signal, onStep, most = MOST } = {}) {
  const s = series(symbol, tf), out = []; await refresh(s);
  if (s.src !== alpaca || s.bars.length && to >= s.bars[0].time) {      // it joins the saved run: the chart gets these bars as well
    while (!s.start && s.bars.length && s.bars[0].time > from && s.bars.length < most) { const had = s.bars[0].time; await older(s, Infinity, s.bars.length + 1, { signal }); onStep?.(s.bars.length, s.bars[0].time); if (s.bars[0].time === had) break; }
    if (s.src !== alpaca || s.start || s.bars[0].time <= from) return { bars: s.bars.slice(below(s.bars, from), below(s.bars, to)), saved: true };
  }
  let token; do { const r = await alpacaBars(symbol, tf, { start: iso(from), end: iso(Math.min(to - 1, nowSec() - alpaca.late)), limit: 10000, sort: 'asc', page_token: token }, { signal }); out.push(...r.bars); token = r.next; onStep?.(out.length, out.at(-1)?.time); } while (token && out.length < most);
  return { bars: out, saved: false };
}
async function coinRange(symbol, interval, from, to, { signal, onStep } = {}) {
  const got = new Map(); let before = Math.min(to, nowSec());
  while (before > from) {
    signal?.throwIfAborted(); const r = await handlers.get('crypto:bars')(null, { symbol, interval, countBack: 1000, before, noCache: true });
    if (!r.ok) throw new Error(r.error.message); if (r.data.stale) throw new Error(r.data.error); const list = r.data.bars; if (!list.length) break;
    for (const b of list) if (b.time >= from && b.time < to) got.set(b.time, b);
    onStep?.(got.size, list[0].time); if (!r.data.hasMore || list[0].time >= before) break; before = list[0].time;
  }
  return { bars: [...got.values()].sort((a, b) => a.time - b.time), saved: true };
}
const download = async (symbol, interval, from, to, options) => COIN.test(symbol) ? coinRange(symbol, interval, from, to, options) : rangeBars(await allowed(symbol, true), interval, from, to, options);

// ---- adding and erasing a key: everything starts over
function startOver() {
  seriesOf.clear(); snapCache.clear(); lastTick.clear(); live.shown = ''; clearTimeout(live.timer); alpacaPoll(false); const ws = live.ws; live.ws = null; live.sent = new Set(); live.alpaca = 'idle'; ws?.close(); paintGate();
  liveUpdate(); dispatchEvent(new Event('penny:stocks')); redraw(chartStocks()); window.watchTable?.refresh?.();
}
const paintGate = () => document.documentElement.classList.toggle('penny-coins', !hasStocks());
const setMember = value => { member = !!value; };
paintGate(); void stocksReady.then(() => { paintGate(); liveUpdate(); dispatchEvent(new Event('penny:stocks')); });
const KEY_SHAPE = { alpaca: [/^[A-Za-z0-9]{10,60}$/, /^[\x21-\x7e]{20,120}$/] };
// keys of what the web version no longer has (AI, Korean brokers): only listed and erased (old-keys.mjs)
const OLD_KEYS = { claude: 'Claude', codex: 'OpenAI', opencode: 'Gemini', kiwoom: ['키움증권', 'Kiwoom'], ls: ['LS증권', 'LS Securities'] };
const oldKeyAccess = Object.freeze({
  list: async () => { const out = []; for (const [id, n] of Object.entries(OLD_KEYS)) if (await aiKeys.get(id).catch(() => undefined)) out.push(Array.isArray(n) ? say(...n) : n); return out; },
  erase: async () => { for (const id of Object.keys(OLD_KEYS)) await aiKeys.remove(id); },
});

let alpacaCheck = null, alpacaBusy = false;
const alpacaState = () => {
  const k = stockKeys.get('alpaca');
  const test = k && alpacaCheck?.key === k ? alpacaCheck : null;
  return { configured: !!k, keyId: k ? '••••' + k.id.slice(-4) : '',
    status: !k ? 'off' : test ? test.ok ? 'on' : 'err' : 'wait',
    lastSuccess: test?.ok ? test.at : k?.verifiedAt || null, lastCheck: test?.at || null, error: test?.error || '' };
};
async function probeAlpaca(key) {
  try {
    const r = await alpacaBars('AAPL', '1d', { start: iso(nowSec()-14*86400), end: iso(nowSec()-20*60), limit: 20 }, { key });
    if (!r.bars.length) throw Object.assign(new Error(), {empty:true});
  } catch(e) {
    const text = e.empty ? say('Alpaca 시세 응답에 데이터가 없습니다. 잠시 뒤 다시 확인해 주세요.', 'Alpaca returned no price data. Try again later.')
      : [401,403].includes(e.status) ? say('Alpaca 인증 거부: Key ID, Secret Key 및 시세 권한을 확인하세요.', 'Alpaca rejected authentication. Check the Key ID, Secret Key and market-data permissions.')
      : e.status ? say('Alpaca 시세 요청 실패 (HTTP '+e.status+'). 잠시 뒤 다시 확인하세요.', 'Alpaca price request failed (HTTP '+e.status+'). Try again later.')
      : say('Alpaca에 연결하지 못했습니다. 인터넷 연결 또는 광고 차단 설정을 확인하세요.', 'Could not reach Alpaca. Check your connection or ad blocker.');
    throw new Error(text);
  }
}
async function verifyAlpaca(name, secret) {
  await stocksReady;
  if (alpacaBusy) throw new Error(say('이미 확인 중입니다.', 'A check is already running.'));
  const id = String(name||'').trim(), pw = String(secret||'').trim(), replace = !!(id||pw);
  const before = stockKeys.get('alpaca');
  const key = replace ? {id,secret:pw} : before;
  if (!key || (replace && !KEY_SHAPE.alpaca.every((re,i)=>re.test(i?pw:id)))) throw new Error(say('Key ID와 Secret Key를 모두 정확히 입력하세요.', 'Enter both a valid Key ID and Secret Key.'));
  alpacaBusy = true;
  try {
    try { await probeAlpaca(key); } catch(e) {
      if (!replace && stockKeys.get('alpaca') === before) alpacaCheck = {key, ok:false, at:Date.now(), error:e.message};
      throw e;
    }
    if (stockKeys.get('alpaca') !== before) throw new Error(say('저장된 키가 변경되었습니다. 다시 확인하세요.', 'The saved key changed. Try again.'));
    const at = Date.now();
    if (replace) {
      // The existing encrypted record is not touched until the new key provides real prices.
      key.verifiedAt = at;
      await aiKeys.set('alpaca', key);
      stockKeys.set('alpaca', key);
      alpacaCheck={key,ok:true,at};
      startOver();
    } else {
      alpacaCheck={key,ok:true,at};
    }
    return alpacaState();
  } finally { alpacaBusy=false; }
}

const stockAccess = Object.freeze({
  member: setMember, get open() { return hasStocks(); }, ready: stocksReady, isStock, isUs, isKr, download, sourceName: () => 'Alpaca',
  pollText: () => say('5초마다 갱신', 'every 5 s'),
  async state() { await Promise.all([hostReady, stocksReady]); return { member: !!member, keys: Object.fromEntries([...stockKeys].map(([id, k]) => [id, '••••' + k.id.slice(-4)])), live: stateNow() }; },
  alpacaState: async () => { await stocksReady; return alpacaState(); },
  verifyAlpaca,
  async remove(id) { if (!KEYED.includes(id)) return; if(alpacaBusy)throw new Error(say('확인 중에는 지울 수 없습니다.', 'Wait for the check to finish.')); await aiKeys.remove(id); stockKeys.delete(id); alpacaCheck=null; startOver(); },
});
