// The key cards of the PC app (Options > Connections). Kiwoom, LS, Alpaca, FMP and iTick answer a browser, so their cards work with the
// key kept in this browser (penny-web-keys); SEC filings come through this site's server. The others refuse connections from a web page: the card says so.
const BLOCKED_SITES = {
  toss: ['토스증권', 'Toss Securities'], kis: ['한국투자증권', 'Korea Investment'], meritz: ['메리츠증권', 'Meritz Securities'], kb: ['KB증권', 'KB Securities'], daishin: ['대신증권', 'Daishin Securities'], dart: ['OpenDART', 'OpenDART'], coinalyze: ['Coinalyze', 'Coinalyze'],
};
function noBrowser(id) {
  const [ko, en] = BLOCKED_SITES[id] || [id, id];
  const why = id === 'daishin' ? say(`${ko}은 윈도우용 크레온 프로그램이 켜져 있어야 해서 웹에서는 연결할 수 없습니다.`, `${en} needs its Windows program, so a web page cannot connect to it.`)
    : say(`${ko} 서버가 웹페이지에서 보내는 연결을 받지 않아 웹에서는 이 키를 쓸 수 없습니다.`, `The ${en} server refuses connections from web pages, so this key cannot be used on the web.`);
  return why + (['dart', 'coinalyze'].includes(id) ? '' : say(' 미국 주식 시세는 여기서 본인의 Alpaca 키를 넣으면 나옵니다.', ' US stock prices work here with your own Alpaca key.'));
}
const OWN_BROKERS = ['kiwoom', 'ls'];
let fmpKey = '', itickKey = '', secContact = '';
const keysRead = Promise.all([aiKeys.get('fmp').then(k => { fmpKey = k || ''; }), aiKeys.get('itick').then(k => { itickKey = k || ''; }), aiKeys.get('sec').then(k => { secContact = k || ''; })]).catch(() => {});
const itick = { lastSuccess: null, lastError: '', lastQuote: null };
// what the original modules ask Electron for: the key itself goes to the key store of the browser, the settings file only says there is one
const safeStorage = { isEncryptionAvailable: () => true, encryptString(v) { fmpKey = v; void aiKeys.set('fmp', v); return { toString: () => 'browser' }; }, decryptString: () => fmpKey };
natives['./dart-data.cjs'] = { create: () => { const no = async () => { throw new Error(noBrowser('dart')); }; return { status: () => ({ configured: false, enabled: true, lastSuccess: null, lastError: '' }), get: no, configure: no, probe: no, remove: () => true, idle: async () => {} }; } };
// SEC's list of tickers: a copy comes with this site (web/sec-tickers.json). The filings: SEC refuses web pages, so the server passes them on
natives['web-fetch'] = { sec: async (url, o) => {
  if (!url.includes('company_tickers_exchange')) {
    const cik = /CIK(\d{10})\.json$/.exec(url)[1]; return fetch('/api/market/sec?' + new URLSearchParams({ f: url.includes('companyfacts') ? 'facts' : 'submissions', cik }), { signal: o?.signal, headers: { 'X-Sec-Contact': secContact } });
  }
  const r = await fetch(new URL('./web/sec-tickers.json', document.baseURI)); if (!r.ok) throw new Error('SEC list ' + r.status);
  const table = await r.json(); return { ok: true, status: 200, headers: r.headers, json: async () => ({ fields: ['cik', 'ticker'], data: Object.entries(table).map(([ticker, cik]) => [cik, ticker]) }) };
} };


