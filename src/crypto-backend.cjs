const {t:L}=require('./main-locale.cjs');
// Public market data only; no account keys or trading endpoints.
const fs=require('fs'),path=require('path'),zlib=require('zlib');
// 3.2.87: 1mo (월봉) — both exchanges serve monthly candles themselves (Binance 1M, Upbit candles/months)
const INTERVALS=['1m','3m','5m','15m','30m','1h','4h','1d','1W','1mo'];
// 3.3.26: one bar's length in seconds; a step longer than 1.5 bars between two saved bars is a hole (1mo: 31 days, so a missing month still shows)
const STEP={'1m':60,'3m':180,'5m':300,'15m':900,'30m':1800,'1h':3600,'4h':14400,'1d':86400,'1W':604800,'1mo':2678400};
const providerOf=symbol=>String(symbol).startsWith('KRW-')?'upbit':'binance';
function validate(symbol,interval){if(!/^(KRW-[A-Z0-9]{1,20}|[A-Z0-9]{1,20}USDT)$/.test(symbol))throw Error(L("ui.6cef625ef4c1"));if(!INTERVALS.includes(interval))throw Error(L("ui.a185c03cbddb"));}
function parse(payload,provider){
 if(!Array.isArray(payload))throw Error(L("ui.d0617630b5cb"));
 const bars=payload.map(r=>provider==='upbit'?{time:Date.parse(r.candle_date_time_utc+'Z')/1000,open:+r.opening_price,high:+r.high_price,low:+r.low_price,close:+r.trade_price,volume:+r.candle_acc_trade_volume}:{time:+r[0]/1000,open:+r[1],high:+r[2],low:+r[3],close:+r[4],volume:+r[5]});
 if(bars.some(b=>!Number.isSafeInteger(b.time)||b.time<=0||![b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)||Math.min(b.open,b.high,b.low,b.close)<=0||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||b.high<b.low||b.volume<0))throw Error(L("ui.ea938abfae99"));
 return [...new Map(bars.map(b=>[b.time,b])).values()].sort((a,b)=>a.time-b.time);
}
function createBackend(dir,{fetchImpl=fetch}={}){
 fs.mkdirSync(dir,{recursive:true});const cache=new Map(),requests=new Map();let queue=Promise.resolve(),nextRequest=0;
 const file=(s,i)=>path.join(dir,s+'_'+i+'.json.gz');
 function entry(s,i){const key=s+'|'+i;if(cache.has(key))return cache.get(key);let bars=[];try{bars=parseStored(JSON.parse(zlib.gunzipSync(fs.readFileSync(file(s,i))).toString()));}catch{}const e={bars,at:0,links:new Set()};cache.set(key,e);if(cache.size>120)cache.delete(cache.keys().next().value);return e;}
 function parseStored(bars){if(!Array.isArray(bars)||bars.some(b=>!Number.isFinite(b.time)||!Number.isFinite(b.close)))return [];return bars;}
 const request=url=>{const result=queue.then(async()=>{await new Promise(r=>setTimeout(r,Math.max(0,nextRequest-Date.now())));nextRequest=Date.now()+180;const res=await fetchImpl(url,{signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error(res.status===429?L("ui.0168fb5e5651"):L("ui.c2c1b77b642c",{p0:(res.status)}));return res.json();});queue=result.catch(()=>{});return result;};
 async function bars({symbol,interval,countBack=200,before,noCache=false,cacheOnly=false}){
  symbol=String(symbol).toUpperCase();validate(symbol,interval);const provider=providerOf(symbol),e=entry(symbol,interval),limit=Math.max(1,Math.min(200,Number(countBack)||200)),anchor=Number(before)||Infinity;
  if(cacheOnly){const count=Math.min(5000,Math.max(1,Number(countBack)||200));if(e.bars.length<count)throw Error(L("ui.c804cc0549f5"));return {bars:e.bars.slice(-count),stored:true,mock:false,source:provider};}
  const available=()=>e.bars.filter(b=>b.time<anchor).slice(-limit);
  // 3.3.26 (user): only the latest 200 bars are fetched on a refresh, so a chart left closed for longer than that kept a hole
  // (BTCUSDT 1h: 10/11-10/30, 11/07-11/19) and paging back served the bars before the hole from disk without asking the exchange.
  // Saved bars are used only when they join up; otherwise the page is fetched, which fills the hole one page at a time.
  // A gap the exchange itself returned (no trades on Upbit, an outage) is remembered in e.links and not asked again.
  const step=STEP[interval],hole=(a,b)=>b-a>step*1.5&&!e.links.has(a);
  const joined=list=>{for(let i=1;i<list.length;i++)if(hole(list[i-1].time,list[i].time))return false;if(before&&list.length&&e.bars.some(b=>b.time===anchor)&&hole(list.at(-1).time,anchor))return false;if(!before&&list.length&&Date.now()/1000-list.at(-1).time>step*limit)return false;return true;};
  if(!noCache&&available().length&&joined(available()))return {bars:available(),cached:true,hasMore:true,refreshing:!before&&Date.now()-e.at>=5000};
  const key=symbol+'|'+interval+'|'+(before||'latest')+'|'+limit;
  if(requests.has(key))return requests.get(key);
  const task=(async()=>{
   let url;
   if(provider==='upbit'){
    const route=interval==='1d'?'days':interval==='1W'?'weeks':interval==='1mo'?'months':'minutes/'+({'1h':60,'4h':240}[interval]||parseInt(interval));
    url=new URL('https://api.upbit.com/v1/candles/'+route);url.searchParams.set('market',symbol);url.searchParams.set('count',limit);if(before)url.searchParams.set('to',new Date(before*1000).toISOString());
   }else{url=new URL('https://data-api.binance.vision/api/v3/klines');url.searchParams.set('symbol',symbol);url.searchParams.set('interval',interval==='1W'?'1w':interval==='1mo'?'1M':interval);url.searchParams.set('limit',limit);if(before)url.searchParams.set('endTime',Math.floor(before*1000)-1);}
   const rows=parse(await request(url),provider);if(e.links.size>60000)e.links.clear();for(let i=1;i<rows.length;i++)e.links.add(rows[i-1].time);if(before&&rows.length)e.links.add(rows.at(-1).time);const merged=new Map(e.bars.map(b=>[b.time,b]));for(const b of rows)merged.set(b.time,b);e.bars=[...merged.values()].sort((a,b)=>a.time-b.time).slice(-15000);if(!before)e.at=Date.now();
   const destination=file(symbol,interval);fs.writeFileSync(destination+'.tmp',zlib.gzipSync(JSON.stringify(e.bars)));fs.renameSync(destination+'.tmp',destination);
   return {bars:rows,hasMore:rows.length===limit,cached:false};
  })().catch(error=>{if(available().length)return {bars:available(),cached:true,stale:true,error:error.message,hasMore:true};throw error;}).finally(()=>requests.delete(key));requests.set(key,task);return task;
 }
 let marketsCache=null;
 async function markets(){if(marketsCache)return marketsCache;const results=await Promise.allSettled([
  request('https://api.upbit.com/v1/market/all?is_details=false').then(rows=>rows.filter(r=>r.market.startsWith('KRW-')).map(r=>({symbol:r.market,name:r.korean_name+' · '+r.english_name,market:'CRYPTO',exchange:'UPBIT',currency:'KRW'}))),
  request('https://data-api.binance.vision/api/v3/exchangeInfo').then(data=>data.symbols.filter(s=>s.quoteAsset==='USDT'&&s.status==='TRADING'&&s.isSpotTradingAllowed).map(s=>({symbol:s.symbol,name:s.baseAsset+' / USDT',market:'CRYPTO',exchange:'BINANCE',currency:'USDT'})))
 ]);marketsCache=results.flatMap(r=>r.status==='fulfilled'?r.value:[]);if(!marketsCache.length)marketsCache=null;return marketsCache||[];}
 const quoteCache=new Map();
 async function quotes({symbols}){
  const list=[...new Set(symbols||[])].slice(0,50);for(const s of list)validate(s,'1m');const key=list.slice().sort().join(',');const old=quoteCache.get(key);if(old&&Date.now()-old.at<3000)return old.data;
  const up=list.filter(s=>providerOf(s)==='upbit'),bin=list.filter(s=>providerOf(s)==='binance'),result=[];
  if(up.length){const url=new URL('https://api.upbit.com/v1/ticker');url.searchParams.set('markets',up.join(','));for(const r of await request(url))result.push({symbol:r.market,lastPrice:+r.trade_price,previousClose:+r.prev_closing_price,timestamp:new Date(r.timestamp).toISOString()});}
  if(bin.length){const url=new URL('https://data-api.binance.vision/api/v3/ticker/24hr');url.searchParams.set('symbols',JSON.stringify(bin));for(const r of await request(url))result.push({symbol:r.symbol,lastPrice:+r.lastPrice,previousClose:+r.openPrice,timestamp:new Date(r.closeTime).toISOString(),changeBasis:'rolling-24h'});}
  quoteCache.set(key,{at:Date.now(),data:result});if(quoteCache.size>100)quoteCache.delete(quoteCache.keys().next().value);return result;
 }
 return {bars,markets,quotes};
}
function register({ipcMain,app}){const backend=createBackend(path.join(app.getPath('userData'),'crypto-history'));for(const [name,fn] of [['crypto:bars',backend.bars],['crypto:markets',backend.markets],['crypto:quotes',backend.quotes]])ipcMain.handle(name,async(_e,args)=>{try{return {ok:true,data:await fn(args||{})};}catch(e){return {ok:false,error:{message:e.message}};}});}
module.exports={register,createBackend,parse,validate,providerOf};
