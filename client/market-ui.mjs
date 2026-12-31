// Stocks: the window for the visitor's own price keys (Alpaca; the requests are in sources.js), the note that stocks need
// a key, and "download a range": bars of a period as a CSV file.
const KO = window.pennyWeb.isKorean(), stocks = window.pennyWeb.stocks, COIN = /^[0-9A-Z]{1,20}USDT$/;
const T = KO ? {
  title: '주식 시세 연결', intro: '미국 주식은 본인의 Alpaca 키를 넣으면 볼 수 있습니다. 가입이나 로그인은 필요 없습니다. 코인은 키 없이 나옵니다.',
  safe: '키는 암호화해서 지금 쓰는 이 브라우저에만 저장합니다. Penny Chart 서버로 보내지 않고 이 화면에서 증권사로 바로 연결합니다. 계정 저장과 백업 파일에도 넣지 않습니다.',
  order: '증권사 키는 주문도 낼 수 있는 키입니다. Penny Chart 웹은 시세만 받고 주문 기능이 없습니다. 같이 쓰는 컴퓨터에서는 다 쓴 뒤 키를 지우세요.',
  more: '시세에서 알아 둘 점', which: '연결할 곳', get: '키 만들러 가기', save: '확인하고 저장', checking: '확인 중…', saved: '연결했습니다. 차트가 이 시세로 바뀝니다.', has: v => `저장됨 ${v}`, erase: '키 지우기', erased: '이 브라우저에서 키를 지웠습니다. 이제 코인만 나옵니다.',
  on: '연결됨', open: 'Alpaca 키 넣기', cardTitle: '미국 주식', card: '본인의 Alpaca 키를 넣으면 미국 주식 차트를 볼 수 있습니다. 무료 키로 됩니다.', close: '닫기',
  sites: {
    alpaca: { name: 'Alpaca · 미국 주식', id: 'Key ID', secret: 'Secret Key', url: 'https://app.alpaca.markets/signup', limits: ['무료 키로 됩니다. 실계좌 키보다 모의투자(Paper) 키를 권합니다.', '지난 봉은 전체 거래소 시세이고 최근 15분은 IEX 거래소의 체결만 실시간으로 나옵니다. 그래서 마지막 몇 개 봉의 거래량은 작게 보이다가 15분쯤 뒤에 맞춰집니다.', '차트 자료는 2016년부터 있습니다.'] },
  },
  range: '기간 정해 받기', rangeText: '정한 기간의 봉을 CSV 파일로 저장합니다. 엑셀에서 열 수 있습니다.', rangeKept: '주식은 받은 봉이 차트용으로도 저장되어 다음에 더 빨리 열립니다. 자료는 2016년부터 있습니다.', symbol: '종목', interval: '봉 길이', from: '시작일', to: '종료일', get2: '받기', stop: '중지', step: (n, d) => `${n.toLocaleString()}개 받음${d ? ` · ${d}` : ''}`, done: (n, f) => `봉 ${n.toLocaleString()}개를 ${f} 파일로 저장했습니다.`, none: '이 기간에는 시세가 없습니다.', stopped: '중지했습니다.', only: '바이낸스 USDT 코인과 미국 주식만 받을 수 있습니다.', dates: '시작일과 종료일을 확인해 주세요.', full: '너무 많아서 최근 쪽 일부만 받았습니다. 기간을 나눠 받아 주세요.',
  names: { '1m': '1분', '5m': '5분', '15m': '15분', '30m': '30분', '1h': '1시간', '4h': '4시간', '1d': '일봉' },
} : {
  title: 'Stock price source', intro: 'US stocks need your own Alpaca key. No Penny Chart account is needed. Coins work without a key.',
  safe: 'The key is encrypted and kept in this browser only. It is not sent to a Penny Chart server; this page connects to the broker directly. It is not part of the account save or the backup file either.',
  order: 'A broker key can also place orders. Penny Chart for the web only reads prices and has no order function. On a shared computer, erase the key when you are done.',
  more: 'About the prices', which: 'Source', get: 'Get a key', save: 'Check and save', checking: 'Checking…', saved: 'Connected. The charts now use these prices.', has: v => `saved ${v}`, erase: 'Erase key', erased: 'The key was erased from this browser. Only coins are shown now.',
  on: 'Connected', open: 'Add an Alpaca key', cardTitle: 'US stocks', card: 'Add your own Alpaca key to see US stock charts. A free key is enough.', close: 'Close',
  sites: {
    alpaca: { name: 'Alpaca · US stocks', id: 'Key ID', secret: 'Secret Key', url: 'https://app.alpaca.markets/signup', limits: ['A free key is enough. A paper trading key is safer than a live one.', 'Past bars cover all US exchanges; for the latest 15 minutes only trades on the IEX exchange are live. The volume of the last few bars therefore starts small and is corrected about 15 minutes later.', 'Chart data starts in 2016.'] },
  },
  range: 'Download a range', rangeText: 'Saves the bars of a period as a CSV file that opens in Excel.', rangeKept: 'Stock bars are also kept for the chart, so it opens faster next time. The data starts in 2016.', symbol: 'Symbol', interval: 'Bar length', from: 'From', to: 'To', get2: 'Download', stop: 'Stop', step: (n, d) => `${n.toLocaleString()} bars${d ? ` · ${d}` : ''}`, done: (n, f) => `Saved ${n.toLocaleString()} bars as ${f}.`, none: 'There are no prices in this period.', stopped: 'Stopped.', only: 'Only Binance USDT pairs and US stocks can be downloaded.', dates: 'Check the two dates.', full: 'Too much for one file: only the latest part was fetched. Split the period.',
  names: { '1m': '1 minute', '5m': '5 minutes', '15m': '15 minutes', '30m': '30 minutes', '1h': '1 hour', '4h': '4 hours', '1d': '1 day' },
};
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const field = (label, input) => el('label', { className: 'pa-field' }, el('span', { textContent: label }), input);
export const stockTitle = T.title, rangeTitle = T.range;

