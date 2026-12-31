// ---- commands for a program that drives the page (agent-bridge.mjs of the PC app; commands.mjs is the door): what the PC app's main
// process does for them. No orders, no accounts, no keys.
let modulePage = null;
// sub-tabs made from a file: the PC app's stores, kept in this browser (records). Nothing of them runs in this page.
{
  const kept = { handle: (ch, fn) => handlers.set(ch, async (...a) => { await records.ready(); return fn(...a); }) };
  requireModule('./extensions.cjs').register({ app, ipcMain: kept });
  answer('extensions:open-folder', () => { throw new Error(say('웹에는 받은편지함 폴더가 없습니다. JSON을 붙여넣어 추가하세요.', 'There is no inbox folder on the web. Paste the JSON instead.')); });
  let modulePageOf = null;
  requireModule('./modules.cjs').register({ app, ipcMain: kept, protocol: { handle: (_s, fn) => { modulePageOf = fn; } } });
  // a module's page: module-runner.html is an empty sandboxed page (own origin, no network); it asks for the text and becomes it
  modulePage = (frame, id, preview) => {
    const view = frame.ownerDocument.defaultView;
    const hand = async e => {
      if (!frame.isConnected) { view.removeEventListener('message', hand); return; }
      if (e.source !== frame.contentWindow || e.data?.pennyRunner !== 'ready') return;
      await records.ready(); const r = await modulePageOf({ url: `penny-module://${preview ? 'preview-' : ''}${id}/` });
      e.source.postMessage({ pennyPage: await r.text() }, '*');
    };
    view.addEventListener('message', hand); frame.src = 'module-runner';
  };
}
const TF_SEC = { '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '1d': 86400 };
// what this browser has kept; asks nobody
async function keptBars(symbol, tf) {
  if (!COIN.test(symbol)) { const s = series(symbol, tf); await s.ready; return s.bars; }
  const file = path.join(USER_DATA, 'crypto-history', symbol + '_' + tf + '.json.gz');
  try { await barStore.prepare(file); const v = JSON.parse(barStore.read(file)), list = Array.isArray(v) ? v : v?.bars; return Array.isArray(list) ? list.filter(b => b?.time) : []; } catch { return []; }
}
const pageCommands = {
  // bars of a symbol that is not on the chart
  async bars(symbol, interval, count) {
    const coin = COIN.test(symbol), tf = interval || '1d', can = coin ? ['1m', '5m', '15m', '30m', '1h', '4h', '1d'] : ['1m', '15m', '30m', '1h', '1d'];
    if (!coin && !isStock(symbol)) throw new Error(say('이 종목은 차트로 연 뒤 symbol 없이 읽으세요: ', 'Open this one as a chart and read it without symbol: ') + symbol);
    if (!coin) await allowed(symbol, true);
    if (!can.includes(tf)) throw new Error(say('이 종목에서 읽을 수 있는 interval: ', 'interval must be one of ') + can.join(', '));
    // stocks trade a part of the day and not on weekends: look back further
    const span = count * TF_SEC[tf] * (coin ? 1 : tf === '1d' ? 1.6 : 7) + (coin ? 0 : 6 * 86400), now = nowSec();
    const { bars } = await download(symbol, tf, Math.floor(now - span), now + 86400);
    return { symbol, interval: tf, source: coin ? 'binance' : sourceOf(symbol, tf).name(), provider: 'web', count: Math.min(count, bars.length), bars: bars.slice(-count).map(b => ({ t: b.time, o: b.open, h: b.high, l: b.low, c: b.close, v: b.volume })) };
  },
  // the whole daily history for a backtest, in the form of the PC app's saved candles
  async daily(symbol) {
    if (!COIN.test(symbol)) await allowed(symbol, true);
    const { bars } = await download(symbol, '1d', 0, nowSec() + 86400);
    return { candles: bars.map(b => ({ timestamp: new Date(b.time * 1000).toISOString(), openPrice: b.open, highPrice: b.high, lowPrice: b.low, closePrice: b.close, volume: b.volume })) };
  },
  tools: {
    async screenshot({ area = 'chart' } = {}) {
      const el = area === 'window' ? null : window.chartCapture?.target?.('chart'), r = el?.getBoundingClientRect?.();
      const shot = await picture({ rect: r && r.width > 8 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null, name: window.chartCapture?.name?.() });
      return { png: await base64Of(shot.blob), width: shot.width, height: shot.height };
    },
    async get_history_coverage({ symbols } = {}) {
      const list = (Array.isArray(symbols) ? symbols : []).slice(0, 20).map(s => String(s).toUpperCase()); if (!list.length) throw new Error(say('symbols가 필요합니다.', 'symbols is needed.'));
      const day = t => new Date(t * 1000).toISOString().slice(0, 10);
      return { place: 'browser', symbols: await Promise.all(list.map(async symbol => {
        const out = { symbol, kept: {} };
        for (const tf of COIN.test(symbol) ? ['1m', '5m', '15m', '30m', '1h', '4h', '1d'] : ['1m', '15m', '30m', '1h', '1d']) {
          const bars = await keptBars(symbol, tf);
          if (bars.length) out.kept[tf] = { bars: bars.length, from: day(bars[0].time), to: day(bars.at(-1).time) };
        }
        return out;
      })) };
    },
    // the same as Settings > Data > a period: one CSV file in the download folder (or the chosen one)
    async download_history({ symbols, from, to, interval = '1d' } = {}) {
      if (!Array.isArray(symbols) || !/^\d{4}-\d\d-\d\d$/.test(from) || !/^\d{4}-\d\d-\d\d$/.test(to)) throw new Error(say('symbols, from, to(YYYY-MM-DD)가 필요합니다.', 'symbols, from and to (YYYY-MM-DD) are needed.'));
      if (['running', 'stopping'].includes(ranges.state().status)) throw new Error(say('이미 받는 중입니다. download_status로 확인하세요.', 'A download is running: see download_status.'));
      return { ...await ranges.start({ symbols: symbols.slice(0, 20).join(','), from, to, interval }), next: say('download_status로 진행 상황을 확인하세요. 끝나면 CSV 파일로 저장됩니다.', 'See download_status. The bars are saved as a CSV file at the end.') };
    },
    async download_status() { return ranges.state(); },
  },
};