function startKeys() {
  const { PROVIDERS } = requireModule('./broker-engine.cjs');
  answer('broker:list', async () => {
    await stocksReady;
    const providers = Object.entries(PROVIDERS).sort(([a], [b]) => OWN_BROKERS.includes(b) - OWN_BROKERS.includes(a)).map(([id, p]) => ({
      id, name: p.name, label: p.name, demo: false, venue: 'krx', configured: stockKeys.has(id), state: 'idle', stream: p.stream, hasKey: stockKeys.has(id), hasSecret: stockKeys.has(id), hasAccountNumber: false, bridgePython: '', orders: null,
      note: OWN_BROKERS.includes(id) ? say('실전투자용 앱키를 넣으세요. 키는 암호화해서 이 브라우저에만 저장하고 시세만 받습니다. 한국 증권사는 한 곳만 연결됩니다.', 'Use the key of a live account. It is kept in this browser only and is used for prices only. One Korean broker at a time.') : noBrowser(id),
    }));
    return { activeProvider: 'toss', providers, others: [] };
  });
  answer('broker:save', async p => {
    if (!p.provider) return {};
    throw new Error(say('웹에서는 국내 증권사 연결을 제공하지 않습니다.', 'Korean brokers cannot be connected on the web.'));
  });
  answer('broker:test', async p => { await stocksReady; return { authenticated: stockKeys.has(p.provider) }; });
  answer('broker:portal', p => { const s = PROVIDERS[p.provider]; if (!s) throw new Error('provider'); window.open(p.target === 'guide' && s.guideUrl || s.url, '_blank', 'noopener,noreferrer'); return true; });
  answer('alpaca:status', async () => { const s=await stockAccess.alpacaState(); return {...s, rows:s.status==='on'?1:0, errors:s.error?[s.error]:[], total:0, started:0, depthYears:2}; });
  answer('alpaca:save', async p => { return stockAccess.verifyAlpaca(p.keyId||'',p.secret||''); });
  answer('alpaca:remove', () => stockAccess.remove('alpaca'));

  // company figures: the PC app's own FMP and SEC modules
  const main = { handle: (ch, fn) => handlers.set(ch, async (_e, p) => { await Promise.all([secReady, records.ready()]); return fn({ senderFrame: { url: 'file:///renderer/' } }, p); }) };
  requireModule('./sec-data.cjs').register({ app, ipcMain: main });
  const secReady = keysRead.then(() => { if (secContact) app.pennySEC.configure({ contact: secContact }); }).catch(() => {});
  requireModule('./financial-data.cjs').register({ app, ipcMain: main, safeStorage });
  const configureFmp = handlers.get('fmp:configure'), removeFmp = handlers.get('fmp:remove');
  handlers.set('fmp:configure', async (e, p) => configureFmp(e, p?.apiKey?.trim() ? { ...p, enabled: true } : p));
  handlers.set('fmp:remove', async e => { fmpKey = ''; await aiKeys.remove('fmp'); return removeFmp(e); });
  answer('sec:configure', async p => {
    await secReady;
    // the one thing that is passed on to somebody else (the privacy page of the site, section 3): asked for each time an address is entered
    if (p?.contact?.trim() && p.contact.trim() !== secContact && !confirm(say('입력한 이메일을 미국 증권거래위원회(SEC, 미국)에 보내는 데 동의하시나요?\n\n· 항목: 입력한 이메일\n· 목적: SEC가 자동 조회에 요구하는 연락처\n· 시기와 방법: 공시를 조회할 때마다 Penny Chart 서버를 거쳐 암호화해 전송 (서버에는 저장하지 않음)\n· 보관 기간: SEC 방침에 따름\n\n동의하지 않아도 공시 외의 기능은 모두 쓸 수 있습니다.', 'Do you agree that the email you entered is sent to the U.S. Securities and Exchange Commission (SEC, United States)?\n\n· Item: the email you entered\n· Purpose: the contact the SEC asks automated clients for\n· When and how: each time filings are looked up, encrypted, through the Penny Chart server (not stored there)\n· Kept: according to the SEC policy\n\nWithout it everything except filings works.')))
      throw new Error(say('동의하지 않아 이메일을 저장하지 않았습니다.', 'Not saved, because you did not agree.'));
    const s = app.pennySEC.configure(p); secContact = s.contact; await (secContact ? aiKeys.set('sec', secContact) : aiKeys.remove('sec')); return s;
  });
  for (const ch of ['asset:profile', 'financial:export', 'financial:import']) handlers.delete(ch);
  // the logos that come with the site; a stock without one keeps its initial
  let logoList; answer('symbol:logos', async p => {
    logoList ||= fetch('/app/logos/list.json').then(r => r.ok ? r.json() : {}).catch(() => { logoList = null; return {}; });
    const have = await logoList || {}, out = {}; for (const i of (p.items || []).slice(0, 40)) if (i?.s) out[`${i.k}:${i.s}`] = i.k === 'stock' && Object.hasOwn(have, i.s) ? `/app/logos/${have[i.s]}` : null; return out;
  });
  const FIGURES = /^[A-Z0-9][A-Z0-9.^-]{0,19}$/;
  answer('compass:metadata', async p => {                         // saved figures only, never a request
    await records.ready(); const out = {};
    for (const s of new Set((p.symbols || []).slice(0, 2500))) {
      if (!FIGURES.test(s)) continue;
      const v = {};
      for (const f of [`financial-data-v1/${s}.json.gz`, `fmp-data-v1/${s}.profile.json.gz`]) {
        const saved = records.get(`${USER_DATA}/${f}`); if (!saved) continue;
        try { for (const [k, x] of Object.entries(JSON.parse(saved).data?.values || {})) if (x !== null && x !== undefined) v[k] = x; } catch { /* damaged */ }
      }
      out[s] = { name: v.companyName || s, sector: v.sector || v.industry || null, marketCap: v.profileMarketCap || v.marketCap || null, shares: v.shares || null };
    }
    return out;
  });
  const logos = new Map();
  const logoOf = async s => {
    const r = await fetch(`https://financialmodelingprep.com/image-stock/${encodeURIComponent(s.replace(/[.^]/g, '-'))}.png`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) }), b = r.ok && await r.blob();
    return b && /image\/png/.test(b.type) && b.size < 200000 ? 'data:image/png;base64,' + await base64Of(b) : '';
  };
  answer('compass:logos', async p => {
    const list = [...new Set(p.symbols || [])].filter(s => FIGURES.test(s)).slice(0, 800), out = {}; let i = 0;
    const one = async () => { while (i < list.length) { const s = list[i++]; if (!logos.has(s)) try { logos.set(s, await logoOf(s)); } catch { /* asked again next time */ } if (logos.get(s)) out[s] = logos.get(s); } };
    await Promise.all(Array.from({ length: 8 }, one)); return out;
  });

  // iTick: one quote of the Nasdaq futures, as in the PC app
  const forget = () => Object.assign(itick, { lastSuccess: null, lastError: '', lastQuote: null });
  answer('itick:status', async () => { await keysRead; return { configured: !!itickKey, ...itick }; });
  answer('itick:configure', async p => { const v = String(p.apiKey || '').trim(); if (!/^[\x21-\x7e]{8,256}$/.test(v)) throw new Error(say('iTick 토큰을 정확히 넣어 주세요.', 'Enter a valid iTick token.')); await aiKeys.set('itick', v); itickKey = v; forget(); return {}; });
  answer('itick:remove', async () => { await aiKeys.remove('itick'); itickKey = ''; forget(); return {}; });
  answer('itick:probe', async () => {
    await keysRead; if (!itickKey) throw new Error(say('iTick 토큰을 먼저 저장하세요.', 'Save the iTick token first.'));
    try {
      let r; try { r = await fetch('https://api.itick.org/future/quote?region=US&code=NQ', { headers: { accept: 'application/json', token: itickKey }, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000) }); } catch { throw new Error(say('iTick에 연결하지 못했습니다.', 'Could not reach iTick.')); }
      if (!r.ok) throw new Error('iTick HTTP ' + r.status);
      const j = await r.json(), d = j.data; if (j.code !== 0 || !(d?.ld > 0)) throw new Error(`iTick ${j.code} · ${String(j.msg || '').slice(0, 160)}`);
      itick.lastQuote = { symbol: d.s, price: d.ld, change: d.ch, changePct: d.chp, time: d.t }; itick.lastSuccess = Date.now(); itick.lastError = ''; return { quote: itick.lastQuote };
    } catch (e) { itick.lastError = e.message; throw e; }
  });

  // CNN's fear and greed index through this site's server (a browser may not read it directly)
  const sentiment = { load: async () => ({ fearGreed: null, errors: {} }) };      // the fear and greed index is CNN's: the web version does not show it
  natives['./sentiment.cjs'] = { createSentiment: () => sentiment };
  answer('market:sentiment', p => sentiment.load(p));
}