// ---- download a range
const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function rangeForm() {
  const w = window.grid?.active()?.widget, now = new Date(), past = new Date(now); past.setMonth(past.getMonth() - 1);
  const symbol = el('input', { name: 'symbol', type: 'text', value: w?.symbol() || 'BTCUSDT', maxLength: 20, spellcheck: false, autocomplete: 'off' }), interval = el('select', { name: 'interval' }), from = el('input', { name: 'from', type: 'date', value: day(past), max: day(now) }), to = el('input', { name: 'to', type: 'date', value: day(now), max: day(now) });
  const note = el('p', { className: 'pa-note pl-note', role: 'status' }), go = el('button', { type: 'submit', className: 'pa-main', textContent: T.get2 }), kept = el('p', { className: 'pa-text', textContent: T.rangeKept }); let run = null;
  const list = () => { const coin = COIN.test(symbol.value.trim().toUpperCase()), was = interval.value || w?.interval(); interval.replaceChildren(...(coin ? ['1m', '5m', '15m', '30m', '1h', '4h', '1d'] : ['1m', '15m', '30m', '1h', '1d']).map(k => new Option(T.names[k], k))); interval.value = was; if (!interval.value) interval.value = '1d'; kept.hidden = coin; };
  symbol.oninput = list; list();
  const form = el('form', { className: 'pa-form', noValidate: true }, el('p', { className: 'pa-text', textContent: T.rangeText }), field(T.symbol, symbol), field(T.interval, interval), el('div', { className: 'pa-two' }, field(T.from, from), field(T.to, to)), kept, note, el('div', { className: 'pa-choices' }, go));
  form.onsubmit = async e => {
    e.preventDefault(); if (run) { run.abort(); return; }
    const s = symbol.value.trim().toUpperCase(), iv = interval.value, start = Date.parse(from.value + 'T00:00:00Z') / 1000, end = Date.parse(to.value + 'T00:00:00Z') / 1000 + 86400;
    if (!COIN.test(s) && !stocks.isStock(s)) { note.textContent = T.only; return; } if (!(start < end)) { note.textContent = T.dates; return; }
    if (!COIN.test(s) && !stocks.open) { dispatchEvent(new CustomEvent('penny:key-needed', { detail: s })); return; }
    run = new AbortController(); go.textContent = T.stop; note.textContent = '…';
    try {
      const { bars } = await stocks.download(s, iv, start, end, { signal: run.signal, onStep: (n, t) => { note.textContent = T.step(n, t ? new Date(t * 1000).toISOString().slice(0, 10) : ''); } });
      if (!bars.length) { note.textContent = T.none; return; }
      const time = t => iv === '1d' ? new Date(t * 1000).toISOString().slice(0, 10) : new Date(t * 1000).toISOString().replace('.000', ''), a = el('a');
      a.href = URL.createObjectURL(new Blob(['time_utc,open,high,low,close,volume\r\n', ...bars.map(b => [time(b.time), b.open, b.high, b.low, b.close, b.volume].join(',') + '\r\n')], { type: 'text/csv' }));
      a.download = `Penny-${s}-${iv}-${from.value}-${to.value}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      note.textContent = T.done(bars.length, a.download) + (bars.length >= 250000 ? ' ' + T.full : '');
    } catch (err) { note.textContent = run.signal.aborted ? T.stopped : err.message; } finally { run = null; go.textContent = T.get2; }
  };
  form.stop = () => run?.abort();
  return form;
}

// ---- where the windows open from. open: { stocks(), range(), next(symbol or page) } of account.mjs
export function marketEntries(open) {
  // Options > Connections is the single owner of the Alpaca form. The desktop
  // renderer's connection card is reused, but its PC-specific status is not.
  const A = KO ? {
    subtitle:'미국 주식 시세 · 본인 키 · 무료', info:'키를 넣으면 이 브라우저가 Alpaca에서 시세를 직접 받습니다. 키는 이 브라우저에만 암호화해 저장하고, Penny Chart 서버로 보내지 않습니다. 시세는 본인이 개인 용도로만 쓸 수 있습니다.',
    saved:'저장됨', unset:'미설정', wait:'저장됨 · 이번 접속에서 확인 전', on:'연결됨 · 확인 성공', err:'저장됨 · 연결 오류', loading:'확인 중…',
    last:'최근 확인', previous:'최근 성공한 저장/확인', failed:'새 키를 저장하지 않았습니다. 이전 저장 키는 유지됩니다.', remove:'저장 키 지우기', confirm:'이 브라우저에 저장된 Alpaca 키를 지울까요? 지우면 코인만 볼 수 있습니다.',
    save:'저장 · 연결 확인', verify:'연결 다시 확인', clear:'저장된 키를 지웠습니다. 이제 코인만 나옵니다.', checked:'실제 Alpaca 시세 수신을 확인했습니다.', partial:'두 입력란을 모두 채우거나, 저장된 키를 확인하려면 둘 다 비워 주세요.'
  } : {
    subtitle:'US stock prices · your own key · free', info:'With a key this browser asks Alpaca for prices directly. The key is encrypted, kept in this browser only and never sent to a Penny Chart server. The prices are for your own personal use.',
    saved:'Saved', unset:'Not set', wait:'Saved · not checked this session', on:'Connected · check passed', err:'Saved · connection error', loading:'Checking…',
    last:'Last check', previous:'Last successful save/check', failed:'New key not saved. Your previous key was retained.', remove:'Erase saved key', confirm:'Erase the Alpaca key saved in this browser? Only coins are shown afterward.',
    save:'Save · verify connection', verify:'Verify connection again', clear:'Saved key erased. Only coins are shown now.', checked:'Verified receipt of actual Alpaca price data.', partial:'Enter both fields, or leave both empty to verify the saved key.'
  };
  const q = id => document.getElementById(id), id=q('cxAlpacaKey'), secret=q('cxAlpacaSecret'), badge=q('cxAlpacaBadge'), save=q('cxAlpacaSave'), erase=q('cxAlpacaRemove'), note=q('cxAlpacaResult'), progress=q('cxAlpacaProgress'), guide=q('cxAlpacaGuide');
  let state=null,busy=false,seq=0;
  const refresh=async()=>{
    const n=++seq, s=await stocks.alpacaState(); if(n!==seq)return;state=s;
    badge.className='cx-badge '+(busy?'wait':s.status);badge.dataset.state=busy?'wait':s.status;
    badge.textContent=busy?A.loading:(A[s.status==='off'?'unset':s.status]||A.unset)+(s.configured?' · '+s.keyId:'');
    const fmt=t=>new Date(t).toLocaleString(KO?'ko-KR':'en-US');
    progress.textContent=[s.configured?A.saved+' · '+s.keyId:A.unset,s.lastCheck?A.last+': '+fmt(s.lastCheck):'',s.lastSuccess&&s.lastSuccess!==s.lastCheck?A.previous+': '+fmt(s.lastSuccess):'',s.error].filter(Boolean).join(' / ');
    id.placeholder=s.configured?A.saved+' · '+s.keyId:'';secret.placeholder=s.configured?A.saved:'';
    id.disabled=secret.disabled=busy; erase.hidden=!s.configured;erase.disabled=busy;save.disabled=busy;
    save.textContent=busy?A.loading:s.configured&&!id.value.trim()&&!secret.value.trim()?A.verify:A.save;
  };
  const tell=(text,error=false)=>{note.textContent=text;note.className='cx-note'+(text?(error?' err':' ok'):'');};
  if(id&&secret&&badge&&save&&erase&&note&&progress){
    const host=id.closest('.conn-item')||id.closest('.cx-card'), sub=host?.querySelector('.conn-sub,.cx-sub');
    if(sub)sub.textContent=A.subtitle;
    id.type='password';id.spellcheck=secret.spellcheck=false;id.autocomplete='off';secret.autocomplete='new-password';
    const depth=q('cxAlpacaDepth')?.closest('label');if(depth)depth.hidden=true;
    const info=el('p',{className:'cx-info',textContent:A.info});id.closest('.cx-fields')?.before(info);
    note.setAttribute('role','status');note.setAttribute('aria-live','polite');progress.setAttribute('aria-live','polite');
    erase.textContent=A.remove;
    const change=()=>{if(state&&!busy)save.textContent=state.configured&&!id.value.trim()&&!secret.value.trim()?A.verify:A.save;};id.oninput=secret.oninput=change;
    save.onclick=async()=>{
      if(busy||!state)return;
      const a=id.value.trim(),b=secret.value.trim();if(!!a!==!!b){tell(A.partial,true);return;}
      const had=state.configured;busy=true;tell(A.loading);await refresh();
      try{await stocks.verifyAlpaca(a,b);tell(A.checked);}
      catch(e){tell(e.message+(had&&a?' '+A.failed:''),true);}
      finally{id.value=secret.value='';busy=false;await refresh();}
    };
    erase.onclick=async()=>{
      if(busy||!state?.configured||!confirm(A.confirm))return;
      busy=true;await refresh();try{await stocks.remove('alpaca');tell(A.clear);}catch(e){tell(e.message,true);}finally{busy=false;await refresh();}
    };
    guide.onclick=()=>window.open(T.sites.alpaca.url,'_blank','noopener,noreferrer');
    document.addEventListener('options:tab',e=>{if(e.detail==='connections')void refresh().catch(()=>tell(KO?'키 상태를 읽지 못했습니다.':'Could not read key status.',true));});
    addEventListener('penny:stocks',()=>void refresh().catch(()=>{}));void refresh().catch(()=>{});
  }
  // the PC app's "download history" button, menu row and badge
  addEventListener('click', e => { if (e.target instanceof Element && e.target.closest('#openHistory,#downloadBadge')) { e.preventDefault(); e.stopImmediatePropagation(); open.range(); } }, true);
  let card = null;
  // something of a stock was asked for without a key: the key form opens, and what was asked for opens once the key works
  let wanted = '';
  addEventListener('penny:key-needed', e => {
    if (e.detail) { wanted = e.detail; card?.remove(); document.querySelector('#symbolSearchDialog')?.close(); open.stocks(); tell(T.card); return; }
    if (card?.isConnected || document.querySelector('#pennyAccountDialog[open],#optionsDialog[open]')) return;     // a saved chart of a stock: a note, not a window
    let host = document.getElementById('pennyWebNotes'); if (!host) { host = el('div', { id: 'pennyWebNotes' }); host.setAttribute('role', 'status'); document.body.append(host); }
    card = el('div', {}, el('b', { textContent: T.cardTitle }), el('button', { type: 'button', textContent: '×', ariaLabel: T.close, onclick: () => card.remove() }), el('span', { textContent: T.card }), el('button', { type: 'button', className: 'on', textContent: T.open, onclick: () => { card.remove(); open.stocks(); } })); host.append(card);
  });
  addEventListener('penny:stocks', () => { if (!stocks.open) return; card?.remove(); const next = wanted; wanted = ''; if (next) { document.getElementById('optionsDialog')?.close(); open.next(next); } });
}
