// Daily bars of many stocks, for the screener, the market compass and the strategy lab: many stocks in one request to Alpaca, kept in this browser
// and asked for again once a market day. Charts have their own store (stocks.js).
const dayStore = (() => {
  const RANGES = { 2: 731, 5: 1827 }, MONTH = 31, mem = new Map(), KEEP = 1500;
  try { indexedDB.deleteDatabase('penny-web-days'); } catch { /* the bars of the earlier source */ }
  let db = null; const open = () => db ||= new Promise((yes, no) => { const r = indexedDB.open('penny-web-days-2', 1); r.onupgradeneeded = () => r.result.createObjectStore('days'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
  const put = (s, rec) => { mem.delete(s); mem.set(s, rec); while (mem.size > KEEP) mem.delete(mem.keys().next().value); void open().then(d => d.transaction('days', 'readwrite').objectStore('days').put(rec, s)).catch(e => console.warn('days', e)); };
  async function load(symbols) {
    const want = symbols.filter(s => !mem.has(s)); if (!want.length) return;
    try { const d = await open(), store = d.transaction('days').objectStore('days'); await Promise.all(want.map(s => new Promise((yes, no) => { const r = store.get(s); r.onsuccess = () => { if (r.result?.b && !mem.has(s)) mem.set(s, r.result); yes(); }; r.onerror = () => no(r.error); }))); } catch (e) { console.warn('days', e); }
  }
  // the end of the last finished session (a holiday only costs one request more)
  const closes = {};
  function lastClose(symbol) {
    const kr = isKr(symbol), k = kr ? 'kr' : 'us'; if (closes[k] && Date.now() - closes[k].at < 30000) return closes[k].time;
    const clock = kr ? seoul : ny, end = kr ? 57600 : 59400; let t = nowSec();
    for (let i = 0; i < 8; i++) { const c = clock(t), day = new Date(c.date + 'T12:00:00Z').getUTCDay(); if (day % 6 && c.seconds >= end) { t = c.midnight + end; break; } t = c.midnight - 1; }
    closes[k] = { at: Date.now(), time: t }; return t;
  }
  const inSession = symbol => { const c = (isKr(symbol) ? seoul : ny)(nowSec()), day = new Date(c.date + 'T12:00:00Z').getUTCDay(); return day % 6 && c.seconds >= (isKr(symbol) ? 32400 : 34200) && c.seconds < (isKr(symbol) ? 57600 : 59400); };
  const fresh = (rec, symbol, years, live) => rec && rec.years >= years && rec.at / 1000 >= lastClose(symbol) && !(live && inSession(symbol) && Date.now() - rec.at > 1200000);

  // ---- requests: what is asked for within a moment goes out together; the rest of a list follows behind
  const jobs = new Map(); let active = 0, holdUntil = 0, timer = 0;
  function ask(symbol, range, soon) {
    const key = range + '|' + symbol; let j = jobs.get(key);
    if (!j) { j = { key, symbol, range, tries: 0, busy: false, soon }; j.promise = new Promise((yes, no) => { j.yes = yes; j.no = no; }); j.promise.catch(() => {}); jobs.set(key, j); }
    j.soon ||= soon; timer ||= setTimeout(pump, 25); return j.promise;
  }
  function pump() {
    timer = 0; const wait = holdUntil - Date.now(); if (wait > 0) { timer = setTimeout(pump, wait); return; }
    while (active < 2) {
      const idle = [...jobs.values()].filter(j => !j.busy), first = idle.find(j => j.soon) || idle[0]; if (!first) return;
      const same = idle.filter(j => j.range === first.range), batch = [...same.filter(j => j.soon), ...same.filter(j => !j.soon)].slice(0, 50);
      for (const j of batch) j.busy = true; active++; void send(batch, first.range).finally(() => { active--; timer ||= setTimeout(pump, 0); });
    }
  }
  const end = (j, value, error) => { jobs.delete(j.key); if (error) j.no(error); else j.yes(value); };
  async function send(batch, range) {
    let got, failed; try { await stocksReady; got = await alpacaDays(batch.map(j => j.symbol), range); } catch (e) { failed = e; }
    if (failed && failed.code !== 'key') holdUntil = Date.now() + (failed.status === 429 ? 15000 : 3000);
    for (const j of batch) {
      if (got) end(j, got.get(j.symbol) || []);
      else if (failed.code !== 'key' && ![401, 403].includes(failed.status) && ++j.tries < 4) { j.busy = false; holdUntil = Math.max(holdUntil, Date.now() + 1500 * j.tries); }
      else end(j, null, failed);
    }
  }
  const pack = (bars, years) => { const b = new Float64Array(bars.length * 6); bars.forEach((x, i) => b.set([x.time, x.open, x.high, x.low, x.close, x.volume], i * 6)); return { at: Date.now(), years, b }; };
  async function renew(symbol, years, soon) {
    const old = mem.get(symbol), n = old ? old.b.length : 0;
    if (n && old.years >= years && Date.now() - old.at < 20 * 86400000) {      // only the last month; a split changes the older prices too
      const got = await ask(symbol, MONTH, soon), at = got.length ? (() => { for (let i = 0; i < n; i += 6) if (old.b[i] === got[0].time) return i; return -1; })() : -1;
      if (at >= 0 && at < n - 6 && Math.abs(got[0].close / old.b[at + 4] - 1) < 0.02) { const add = pack(got, old.years), b = new Float64Array(at + add.b.length); b.set(old.b.subarray(0, at)); b.set(add.b, at); const rec = { ...add, b }; put(symbol, rec); return rec; }
    }
    const rec = pack(await ask(symbol, RANGES[years], soon), years); put(symbol, rec); return rec;
  }
  const running = new Map();
  const renewOnce = (symbol, years, soon) => { const k = symbol + '|' + years; let p = running.get(k); if (!p) { p = renew(symbol, years, soon).finally(() => running.delete(k)); running.set(k, p); } else if (soon) for (const r of [MONTH, RANGES[years]]) { const j = jobs.get(r + '|' + symbol); if (j) j.soon = true; } return p; };

  // ---- a list read one by one (the screener) or in parts (the compass): the rest of the list it belongs to is fetched ahead
  const lists = () => requireModule('./history-packs.cjs'); let missed = [];
  function ahead(symbols, years, live) {
    const now = Date.now(); missed = missed.filter(m => now - m.at < 15000); for (const s of symbols) if (!missed.some(m => m.s === s)) missed.push({ s, at: now });
    if (missed.length < 4) return; const recent = missed.slice(-6).map(m => m.s);
    const list = lists().filter(p => p.symbols.length > 20 && recent.every(s => p.symbols.includes(s))).sort((a, b) => a.symbols.length - b.symbols.length)[0]; if (!list) return;
    missed = []; const all = list.symbols.filter(s => isStock(s)), from = Math.max(0, all.indexOf(recent.at(-1)));
    void load(all).then(() => { for (const s of [...all.slice(from), ...all.slice(0, from)]) if (!fresh(mem.get(s), s, years, live)) renewOnce(s, years, false).catch(() => {}); });
  }
  // -> [{ bars: Float64Array of 6 numbers a bar } | { error }]; saved bars stand in when a request fails
  async function get(names, { years = 2, live = false } = {}) {
    const symbols = names.map(n => { try { return symbolOf(n); } catch { return ''; } }), known = [...new Set(symbols.filter(Boolean))]; await load(known);
    const stale = known.filter(s => !fresh(mem.get(s), s, years, live)), bad = new Map(); if (stale.length) ahead(stale, years, live);
    await Promise.all(stale.map(s => renewOnce(s, years, true).catch(e => { if (!mem.has(s) || e.code === 'key') bad.set(s, e); })));
    return symbols.map(s => !s ? { error: new Error(say('이 종목의 일봉은 웹에서 받을 수 없습니다.', 'Daily bars of this symbol are not available on the web.')) } : bad.has(s) ? { error: bad.get(s) } : { bars: mem.get(s)?.b || new Float64Array(0) });
  }
  // for a long list: bars are fetched and saved, and only those that were in use stay in memory
  async function fill(list, years) {
    const before = new Set(mem.keys()), failed = []; let rows = 0, out = false; await load(list);
    await Promise.all(list.map(async s => { try { const rec = fresh(mem.get(s), s, years) ? mem.get(s) : await renewOnce(s, years, false); if (rec.b.length) rows += rec.b.length / 6; else failed.push({ symbol: s, message: say('자료 없음', 'no data') }); } catch (e) { if (e.code === 'key') out = true; failed.push({ symbol: s, message: e.message }); } }));
    for (const s of list) if (!before.has(s)) mem.delete(s); return { rows, failed, member: out };
  }
  const candles = (symbol, b, limit = 5000, before = Infinity) => { let n = b.length / 6; while (n && b[(n - 1) * 6] >= before) n--; const make = candle(symbolOf(symbol), '1d'), out = []; for (let i = Math.max(0, n - limit); i < n; i++) { const k = i * 6; out.push(make({ time: b[k], open: b[k + 1], high: b[k + 2], low: b[k + 3], close: b[k + 4], volume: b[k + 5] })); } return out; };
  // when the newest of these stocks was last fetched (ms), 0 when none is at hand
  const newest = names => { let at = 0; for (const n of names) { try { at = Math.max(at, mem.get(symbolOf(n))?.at || 0); } catch { /* not a stock */ } } return at; };
  return {
    get, fill, candles, newest,
    async usage() { try { const d = await open(), n = await new Promise((yes, no) => { const r = d.transaction('days').objectStore('days').count(); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); }); return { count: n, bytes: n * 26000 }; } catch { return { count: 0, bytes: 0 }; } },
    async clear() { mem.clear(); const d = await open(); await new Promise((yes, no) => { const tx = d.transaction('days', 'readwrite'); tx.objectStore('days').clear(); tx.oncomplete = yes; tx.onerror = () => no(tx.error); }); },
  };
})();

// the newest day of the stocks in the search list: one request for up to twenty of them instead of ten years of bars for each
const recentBar = (() => {
  let queue = new Map(), timer = 0;
  const flush = async () => {
    timer = 0; const all = [...queue]; queue = new Map();
    for (let i = 0; i < all.length; i += 50) {
      const part = new Map(all.slice(i, i + 50));
      try { await stocksReady; const got = await alpacaDays([...part.keys()], 14); for (const [s, j] of part) j.yes(got.get(s)?.at(-1) || null); }
      catch (e) { for (const j of part.values()) j.no(e); }
    }
  };
  return s => { const had = queue.get(s); if (had) return had.promise; const j = {}; j.promise = new Promise((yes, no) => Object.assign(j, { yes, no })); queue.set(s, j); timer ||= setTimeout(flush, 80); return j.promise; };
})();
