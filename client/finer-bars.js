// Replay: the shorter bars that make one bar grow (the PC app reads them from its saved history), from the start bar on.
const SECONDS = { '1m': 60, '15m': 900 };
async function finerBars(symbol, interval, from, to) {
  if (member && isStock(symbol) && SECONDS[interval] && to >= from) try { return (await rangeBars(symbolOf(symbol), interval, from, to, { most: 60000 })).bars; } catch (e) { console.warn('finer bars', e); return []; }
  if (!/^[0-9A-Z]{1,20}USDT$/.test(symbol) || !SECONDS[interval] || !(to >= from)) return [];
  const span = SECONDS[interval] * 1000, pages = Math.min(12, Math.ceil((to - from) / span) + 1), parse = requireModule('./crypto-backend.cjs').parse;
  const page = async i => {
    const url = new URL('https://data-api.binance.vision/api/v3/klines');
    for (const [k, v] of Object.entries({ symbol, interval, limit: 1000, startTime: (from + i * span) * 1000, endTime: Math.min(from + (i + 1) * span, to) * 1000 - 1 })) url.searchParams.set(k, v);
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('Binance ' + r.status); return parse(await r.json(), 'binance');
  };
  const out = [];
  try { for (let i = 0; i < pages; i += 4) out.push(...(await Promise.all([0, 1, 2, 3].filter(k => i + k < pages).map(k => page(i + k)))).flat()); } catch (e) { console.warn('finer bars', e); }
  return out;
}
