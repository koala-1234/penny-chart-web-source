// Bars for request.security(): the sandbox cannot reach the network, so when a Pine script asks for another symbol or timeframe
// the runner answers "needs" and the app fetches the bars here (stored history first, the chart's own bars when they are fine enough).
import {call, candleToBar, aggregateBars, bucketTime} from './toss-feed.mjs';
import {aggregateByBucket} from './script-geometry.mjs';
import {searchUniverse, lookupSymbol} from './universe.mjs';

// Pine timeframe string -> the app's interval ('1m' '5m' '1h' '1d' '1W' '1M' 'Nm' 'Nh' 'Nd'); null = not supported
export function normalizeTf(tf) {
  const s = String(tf == null ? '' : tf).trim();
  if (!s) return null;
  let m = /^(\d*)([SsDdWwMm]?)$/.exec(s);
  if (!m) return null;
  const n = m[1] === '' ? 1 : Number(m[1]), u = m[2].toUpperCase();
  if (!(n > 0)) return null;
  if (u === 'S') return null;
  if (u === 'D') return n === 1 ? '1d' : n + 'd';
  if (u === 'W') return n === 1 ? '1W' : null;
  if (u === 'M') return n === 1 ? '1M' : null;
  return n % 60 === 0 ? (n / 60) + 'h' : n + 'm';
}
const secondsOf = iv => {
  if (iv === '1d') return 86400; if (iv === '1W') return 604800; if (iv === '1M') return 2592000;
  const m = /^(\d+)([mhd])$/.exec(iv); return m ? Number(m[1]) * (m[2] === 'h' ? 3600 : m[2] === 'd' ? 86400 : 60) : 0;
};
const isDailyUp = iv => iv === '1d' || iv === '1W' || iv === '1M' || /^\d+d$/.test(iv);

function resolve(query) {
  const raw = String(query || '').trim();
  const q = raw.includes(':') ? raw.slice(raw.lastIndexOf(':') + 1) : raw;   // "NASDAQ:QQQ" -> "QQQ"
  const code = q.toUpperCase();
  return lookupSymbol(code)?.symbol || searchUniverse(q, 1)[0]?.symbol || code;
}
const mode = () => document.querySelector('#mode')?.value || 'toss';
async function history(symbol, interval, limit) {
  const p = mode();
  const data = await call(p === 'toss' ? 'getCachedHistory' : 'getBrokerHistory', { symbol, interval, limit, count: limit, adjusted: true, background: true, provider: p });
  return (data?.candles || []).map(c => candleToBar(c, interval)).filter(b => Number.isFinite(b.time)).sort((a, b) => a.time - b.time);
}
const columns = rows => ({
  time: rows.map(b => b.time), open: rows.map(b => b.open), high: rows.map(b => b.high), low: rows.map(b => b.low), close: rows.map(b => b.close), volume: rows.map(b => b.volume || 0)
});
const cache = new Map();   // key -> {at, cols}

// -> {time,open,high,low,close,volume} (seconds / numbers) or null when no data could be found
// 3.3.40 (user): "PENNY:BREADTH_SP1500" / "PENNY:BREADTH_SP500" = the app's own daily advance ratio advancing/(advancing+declining) of that universe,
// counted in the main process from stored daily bars (breadth-universe.cjs). OHLC are all the ratio; volume = advancing+declining.
// "PENNY:BREADTH_HO_SP1500" / "_SP500": the Hindenburg Omen per session (breadth-signals.mjs hoSeries): open = new highs share, high = new lows
// share (of the counted stocks), low = 1 inside the 30-session warning, close = trigger (1, 2 confirmed, else 0), volume = 1 on a qualifying day.
const BREADTH = /^PENNY:BREADTH_(?:(HO)_)?(SP1500|SP500)$/i;
async function breadthColumns(universe, iv, kind) {
  const data = await call('breadth', { universe: universe.toLowerCase() });
  if (kind === 'HO') {
    const {computeBreadthSignals} = await import('./breadth-signals.mjs');
    let rows = computeBreadthSignals(data?.days || []).hoSeries.map(x => ({ time: Date.parse(x.date + 'T00:00:00Z') / 1000, open: x.nh ?? NaN, high: x.nl ?? NaN, low: x.warn, close: x.trig, volume: x.qual })).filter(b => Number.isFinite(b.time));
    if (rows.length && iv !== '1d') rows = [];
    return rows;
  }
  let rows = (data?.days || []).map(([day, adv, dec]) => { const r = adv / (adv + dec); return { time: Date.parse(day + 'T00:00:00Z') / 1000, open: r, high: r, low: r, close: r, volume: adv + dec }; }).filter(b => Number.isFinite(b.time) && Number.isFinite(b.close));
  if (rows.length && iv !== '1d') rows = isDailyUp(iv) ? aggregateBars(rows, iv, 'SPY') : [];
  return rows;
}
export async function fetchSecurity({ symbol, tf, chartSymbol, chartBars }) {
  const iv = normalizeTf(tf);
  if (!iv) return null;
  const breadth = BREADTH.exec(String(symbol || '').trim());
  if (breadth) {
    const kind = (breadth[1] || '').toUpperCase(), key = 'BREADTH|' + kind + '|' + breadth[2].toUpperCase() + '|' + iv, hit = cache.get(key);
    if (hit && Date.now() - hit.at < 600000) return hit.cols;
    let rows = null;
    try { rows = await breadthColumns(breadth[2], iv, kind); } catch { rows = null; }
    if (!rows || !rows.length) return null;
    const cols = columns(rows);
    cache.set(key, { at: Date.now(), cols });
    return cols;
  }
  const sym = resolve(symbol), own = sym === chartSymbol || sym === resolve(chartSymbol);
  const key = sym + '|' + iv + '|' + (own ? chartBars?.length : 0);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 30000) return hit.cols;
  let rows = null;
  try {
    const chartStep = chartBars && chartBars.length > 1 ? Math.max(1, Number(chartBars[chartBars.length - 1].time) - Number(chartBars[chartBars.length - 2].time)) : 0;
    if (isDailyUp(iv)) {
      try { rows = await history(sym, '1d', 50000); if (rows.length && iv !== '1d') rows = aggregateBars(rows, iv, sym); } catch { rows = null; }
    }
    if ((!rows || rows.length < 2) && own && chartStep && chartStep <= secondsOf(iv)) {
      const own15 = chartBars.map(b => ({ time: Number(b.time), open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume }));
      // aggregateBars() returns '1d' input unchanged (it expects daily rows): intraday chart bars must be grouped into days here, otherwise request.security(..., 'D', ...) gives every bar its own "daily" bar and the levels jitter
      rows = iv === '1d' && chartStep < 86400 ? aggregateByBucket(own15, t => bucketTime(t, '1d', sym)) : aggregateBars(own15, iv, sym);
    }
    if ((!rows || rows.length < 2) && !isDailyUp(iv)) {
      try { rows = await history(sym, '1m', 30000); if (rows.length && iv !== '1m') rows = aggregateBars(rows, iv, sym); } catch { rows = null; }
    }
  } catch { rows = null; }
  if (!rows || !rows.length) return null;
  const cols = columns(rows);
  cache.set(key, { at: Date.now(), cols });
  while (cache.size > 24) cache.delete(cache.keys().next().value);
  return cols;
}
export const emptyColumns = () => ({ time: [], open: [], high: [], low: [], close: [], volume: [] });
