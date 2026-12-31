// The side panels of the PC app: news, rates and futures, coin flow, market breadth, CFTC positions. The PC app's own modules do the work;
// what a browser may not read directly comes through this site's server (api/market.mjs), the rest straight from its source.
// the address a PC module asks for -> this site's request with the same answer
async function site(address, options) {
  const u = new URL(address), q = k => u.searchParams.get(k), signal = options?.signal;
  if (u.hostname === 'www.mof.go.jp') return siteFetch('file', { id: u.pathname.includes('_all') ? 'jgball' : 'jgb' }, signal);
  if (u.hostname === 'news.google.com') return siteFetch('feed', { q: q('q'), l: q('hl') === 'ko' ? 'ko' : 'en' }, signal);
  const feed = requireModule('./stock-news.cjs').SOURCES.find(x => x.url === address); if (feed) return siteFetch('feed', { id: feed.id }, signal);
  throw new Error(NOTE());
}
natives['web-fetch'].site = site;
Object.assign(natives, { 'node:fs': fs, 'node:path': path, './yahoo-auth.cjs': {}, 'fs/promises': { readFile: async p => { await records.ready(); return fs.readFileSync(p); }, mkdir: async () => {}, writeFile: async (p, v) => fs.writeFileSync(p, v), rename: async (a, b) => fs.renameSync(a, b) } });

// official closes of US Treasury yields, two years
async function treasury(id) {
  const year = new Date().getUTCFullYear(), points = [];
  for (const text of await Promise.all([year - 1, year].map(async y => (await siteFetch('file', { id: 'treasury', y })).text()))) {
    const [head, ...lines] = text.trim().split(/\r?\n/).map(l => l.split(',').map(x => x.replace(/"/g, '').trim())), col = name => head.indexOf(name), two = col('2 Yr'), ten = col('10 Yr');
    for (const c of lines) { const [m, d, y] = c[0].split('/'), v = id === 'US10Y2Y' ? +(c[ten] - c[two]).toFixed(2) : id === 'US2Y' ? +c[two] : NaN; if (y && v && Number.isFinite(v)) points.push({ time: Date.parse(`${y}-${m}-${d}T00:00:00Z`) / 1000, value: v }); }
  }
  return { points: points.sort((a, b) => a.time - b.time), source: say('미국 재무부', 'US Treasury') };
}

const PANEL_NOTES = {              // the panels that read stocks
  compass: ['나침반', 'Compass', '미국 증시의 추세, 섹터 흐름, 시장 폭 신호를 요약합니다.', 'The trend of the US market, its sectors and the breadth signals in short.'],
};
function startPanels() {
  // ---- rates, futures, currencies, indices: the ticker, the macro panel and their charts
  const { CATALOG, create } = requireModule('./market-widgets.cjs'); let made = null;
  const widgets = async () => { await records.ready(); return made ||= create(USER_DATA + '/market-widgets', { macro: treasury }); };
  answer('widgets:catalog', () => Object.entries(CATALOG).map(([id, v]) => ({ id, name: v.name, unit: v.unit, group: v.group, aka: v.aka, world: !!v.world, quote: !!v.quoteOnly })));
  answer('widgets:quotes', () => []);
  answer('widgets:chart', async p => (await widgets()).history(p));
  const delay = handlers.get('widgets:feedDelay');
  handlers.set('widgets:feedDelay', async (e, p) => {
    const info = p?.exchange === 'MACRO' && CATALOG[String(p.symbol).toUpperCase()]; if (!info) return delay(e, p);
    return ok({ source: say('공식 자료', 'official data') });
  });

  // ---- headlines: title, publisher and the link to the article
  const news = requireModule('./stock-news.cjs').create(USER_DATA + '/market-widgets');
  answer('news:get', p => news.get(p));
  answer('news:open', url => { const u = new URL(url); if (u.protocol !== 'https:') throw new Error('https only'); window.open(u.href, '_blank', 'noopener,noreferrer'); return true; });

  // ---- coin flow: the exchanges answer the browser directly. Coinalyze does not, so its cards stay without data
  requireModule('./coin-flow.cjs').register({ ipcMain, app });
  answer('coinflow:configure', () => { throw new Error(noBrowser('coinalyze')); });
  requireModule('./cftc-cot.cjs').register({ ipcMain, app });
  const cot = handlers.get('cot:history'); handlers.set('cot:history', async (e, p) => { await records.ready(); return cot(e, p); });

  // the daily bars of the compass panel, the sector rotation and the Korean market verdict
  const daily = reply(dailyBars({ years: 2 }));
  handlers.set('compass:history', (_e, p) => daily(p));
  for (const ch of ['broker:history', 'broker:candles']) handlers.set(ch, (_e, p) => daily({ ...p, limit: ch.endsWith('candles') ? 5000 : p?.limit }));
  handlers.set('compass:history-batch', async (_e, list) => { await dayStore.get(list.map(p => p.symbol), { years: 2 }); return Promise.all(list.map(daily)); });

  // ---- market breadth, counted from the daily bars the compass and the screener use
  const B = requireModule('./breadth-universe.cjs'), members = B.packSymbolsFor(requireModule('./history-packs.cjs'));
  const breadth = B.createBreadthUniverse({ symbolsFor: members, cacheDir: USER_DATA + '/breadth-v1', readDaily: async (s, { limit }) => { const [r] = await dayStore.get([s], { years: 2 }); if (r.error) throw r.error; return dayStore.candles(s, r.bars, limit); } });
  answer('market:breadth', async p => { await Promise.all([records.ready(), stocksReady]); if (!hasStocks()) throw noKey(); return breadth.get(p.universe); });

  // ---- without a key these panels hold one line and the button instead of empty lists; the panel is opened again afterwards
  const putLoginCards = () => {
    const put = () => { for (const id of Object.keys(PANEL_NOTES)) { const tab = document.querySelector(`#${id}Tab`); if (!tab || tab.querySelector(':scope>.penny-login')) continue;
      const box = document.createElement('div'), text = document.createElement('p'), go = document.createElement('button'); box.className = 'penny-login'; go.type = 'button'; go.className = 'pl-main';
      text.textContent = PANEL_NOTES[id][isKorean() ? 2 : 3]; go.textContent = say('Alpaca 키 넣고 보기', 'Add an Alpaca key to see it'); go.onclick = () => dispatchEvent(new CustomEvent('penny:key-needed', { detail: 'page:' + id + 'Panel' })); box.append(text, go); tab.prepend(box); } };
    put(); for (const ms of [1500, 4000, 9000]) setTimeout(put, ms);
  }; if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',putLoginCards,{once:true});else putLoginCards();
}
