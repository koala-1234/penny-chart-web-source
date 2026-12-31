// 3.2.69: the 코인 흐름 sub-tab. Hourly series for the last 7 days of one coin: Coinbase premium, spot / futures CVD per venue,
// open interest, liquidations and funding. Public exchange endpoints need no key; the venues that publish no taker split or
// history (Coinbase CVD, Hyperliquid, all-exchange liquidations) come from Coinalyze when the viewer saves a free API key.
const L10N=(k,v)=>require('./main-locale.cjs').t(k,v);
const fs=require('fs'),path=require('path');
const HOURS=168,H=3600e3,COINS=['BTC','ETH','SOL','XRP','DOGE'];
const VENUES=['Binance','Bybit','OKX','Hyperliquid','Gate.io','Deribit'],PERP_QUOTE=['USDT','USD','USDC'];
const CZ='https://api.coinalyze.net/v1/',QUOTE=['USD','USDC','USDT'],NAME={coinbase:'Coinbase',hyperliquid:'Hyperliquid',binance:'Binance'};
function create(root,{secure,fetcher=fetch,clock=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const file=path.join(root,'coinflow-settings.json');let config={};try{config=JSON.parse(fs.readFileSync(file,'utf8'))||{};}catch{}
 const cache=new Map(),running=new Map(),czCache=new Map(),CZ_CARDS=['cbSpotCvd','hlFutCvd','oi','liq','funding'];let lastError='',markets=null;
 const key=()=>{if(!config.apiKeyEncrypted)return '';try{return secure.decryptString(Buffer.from(config.apiKeyEncrypted,'base64'));}catch{return '';}};
 const write=next=>{fs.writeFileSync(file+'.tmp',JSON.stringify(next));fs.renameSync(file+'.tmp',file);config=next;cache.clear();czCache.clear();markets=null;};
 const status=()=>({configured:!!key(),lastError});
 function configure({apiKey}={}){const v=String(apiKey||'').trim();if(!/^[A-Za-z0-9_-]{8,128}$/.test(v))throw Error(L10N('en103.main.coin.badKey'));if(!secure?.isEncryptionAvailable())throw Error(L10N('en103.main.coin.noEncrypt'));write({...config,apiKeyEncrypted:secure.encryptString(v).toString('base64')});lastError='';return status();}
 function remove(){write({});lastError='';return status();}
 async function get(url,opts={}){const r=await fetcher(url,{...opts,signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error(r.status===401?L10N('en103.main.coin.keyWrong'):r.status===429?L10N('en103.main.coin.tooMany'):'HTTP '+r.status);return r.json();}
 // 3.2.70: the free plan allows 40 a minute per key, and every symbol in a request counts as one (measured: a 20-symbol call
 // plus 20 single calls, then 429). Calls go out one at a time and wait while the last minute's symbols would pass 38.
 const sent=[];let line=Promise.resolve(),waitUntil=0;
 async function count(w){for(;;){const now=clock();while(sent.length&&now-sent[0].t>=60e3)sent.shift();const used=sent.reduce((a,x)=>a+x.w,0);if(!sent.length||used+w<=38){sent.push({t:now,w});waitUntil=0;return;}const ms=60e3-(now-sent[0].t)+50;waitUntil=now+ms;await sleep(ms);}}
 const slot=w=>{const turn=line.then(()=>count(w));line=turn.catch(()=>{});return turn;};
 async function cz(p,q={}){const u=new URL(CZ+p);for(const[k,v]of Object.entries(q))u.searchParams.set(k,v);
  const w=String(q.symbols||'x').split(',').length;
  for(let i=0;;i++){await slot(w);const r=await fetcher(u,{headers:{api_key:key()},signal:AbortSignal.timeout(15000)});
   if(r.status===429&&i<4){await sleep(Math.min(60,Number(r.headers?.get?.('retry-after'))||10)*1000);continue;}
   if(!r.ok)throw Error(r.status===401?L10N('en103.main.coin.keyNew'):r.status===429?L10N('en103.main.coin.czLimit'):'HTTP '+r.status);return r.json();}}
 // every series is [{t:ms,v:number}] on hour boundaries, oldest first
 const hour=t=>Math.floor(t/H)*H,since=()=>hour(clock())-(HOURS-1)*H;
 const cvd=rows=>{let s=0;return rows.map(r=>({t:r.t,v:s+=r.d}));};
 async function binanceKlines(coin,futures){const u=futures?`https://fapi.binance.com/fapi/v1/klines?symbol=${coin}USDT&interval=1h&limit=${HOURS}`:`https://data-api.binance.vision/api/v3/klines?symbol=${coin}USDT&interval=1h&limit=${HOURS}`;
  return (await get(u)).map(k=>({t:+k[0],c:+k[4],q:+k[7],b:+k[10]}));}
 async function coinbaseCandles(coin){const out=[],end=hour(clock())+H;for(let to=end;to>since();to-=300*H){const from=Math.max(since(),to-300*H);
   const rows=await get(`https://api.exchange.coinbase.com/products/${coin}-USD/candles?granularity=3600&start=${new Date(from).toISOString()}&end=${new Date(to).toISOString()}`);out.push(...rows.map(r=>({t:r[0]*1000,c:+r[4]})));}
  return [...new Map(out.map(r=>[r.t,r])).values()].filter(r=>r.t>=since()).sort((a,b)=>a.t-b.t);}
 async function publicOi(coin,spotClose){const parts=[];
  const bn=get(`https://fapi.binance.com/futures/data/openInterestHist?symbol=${coin}USDT&period=1h&limit=${HOURS}`).then(rows=>rows.map(r=>({t:+r.timestamp,v:+r.sumOpenInterestValue})));
  const by=get(`https://api.bybit.com/v5/market/open-interest?category=linear&symbol=${coin}USDT&intervalTime=1h&limit=200`).then(r=>(r.result?.list||[]).map(x=>({t:+x.timestamp,v:+x.openInterest*(spotClose.get(+x.timestamp)||NaN)})));
  const ok=(async()=>{const rows=[];let end='';for(let i=0;i<2;i++){const r=await get(`https://www.okx.com/api/v5/rubik/stat/contracts/open-interest-history?instId=${coin}-USDT-SWAP&period=1H&limit=100${end?'&end='+end:''}`);const d=r.data||[];rows.push(...d.map(x=>({t:+x[0],v:+x[3]})));if(d.length<100)break;end=d.at(-1)[0];}return rows;})();
  for(const [name,p] of [['Binance',bn],['Bybit',by],['OKX',ok]])parts.push(p.then(rows=>({name,rows}),()=>null));
  const got=(await Promise.all(parts)).filter(x=>x&&x.rows.length);if(!got.length)throw Error(L10N('en103.main.coin.oiFail'));
  const maps=got.map(g=>new Map(g.rows.filter(r=>Number.isFinite(r.v)).map(r=>[hour(r.t),r.v])));
  const times=[...maps[0].keys()].filter(t=>t>=since()&&maps.every(m=>m.has(t))).sort((a,b)=>a-b);
  return {rows:times.map(t=>({t,v:maps.reduce((s,m)=>s+m.get(t),0)})),venues:got.map(g=>g.name)};}
 function czMarkets(){markets??=Promise.all([cz('exchanges'),cz('future-markets'),cz('spot-markets')]).then(([ex,fut,spot])=>{
  const code=re=>ex.find(e=>re.test(e.name))?.code;return {ex,fut,spot,code:{binance:code(/^binance$/i)||code(/binance/i),coinbase:code(/coinbase/i),hyperliquid:code(/hyperliquid/i)}};},e=>{markets=null;throw e;});return markets;}
 const czHistory=async(p,symbols,extra={})=>{const out=[];for(let i=0;i<symbols.length;i+=20){out.push(...await cz(p,{symbols:symbols.slice(i,i+20).join(','),interval:'1hour',from:Math.floor(since()/1000),to:Math.floor(clock()/1000),...extra}));}return out;};
 const sumBy=(lists,pick)=>{const m=new Map();for(const l of lists)for(const h of l.history||[]){const t=h.t*1000;if(t<since())continue;const v=pick(h);if(Number.isFinite(v))m.set(t,(m.get(t)||0)+v);}return [...m].sort((a,b)=>a[0]-b[0]).map(([t,v])=>({t,v}));};
 async function czCvd(coin,list,ex){const m=await czMarkets(),want=list.filter(x=>x.exchange===m.code[ex]&&(x.base_asset===coin||x.base_asset==='U'+coin)&&/^(USD|USDT|USDC)$/.test(x.quote_asset)&&(x.is_perpetual!==false)&&x.has_buy_sell_data!==false).sort((a,b)=>QUOTE.indexOf(a.quote_asset)-QUOTE.indexOf(b.quote_asset));
  if(!want.length)throw Error(L10N('en103.main.coin.czNoMarket',{exchange:NAME[ex],kind:list===m.spot?L10N('en103.main.coin.spot'):L10N('en103.main.coin.futures'),coin}));const h=await czHistory('ohlcv-history',[want[0].symbol]);
  return cvd((h[0]?.history||[]).filter(r=>r.t*1000>=since()).map(r=>({t:r.t*1000,d:(2*r.bv-r.v)*r.c})));}
 async function czPerps(coin){const m=await czMarkets(),out=[];for(const name of VENUES){const c=m.ex.find(e=>e.name===name)?.code;const x=m.fut.filter(x=>x.exchange===c&&x.base_asset===coin&&x.is_perpetual&&/^(USD|USDT|USDC)$/.test(x.quote_asset)).sort((a,b)=>PERP_QUOTE.indexOf(a.quote_asset)-PERP_QUOTE.indexOf(b.quote_asset))[0];if(x)out.push({symbol:x.symbol,name});}return out;}
 // 3.2.87: Coinalyze lists only a few meme coins for Hyperliquid spot, so the spot CVD comes from Hyperliquid itself.
 // Its candles carry no buy/sell split: each hour's delta is estimated from where the close sits in the range
 // (close at the high = all buying, at the low = all selling), times the dollar volume.
 let hlMeta=null;
 const hlInfo=async body=>{const r=await fetcher('https://api.hyperliquid.xyz/info',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Hyperliquid HTTP '+r.status);return r.json();};
 async function hlSpotPair(coin){hlMeta??=hlInfo({type:'spotMeta'}).catch(e=>{hlMeta=null;throw e;});const m=await hlMeta,tok=new Map((m.tokens||[]).map(t=>[t.index,t.name]));
  const quotes=['USDC','USDH','USDT0'],names=coin==='HYPE'?['HYPE']:['U'+coin],hit=(m.universe||[]).filter(u=>names.includes(tok.get(u.tokens?.[0]))&&quotes.includes(tok.get(u.tokens?.[1]))).sort((a,b)=>quotes.indexOf(tok.get(a.tokens[1]))-quotes.indexOf(tok.get(b.tokens[1])))[0];
  if(!hit)throw Error(L10N('en103.main.coin.hlNoSpot',{coin}));return {name:hit.name,pair:tok.get(hit.tokens[0])+'/'+tok.get(hit.tokens[1])};}
 async function hlSpotCvd(coin){const p=await hlSpotPair(coin),rows=await hlInfo({type:'candleSnapshot',req:{coin:p.name,interval:'1h',startTime:since(),endTime:clock()}});
  const pts=cvd((rows||[]).map(k=>{const o=+k.o,c=+k.c,h=+k.h,l=+k.l,v=+k.v;const share=h>l?((c-l)-(h-c))/(h-l):Math.sign(c-o);return {t:+k.t,d:v*c*share};}).filter(r=>r.t>=since()&&Number.isFinite(r.d)));
  if(!pts.length)throw Error(L10N('en103.main.coin.hlEmpty',{pair:p.pair}));return {unit:'usd',kind:'line',points:pts,source:L10N('en103.main.coin.hlSource',{pair:p.pair})};}
 async function load({coin='BTC'}={}){coin=String(coin).toUpperCase();if(!COINS.includes(coin))throw Error(L10N('en103.main.coin.unsupported'));
  const k=coin+'|'+!!key(),old=cache.get(k);if(old&&clock()-old.at<55e3)return old.data;if(running.has(k))return running.get(k);
  const job=fill(coin,k).finally(()=>running.delete(k));running.set(k,job);return job;}
 async function fill(coin,k){
  const settle=p=>p.then(v=>({ok:true,...v}),e=>({ok:false,error:e.message}));
  const spot=binanceKlines(coin,false),fut=binanceKlines(coin,true),cb=coinbaseCandles(coin);
  const closeMap=spot.then(r=>new Map(r.map(x=>[x.t,x.c])),()=>new Map());
  const series={
   premium:settle(Promise.all([cb,closeMap]).then(([c,m])=>({unit:'%',kind:'bar',points:c.filter(r=>m.has(r.t)).map(r=>({t:r.t,v:(r.c/m.get(r.t)-1)*100})),source:'Coinbase − Binance'}))),
   bnFutCvd:settle(fut.then(r=>({unit:'usd',kind:'line',points:cvd(r.map(x=>({t:x.t,d:2*x.b-x.q}))),source:'Binance USDT-M'}))),
   bnSpotCvd:settle(spot.then(r=>({unit:'usd',kind:'line',points:cvd(r.map(x=>({t:x.t,d:2*x.b-x.q}))),source:'Binance'}))),
   hlSpotCvd:settle(hlSpotCvd(coin)),
  };
  if(key()){const hit=czCache.get(coin);if(hit&&clock()-hit.at<300e3)Object.assign(series,hit.series);else{
   const perps=settle(czPerps(coin).then(list=>({symbols:list.map(x=>x.symbol),venues:list.map(x=>x.name).join('·')})));
   series.cbSpotCvd=settle(czMarkets().then(m=>czCvd(coin,m.spot,'coinbase')).then(points=>({unit:'usd',kind:'line',points,source:'Coinalyze'})));
   series.hlFutCvd=settle(czMarkets().then(m=>czCvd(coin,m.fut,'hyperliquid')).then(points=>({unit:'usd',kind:'line',points,source:'Coinalyze'})));
   series.oi=settle(perps.then(async p=>{if(!p.ok)throw Error(p.error);return {unit:'usd',kind:'line',points:sumBy(await czHistory('open-interest-history',p.symbols,{convert_to_usd:'true'}),h=>h.c),source:'Coinalyze · '+p.venues};}));
   series.liq=settle(perps.then(async p=>{if(!p.ok)throw Error(p.error);const h=await czHistory('liquidation-history',p.symbols,{convert_to_usd:'true'});return {unit:'usd',kind:'liq',points:sumBy(h,x=>x.s).map(r=>({t:r.t,v:r.v})),down:sumBy(h,x=>x.l),source:L10N('en103.main.coin.liqSource',{venues:p.venues})};}));
   series.funding=settle(perps.then(async p=>{if(!p.ok)throw Error(p.error);const h=await czHistory('funding-rate-history',p.symbols);const n=new Map();for(const l of h)for(const x of l.history||[])n.set(x.t*1000,(n.get(x.t*1000)||0)+1);return {unit:'%',kind:'bar',points:sumBy(h,x=>x.c).map(r=>({t:r.t,v:r.v/n.get(r.t)})),source:L10N('en103.main.coin.fundSource',{venues:p.venues})};}));
   const part=Object.fromEntries(CZ_CARDS.map(k=>[k,series[k]]));czCache.set(coin,{at:clock(),series:part});
   Promise.all(Object.values(part)).then(v=>{if(v.some(x=>!x.ok&&!/시장 자료가 없습니다/.test(x.error||'')))czCache.delete(coin);});}
  }else{
   const need={ok:false,needKey:true};Object.assign(series,{cbSpotCvd:need,hlFutCvd:need,liq:need});
   series.oi=settle(closeMap.then(m=>publicOi(coin,m)).then(r=>({unit:'usd',kind:'line',points:r.rows,source:r.venues.join('+')})));
   series.funding=settle(get(`https://fapi.binance.com/fapi/v1/fundingRate?symbol=${coin}USDT&limit=30`).then(rows=>({unit:'%',kind:'bar',points:rows.map(r=>({t:+r.fundingTime,v:+r.fundingRate*100})).filter(r=>r.t>=since()),source:L10N('en103.main.coin.bn8h')})));
  }
  const out={coin,from:since(),to:hour(clock()),keyed:!!key(),series:{}};for(const[name,p]of Object.entries(series))out.series[name]=await p;
  const errs=Object.values(out.series).filter(s=>!s.ok&&s.error).map(s=>s.error);lastError=errs[0]||'';
  cache.set(k,{at:clock(),data:out});return out;}
 // 3.2.87: chart layers (renderer/coin-flow-indicator.mjs). Same series as the tab, at the chart's own bar size:
 // each source is asked at the largest bar size it has that fits evenly into the chart's bar (a weekly chart reads daily data),
 // at most 1000 points, newest last. Points: {t: seconds, v}. kind: flow = per-bar delta (the layer adds them up into CVD),
 // bar = per-bar value (averaged into the chart bar), level = a reading (last one in the chart bar), liq = short (v) and long (down) liquidations.
 const GR={bn:[60,180,300,900,1800,3600,7200,14400,21600,28800,43200,86400],cb:[60,300,900,3600,21600,86400],hl:[60,180,300,900,1800,3600,7200,14400,28800,43200,86400],
  cz:[60,300,900,1800,3600,7200,14400,21600,43200,86400],bnOi:[300,900,1800,3600,7200,14400,21600,43200,86400]};
 const gran=(sec,list)=>[...list].reverse().find(g=>g<=sec&&sec%g===0)||[...list].reverse().find(g=>g<=sec)||list[0];
 const bnCode=g=>g>=86400?'1d':g>=3600?(g/3600)+'h':(g/60)+'m',czCode=g=>g>=86400?'daily':g>=3600?(g/3600)+'hour':(g/60)+'min';
 const HIST_CAP=1000,hist=new Map(),histRun=new Map();
 const need=(from,g)=>Math.max(2,Math.min(HIST_CAP,Math.ceil((clock()/1000-from)/g)+1));
 const pickCz=(coin,list,code)=>list.filter(x=>x.exchange===code&&(x.base_asset===coin||x.base_asset==='U'+coin)&&/^(USD|USDT|USDC)$/.test(x.quote_asset)&&(x.is_perpetual!==false)&&x.has_buy_sell_data!==false).sort((a,b)=>QUOTE.indexOf(a.quote_asset)-QUOTE.indexOf(b.quote_asset))[0];
 const czRange=async(p,symbols,g,n,extra={})=>{const out=[],to=Math.floor(clock()/1000),from=to-n*g;for(let i=0;i<symbols.length;i+=20)out.push(...await cz(p,{symbols:symbols.slice(i,i+20).join(','),interval:czCode(g),from,to,...extra}));return out;};
 const sumSec=(lists,pick)=>{const m=new Map();for(const l of lists)for(const h of l.history||[]){const v=pick(h);if(Number.isFinite(v))m.set(h.t,(m.get(h.t)||0)+v);}return [...m].sort((a,b)=>a[0]-b[0]).map(([t,v])=>({t,v}));};
 const bnK=async(coin,fut,g,n)=>(fut?await bnFut(coin,sym=>`https://fapi.binance.com/fapi/v1/klines?symbol=${sym}&interval=${bnCode(g)}&limit=${Math.min(1500,n)}`):await get(`https://data-api.binance.vision/api/v3/klines?symbol=${coin}USDT&interval=${bnCode(g)}&limit=${Math.min(1000,n)}`).catch(e=>{throw /HTTP 400/.test(e.message)?Error(L10N('en103.main.coin.bnNoSpot',{coin})):e;})).map(k=>({t:+k[0]/1000,c:+k[4],q:+k[7],b:+k[10]}));
 const fsym=new Map();
 async function bnFut(coin,make){const tried=fsym.get(coin)?[fsym.get(coin)]:[coin+'USDT','1000'+coin+'USDT'];let last;for(const sym of tried){try{const r=await get(make(sym));fsym.set(coin,sym);return r;}catch(e){last=e;if(!/HTTP 400/.test(e.message))throw e;}}throw Error(L10N('en103.main.coin.bnNoFut',{coin}));}
 const CZ_SERIES=new Set(['cbSpotCvd','hlFutCvd','liq']);
 async function histOne(coin,series,sec,from){
  if(CZ_SERIES.has(series)&&!key())return {ok:false,needKey:true};
  if(series==='bnFutCvd'||series==='bnSpotCvd'){const g=gran(sec,GR.bn),r=await bnK(coin,series==='bnFutCvd',g,need(from,g));return {kind:'flow',gran:g,points:r.map(x=>({t:x.t,v:2*x.b-x.q})),source:series==='bnFutCvd'?'Binance USDT-M':L10N('en103.main.coin.bnSpot')};}
  if(series==='premium'){const g=gran(sec,GR.cb),n=Math.min(1000,need(from,g)),end=Math.floor(clock()/1000/g)*g+g,rows=[];
   for(let to=end,left=n;left>0;to-=300*g,left-=300){const fr=to-Math.min(300,left)*g;rows.push(...(await get(`https://api.exchange.coinbase.com/products/${coin}-USD/candles?granularity=${g}&start=${new Date(fr*1000).toISOString()}&end=${new Date(to*1000).toISOString()}`)).map(r=>({t:+r[0],c:+r[4]})));}
   const bn=new Map((await bnK(coin,false,g,n)).map(x=>[x.t,x.c]));
   return {kind:'bar',gran:g,points:[...new Map(rows.map(r=>[r.t,r])).values()].filter(r=>bn.has(r.t)).sort((a,b)=>a.t-b.t).map(r=>({t:r.t,v:(r.c/bn.get(r.t)-1)*100})),source:'Coinbase − Binance'};}
  if(series==='hlSpotCvd'){const g=gran(sec,GR.hl),p=await hlSpotPair(coin),n=need(from,g),rows=await hlInfo({type:'candleSnapshot',req:{coin:p.name,interval:bnCode(g),startTime:clock()-n*g*1000,endTime:clock()}});
   return {kind:'flow',gran:g,points:(rows||[]).map(k=>{const o=+k.o,c=+k.c,h=+k.h,l=+k.l,v=+k.v;return {t:+k.t/1000,v:v*c*(h>l?((c-l)-(h-c))/(h-l):Math.sign(c-o))};}).filter(r=>Number.isFinite(r.v)),source:'Hyperliquid '+p.pair};}
  if(series==='cbSpotCvd'||series==='hlFutCvd'){const m=await czMarkets(),ex=series==='cbSpotCvd'?'coinbase':'hyperliquid',list=series==='cbSpotCvd'?m.spot:m.fut,x=pickCz(coin,list,m.code[ex]);
   if(!x)throw Error(L10N('en103.main.coin.czNoMarket2',{exchange:NAME[ex],kind:series==='cbSpotCvd'?L10N('en103.main.coin.spot'):L10N('en103.main.coin.futures'),coin}));const g=gran(sec,GR.cz),h=await czRange('ohlcv-history',[x.symbol],g,need(from,g));
   return {kind:'flow',gran:g,points:(h[0]?.history||[]).map(r=>({t:r.t,v:(2*r.bv-r.v)*r.c})),source:'Coinalyze · '+NAME[ex]};}
  if(series==='oi'||series==='liq'||series==='funding'){
   if(key()){const p=await czPerps(coin);if(!p.length)throw Error(L10N('en103.main.coin.czNoPerp',{coin}));const g=gran(sec,GR.cz),n=need(from,g),syms=p.map(x=>x.symbol),venues=p.map(x=>x.name).join('·');
    if(series==='oi')return {kind:'level',gran:g,points:sumSec(await czRange('open-interest-history',syms,g,n,{convert_to_usd:'true'}),h=>h.c),source:'Coinalyze · '+venues};
    if(series==='liq'){const h=await czRange('liquidation-history',syms,g,n,{convert_to_usd:'true'});return {kind:'liq',gran:g,points:sumSec(h,x=>x.s),down:sumSec(h,x=>x.l),source:'Coinalyze · '+venues};}
    const h=await czRange('funding-rate-history',syms,g,n),cnt=new Map();for(const l of h)for(const x of l.history||[])cnt.set(x.t,(cnt.get(x.t)||0)+1);
    return {kind:'bar',fill:true,gran:g,points:sumSec(h,x=>x.c).map(r=>({t:r.t,v:r.v/cnt.get(r.t)})),source:L10N('en103.main.coin.fundSource2',{venues})};}
   if(series==='oi'){const g=gran(sec,GR.bnOi),rows=await bnFut(coin,sym=>`https://fapi.binance.com/futures/data/openInterestHist?symbol=${sym}&period=${bnCode(g)}&limit=${Math.min(500,need(from,g))}`);
    return {kind:'level',gran:g,points:rows.map(r=>({t:+r.timestamp/1000,v:+r.sumOpenInterestValue})),source:L10N('en103.main.coin.bnOnly30')};}
   if(series==='funding'){const rows=await bnFut(coin,sym=>`https://fapi.binance.com/fapi/v1/fundingRate?symbol=${sym}&limit=${Math.min(1000,need(from,28800)+1)}`);
    return {kind:'bar',fill:true,gran:28800,points:rows.map(r=>({t:Math.floor(+r.fundingTime/1000),v:+r.fundingRate*100})),source:L10N('en103.main.coin.bn8hAvg')};}}
  throw Error(L10N('en103.main.coin.unknownItem'));}
 async function history({coin,series,sec,from}={}){coin=String(coin||'').toUpperCase();sec=Math.max(60,Math.floor(+sec||3600));from=Math.floor(+from||0);
  if(!/^[A-Z0-9]{2,15}$/.test(coin))throw Error(L10N('en103.main.coin.coinOnly'));
  const k=[coin,series,sec,!!key()].join('|'),hit=hist.get(k),ttl=CZ_SERIES.has(series)||(key()&&['oi','liq','funding'].includes(series))?180e3:60e3;
  if(hit&&clock()-hit.at<ttl&&hit.from<=Math.max(from,Math.floor(clock()/1000)-HIST_CAP*sec))return hit.data;if(histRun.has(k))return histRun.get(k);
  const job=histOne(coin,series,sec,from).then(v=>{if(!v.needKey&&!v.points?.length&&!v.down?.length)throw Error(L10N('en103.main.coin.emptyData'));return v;}).then(v=>({ok:!v.needKey,...v}),e=>({ok:false,error:e.message})).then(d=>{if(d.ok||d.needKey||/시장|자료가 없습니다|지원하지/.test(d.error||''))hist.set(k,{at:clock(),from,data:d});return d;}).finally(()=>histRun.delete(k));
  histRun.set(k,job);return job;}
 const queue=()=>({waitMs:Math.max(0,waitUntil-clock())});
 return {load,status,configure,remove,COINS,history,queue};
}
function register({ipcMain,app,safeStorage}){const svc=create(app.getPath('userData'),{secure:safeStorage});
 for(const[name,fn]of[['coinflow:data',svc.load],['coinflow:status',svc.status],['coinflow:configure',svc.configure],['coinflow:remove',svc.remove],['coinflow:history',svc.history],['coinflow:queue',svc.queue]])
  ipcMain.handle(name,async(_e,args)=>{try{return {ok:true,data:await fn(args||{})};}catch(e){return {ok:false,error:{message:e.message}};}});}
module.exports={create,register,COINS};
