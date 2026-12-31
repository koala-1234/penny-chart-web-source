// Where stock prices come from: Alpaca, asked directly by this page with the visitor's own key. Without a key there are coins only.
// The key stays in this browser (penny-web-keys, see ai-direct.js) and never reaches our server, and no price passes through our server.
// US stocks only. Signing in has nothing to do with it. Prices only: nothing here places an order.
// A source has   before(symbol, tf, end, {limit, signal}) -> {bars, done}   the bars that start before `end`, oldest first
//                since(symbol, tf, from) -> bars, or null when that is too long ago to join what is saved
const COIN = /^[0-9A-Z]{1,20}USDT$/, INDEX = { KOSPI: '^KS11', KOSDAQ: '^KQ11' };
const isKr = s => /^\d[0-9A-Z]{5}$/.test(s) || Object.hasOwn(INDEX, s);
const isUs = s => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(s) && !/^KRW-/.test(s) && !COIN.test(s) && !isKr(s);
const isStock = isUs;                                       // Korean stocks are in the installed app
const say = (ko, en) => isKorean() ? ko : en, iso = sec => new Date(sec * 1000).toISOString(), nowSec = () => Math.floor(Date.now() / 1000);
const pause = ms => new Promise(done => setTimeout(done, ms));
const TF = { '1m': 60, '15m': 900, '30m': 1800, '1h': 3600, '1d': 86400 };
const symbolOf = v => { const s = String(v || '').trim().toUpperCase(), t = /^[A-Z]{1,5}-[A-Z]$/.test(s) ? s.replace('-', '.') : s; if (!isStock(t)) throw new Error(NOTE()); return t; };
const goodBar = b => Number.isFinite(b.time) && [b.open, b.high, b.low, b.close].every(v => Number.isFinite(v) && v > 0) && b.high >= Math.max(b.open, b.close) && b.low <= Math.min(b.open, b.close);

// ---- the key. member: signed in or not (account.mjs tells); it only decides where the workspace is saved
let member = null;
const KEYED = ['alpaca'], stockKeys = new Map(), hasStocks = () => stockKeys.has('alpaca');
const stocksReady = Promise.all(KEYED.map(id => aiKeys.get(id).then(k => { if (k?.id && k?.secret) stockKeys.set(id, k); }).catch(() => {})));
const noKey = () => Object.assign(new Error(say('미국 주식은 본인의 Alpaca 키를 넣으면 볼 수 있습니다.', 'US stocks need your own Alpaca key.')), { code: 'key' });
const askKey = (symbol = '') => dispatchEvent(new CustomEvent('penny:key-needed', { detail: symbol }));

// ---- time of the exchange
const nyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }), nyHours = new Map();
function ny(time) {
  const hour = Math.floor(time / 3600) * 3600; let c = nyHours.get(hour);
  if (!c) { const p = Object.fromEntries(nyFormat.formatToParts(new Date(hour * 1000)).map(x => [x.type, x.value])); c = { date: `${p.year}-${p.month}-${p.day}`, seconds: p.hour * 3600 + p.minute * 60 + +p.second }; if (nyHours.size > 5000) nyHours.clear(); nyHours.set(hour, c); }
  return { date: c.date, seconds: c.seconds + time - hour, midnight: hour - c.seconds };
}
const seoul = time => { const midnight = Math.floor((time + 32400) / 86400) * 86400 - 32400; return { date: iso(midnight + 32400).slice(0, 10), seconds: time - midnight, midnight }; };
const clockOf = symbol => isKr(symbol) ? seoul : ny;
const dayStart = date => ny(Date.parse(date + 'T05:00:00Z') / 1000).midnight;
let holidayRule = null;                                       // the rule of the PC app (market-session.mjs), exported by build.cjs
const usDay = async date => {
  holidayRule ||= import(new URL('./market-session.mjs', document.baseURI).href).then(m => m.usHolidays);
  const set = (await holidayRule)(Number(date.slice(0, 4))), d = new Date(date + 'T12:00:00Z'), week = d.getUTCDay(), md = date.slice(5);
  if (week === 0 || week === 6 || set.has(date)) return { date, regularMarket: null };
  // 13:00 close: the day after Thanksgiving, December 24, July 3
  const yesterday = new Date(d - 864e5).toISOString().slice(0, 10), short = md.startsWith('11-') && week === 5 && set.has(yesterday) || md === '12-24' || md === '07-03', at = dayStart(date);
  return { date, regularMarket: { startTime: iso(at + 9.5 * 3600), endTime: iso(at + (short ? 13 : 16) * 3600) } };
};
// is something trading now (with pre- and after-market)?
async function trading(symbol) {
  const c = clockOf(symbol)(nowSec()); return c.seconds >= 4 * 3600 && c.seconds < 20 * 3600 && !!(await usDay(c.date)).regularMarket;
}

// ---- what this site's server passes on: company filings, official bond yields, news feeds (api/market.mjs). No stock prices
async function siteFetch(route, params, signal) {
  let r; const limit = AbortSignal.timeout(20000);
  try { r = await fetch('/api/market/' + route + '?' + new URLSearchParams(params), { signal: signal ? AbortSignal.any([signal, limit]) : limit }); }
  catch (e) { if (signal?.aborted) throw e; throw new Error(say('서버에 연결하지 못했습니다.', 'Could not reach the server.')); }
  if (r.ok) return r;
  throw Object.assign(new Error(r.status === 429 ? say('요청이 너무 많습니다. 1분 뒤에 다시 됩니다.', 'Too many requests. It works again in a minute.') : say('지금은 자료를 받을 수 없습니다. 잠시 뒤 다시 해 주세요.', 'The data is not available right now. Please try again in a moment.')), { status: r.status });
}

// ---- Alpaca. Free plan: all exchanges (SIP) up to 15 minutes ago, IEX only for the minutes after that, 200 requests a minute
const ALPACA = 'https://data.alpaca.markets/v2/stocks/', ALPACA_LIVE = 'wss://stream.data.alpaca.markets/v2/iex', ALPACA_FROM = '2016-01-01T00:00:00Z';
const ALPACA_TF = { '1m': '1Min', '15m': '15Min', '30m': '30Min', '1h': '1Hour', '1d': '1Day' };
const sentAt = [];
async function alpacaGet(route, params, { key = stockKeys.get('alpaca'), signal } = {}) {
  if (!key) throw noKey();
  const url = new URL(ALPACA + route); for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) url.searchParams.set(k, v);
  for (let round = 0; ; round++) {
    for (;;) { while (sentAt.length && Date.now() - sentAt[0] > 60000) sentAt.shift(); if (sentAt.length < 170) break; await pause(Math.min(2000, 60100 - (Date.now() - sentAt[0]))); signal?.throwIfAborted(); }
    sentAt.push(Date.now());
    const limit = AbortSignal.timeout(20000); let r;
    try { r = await fetch(url, { headers: { 'APCA-API-KEY-ID': key.id, 'APCA-API-SECRET-KEY': key.secret }, signal: signal ? AbortSignal.any([signal, limit]) : limit }); }
    catch (e) { if (signal?.aborted) throw e; throw new Error(say('Alpaca에 연결하지 못했습니다. 인터넷 연결이나 광고 차단 프로그램을 확인해 주세요.', 'Could not reach Alpaca. Check the connection or an ad blocker.')); }
    if (r.ok) return r.json();
    if (r.status === 429 && round < 3) { await pause(5000 * (round + 1)); continue; }
    const text = String((await r.json().catch(() => ({}))).message || '').slice(0, 160);
    throw Object.assign(new Error(r.status === 401 ? say('Alpaca가 키를 받아 주지 않습니다. Key ID와 Secret Key를 확인해 주세요.', 'Alpaca did not accept the key. Check the Key ID and the Secret Key.')
      : r.status === 429 ? say('Alpaca 요청 한도를 넘었습니다. 1분 뒤에 다시 됩니다.', 'The Alpaca request limit was reached. It works again in a minute.') : 'Alpaca ' + r.status + (text ? ' · ' + text : '')), { status: r.status, text });
  }
}
const toBar = b => ({ time: Math.floor(Date.parse(b.t) / 1000), open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v || 0 });
async function alpacaBars(symbol, tf, params, options) {
  const r = await alpacaGet(encodeURIComponent(symbol) + '/bars', { timeframe: ALPACA_TF[tf], adjustment: 'all', feed: 'sip', ...params }, options);
  return { bars: (r.bars || []).map(toBar).filter(goodBar).sort((a, b) => a.time - b.time), next: r.next_page_token || null };
}
const recentMinutes = new Map();                              // the last minutes, from IEX only
const ALPACA_FIRST = { '1m': 1000, '15m': 2000, '30m': 2000, '1h': 3000, '1d': 10000 };
const alpaca = {
  id: 'alpaca', prefix: 'US-', late: 16 * 60, name: () => 'Alpaca',
  async before(symbol, tf, end, { signal } = {}) {
    const first = end === Infinity, r = await alpacaBars(symbol, tf, { start: ALPACA_FROM, end: iso(first ? nowSec() - alpaca.late : end - 1), limit: first ? ALPACA_FIRST[tf] : 10000, sort: 'desc' }, { signal }); return { bars: r.bars, done: !r.next };
  },
  async since(symbol, tf, from) {
    let token, page = 0; const got = [], end = iso(nowSec() - alpaca.late);
    do { const r = await alpacaBars(symbol, tf, { start: iso(from), end, limit: 10000, sort: 'asc', page_token: token }); got.push(...r.bars); token = r.next; } while (token && ++page < 8);
    return token ? null : got;
  },
  async minutes(symbol) {
    const hit = recentMinutes.get(symbol); if (hit && Date.now() - hit.at < 12000) return hit.rows;
    const rows = alpacaBars(symbol, '1m', { feed: 'iex', start: iso(nowSec() - alpaca.late - 60), limit: 100, sort: 'asc' }).then(r => r.bars).catch(() => []);
    recentMinutes.set(symbol, { at: Date.now(), rows }); if (recentMinutes.size > 100) recentMinutes.delete(recentMinutes.keys().next().value); return rows;
  },
};
const noSuch = new Set();
async function alpacaQuotes(symbols) {
  const out = new Map();
  for (let i = 0; i < symbols.length; i += 100) {
    let part = symbols.slice(i, i + 100).filter(s => !noSuch.has(s)), all, iex;
    const ask = feed => alpacaGet('snapshots', { symbols: part.join(','), feed });
    for (let round = 0; part.length && round < 6; round++) try { [all, iex] = await Promise.all([ask('delayed_sip').catch(e => { if (e.status === 400) throw e; return {}; }), ask('iex')]); break; } catch (e) {
      const bad = e.status === 400 && /invalid symbol:?\s*([A-Z0-9.\-]+)/i.exec(e.text)?.[1]?.toUpperCase(); if (!bad || !part.includes(bad)) throw e;
      noSuch.add(bad); part = part.filter(s => s !== bad);     // one unknown symbol fails the whole request
    }
    for (const s of part) {
      const a = all?.[s], b = iex?.[s], trade = [a?.latestTrade, b?.latestTrade].filter(t => t?.p > 0).sort((x, y) => Date.parse(y.t) - Date.parse(x.t))[0], main = a?.dailyBar ? a : b;
      if (trade && main?.dailyBar) out.set(s, { price: trade.p, time: new Date(Date.parse(trade.t)).toISOString(), day: toBar(main.dailyBar), previous: main.prevDailyBar ? toBar(main.prevDailyBar) : null });
    }
  }
  return out;
}

// ---- daily bars of many stocks in one go -> Map(symbol -> bars). Adjusted for splits only, as a close is usually quoted
async function alpacaDays(symbols, days) {
  const out = new Map(symbols.map(s => [s, []])), start = iso(nowSec() - days * 86400), end = iso(nowSec() - alpaca.late);
  let part = symbols.filter(s => !noSuch.has(s)), token, page = 0;
  while (part.length) {
    let r; try { r = await alpacaGet('bars', { symbols: part.join(','), timeframe: '1Day', adjustment: 'split', feed: 'sip', start, end, limit: 10000, page_token: token }); } catch (e) {
      const bad = e.status === 400 && /invalid symbol:?\s*([A-Z0-9.\-]+)/i.exec(e.text)?.[1]?.toUpperCase(); if (!bad || !part.includes(bad)) throw e;
      noSuch.add(bad); part = part.filter(s => s !== bad); continue;          // one unknown symbol fails the whole request
    }
    for (const [s, list] of Object.entries(r.bars || {})) out.get(s)?.push(...list.map(toBar).filter(goodBar));
    token = r.next_page_token; if (!token || ++page > 60) break;
  }
  return out;
}
const sourceOf = () => alpaca;
