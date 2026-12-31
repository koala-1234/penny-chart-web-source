import {t as l10n} from "./i18n.mjs";
export const bridge=window.tossDesk;
import {searchUniverse} from './universe.mjs';
import {minuteDisplayBounds} from './wick-display.mjs';
import {isKorea,stockTimezone,marketClock,installSessionCalendar,inRegularSession,sessionRows,sessionBucket} from './market-session.mjs';
import {filterCompassContext} from './compass-filter.mjs';
// 3.3.7: every Market Compass calculation gets its packs here, so the user's sector/stock filter applies everywhere at once
export async function call(method,...args){const r=await bridge[method](...args);if(!r?.ok)throw new Error(r?.error?.message||l10n("ui.dc9ab089e542"));return method==='compassContext'?filterCompassContext(r.data):r.data;}
let settings={mockMode:true};
export function setFeedSettings(s,{preserveHistory=false}={}){const compatible=(settings.dataProvider||'toss')===(s.dataProvider||'toss')&&settings.mockMode===s.mockMode;settings=s;if(!preserveHistory||!compatible){historyCache.clear();streamWasConnected=false;streamInterrupted=false;}}
export const getSessionMode=()=>settings.sessionMode||'all';
function dataCall(provider,method,req){return provider&&provider!=='toss'?call(method==='getCandles'?'getBrokerCandles':'getBrokerHistory',{...req,provider}):call(method,req);}
const calendarJobs=new Map();
function warmCalendars(raw,symbol){
 if(!bridge.getSessionCalendar||!raw.length)return;
 const market=isKorea(symbol)?'KR':'US';
 // newest 16 trading dates; minute rows are sampled (a day has hundreds of them) instead of dating all 12,000
 const tail=raw.slice(-12000),step=tail.length>2000?30:1,seen=new Set();for(let i=tail.length-1;i>=0&&seen.size<17;i-=step)seen.add(marketClock(tail[i].time,symbol).date);if(tail.length)seen.add(marketClock(tail[0].time,symbol).date);const dates=[...seen].sort().slice(-16);
 for(const date of dates){const key=market+'|'+date;if(calendarJobs.has(key))continue;const job=call('getSessionCalendar',{market,date}).then(data=>{installSessionCalendar(market,data);for(const fn of resyncListeners)fn();}).catch(()=>{});calendarJobs.set(key,job);}
}
let streamWasConnected=false,streamInterrupted=false;
const resyncListeners=new Set();
export function resyncFeed(){for(const fn of resyncListeners)fn();}
export function handleConnection(state){/* 3.3.10: the 지연/실시간 badge reads this, not the #status text (other modules write their messages there) */globalThis.stockStreamState=state;
 if(state==='connected'){
  if(streamWasConnected&&streamInterrupted){for(const cache of historyCache.values())cache.updatedAt=0;for(const fn of resyncListeners)fn();}
  streamWasConnected=true;streamInterrupted=false;
 }else if(streamWasConnected&&['disconnected','connecting','error','yielded'].includes(state))streamInterrupted=true;
}
const historyCache=new Map(),liveTickSubscribers=new Map();
// 3.3.7 A: 차트를 열면 메인이 그 종목 1분봉의 최신 구멍(백그라운드 수집이 받지 않은 최근 구간)을 먼저 채운다.
// 채워지면 그 종목의 캐시를 버리고 차트를 다시 그린다. 같은 종목은 10분에 한 번만 묻는다.
const minuteGapAsked=new Map();
function askMinuteGap(symbol){if(!bridge?.fillMinuteGap)return;const now=Date.now();if(now-(minuteGapAsked.get(symbol)||0)<600000)return;minuteGapAsked.set(symbol,now);void bridge.fillMinuteGap({symbol}).catch(()=>{});}
// 3.3.14: a full reload (below) used to snap the chart back to the latest bars every time the background collection
// filled a span. Remember what the user was looking at (by bar time, or "at the right edge") and put it back afterwards.
// The reload empties the series first, so a still picture of the chart covers it until the view is back in place.
function freezeChart(el){
 try{const box=el.getBoundingClientRect(),dpr=window.devicePixelRatio||1,shot=document.createElement('canvas');shot.width=Math.round(box.width*dpr);shot.height=Math.round(box.height*dpr);
  const ctx=shot.getContext('2d');for(const c of el.querySelectorAll('canvas')){const r=c.getBoundingClientRect();if(r.width&&r.height)ctx.drawImage(c,(r.left-box.left)*dpr,(r.top-box.top)*dpr,r.width*dpr,r.height*dpr);}
  shot.className='chart-freeze';shot.style.cssText=`position:absolute;left:0;top:0;width:${box.width}px;height:${box.height}px;z-index:11;pointer-events:none`;
  if(getComputedStyle(el).position==='static')el.style.position='relative';el.append(shot);return ()=>shot.remove();}catch{return ()=>{};}
}
function holdView(w,el){
 const chart=w.chart,r=chart?.getVisibleLogicalRange?.(),bars=w.series?.getData?.()||[];if(!r||!bars.length)return ()=>{};
 const n=bars.length,width=r.to-r.from,atEnd=r.to>=n-2,rightGap=r.to-(n-1),anchor=bars[Math.max(0,Math.min(n-1,Math.floor(r.from)))].time,frac=r.from-Math.floor(r.from);
 const key=w.symbol()+'|'+w.interval(),thaw=el?freezeChart(el):()=>{};let placed=false,finished=false;
 const put=()=>{if(w.isDestroyed||w.symbol()+'|'+w.interval()!==key)return;const now=w.series.getData();if(!now.length)return;
  if(atEnd){const to=now.length-1+rightGap;chart.setVisibleLogicalRange({from:to-width,to});placed=true;return;}
  // the place is older than the reloaded window: sit at the left edge so the chart pages older bars in, then put it back
  if(now[0].time>anchor){chart.setVisibleLogicalRange({from:-2,to:width-2});return;}
  let lo=0,hi=now.length;while(lo<hi){const m=lo+hi>>1;if(now[m].time<anchor)lo=m+1;else hi=m;}
  const from=Math.min(lo,now.length-1)+frac;chart.setVisibleLogicalRange({from,to:from+width});placed=true;};
 const off=w.on?.('data',()=>{put();if(finished&&placed)end();});
 let ended=false;const end=()=>{if(ended)return;ended=true;requestAnimationFrame(()=>{put();requestAnimationFrame(thaw);});setTimeout(()=>{try{off?.();}catch{}},1500);};
 setTimeout(end,6000);
 return ()=>{finished=true;put();if(placed)end();};
}
// 하루 넘게 채웠으면 그 종목 차트를 통째로 다시 불러온다(refresh 는 마지막 봉 뒤만 읽어 중간 구멍이 그대로 보였다).
bridge?.onMinuteFilled?.(({symbol,span=0}={})=>{if(!symbol)return;for(const k of [...historyCache.keys()])if(k.startsWith(symbol+'|'))historyCache.delete(k);
 if(span>86400000)for(const c of window.grid?.cells?.()||[]){const w=c.widget;if(w?.symbol?.()!==symbol)continue;const dc=w.dataController,st=dc?.getState?.();if(st?.request&&dc.load){const back=holdView(w,c.element);Promise.resolve(dc.load(st.request)).then(back,back);}}
 for(const fn of resyncListeners)fn();});
const liveMetrics={received:0,delivered:0,rejectedOlder:0,lastTradeAt:0,lastBarAt:0,diskLoads:0,cacheHits:0,cacheRefreshes:0,cacheError:'',cacheWriteFailures:0};
export const feedDiagnostics=()=>({...liveMetrics,listeners:[...liveTickSubscribers].map(([symbol,list])=>({symbol,count:list.size}))});
export function cachedBars(symbol,base='1m'){return [...cachedHistory(normalizeSymbol(symbol),base).rows.values()].sort((a,b)=>a.time-b.time).map(b=>({...b}));}
// 3.3.35: US class shares written with a dash (BRK-B, as Yahoo and the S&P 500 lists spell them) are the dotted symbol
// the data sources know (BRK.B); the dash form found no data and the chart stayed empty, retrying. One letter after the dash only,
// so pairs such as KRW-BTC are untouched.
const normalizeSymbol=s=>{const t=String(s||'').trim().toUpperCase();return /^[A-Z]{1,5}-[A-Z]$/.test(t)?t.replace('-','.'):t;};
function cachedHistory(symbol,base) {
  const key=symbol+'|'+base;
  if(!historyCache.has(key))historyCache.set(key,{rows:new Map(),updatedAt:0,hasHistory:false,diskLoaded:false,requiresRefresh:false});
  return historyCache.get(key);
}
// Rows sorted by time, rebuilt only after the cache changed (version bumps on every write; a clear is always followed by a
// merge) - panning into history used to copy and sort the whole minute cache several times per page.
// Rows written since the last sort (cache.pending) are merged into the sorted array in one linear pass instead of
// re-sorting the whole cache (hundreds of thousands of minutes) after every page or live tick.
function sortedRows(cache){if(cache.sorted&&cache.sortedVersion===cache.version)return cache.sorted;
 const pending=cache.pending||[];cache.pending=[];
 if(!cache.sorted||pending.length>cache.sorted.length){cache.sorted=[...cache.rows.values()].sort((a,b)=>a.time-b.time);}
 else if(pending.length){const add=[...new Set(pending.map(b=>b.time))].sort((a,b)=>a-b).map(t=>cache.rows.get(t)).filter(Boolean),old=cache.sorted,out=new Array(old.length+add.length);let i=0,j=0,k=0;
  while(i<old.length||j<add.length){if(j>=add.length||(i<old.length&&old[i].time<add[j].time))out[k++]=old[i++];else{if(i<old.length&&old[i].time===add[j].time)i++;out[k++]=add[j++];}}out.length=k;cache.sorted=out;}
 cache.sortedVersion=cache.version;return cache.sorted;}
function mergeHistory(cache,rows){
  cache.version=(cache.version||0)+1;
  if(rows.length)cache.hasHistory=true;
  for(const row of rows)cache.rows.set(row.time,row);(cache.pending??=[]).push(...rows);
  if(cache.rows.size>200000){cache.sorted=null;cache.pending=[];const times=[...cache.rows.keys()].sort((a,b)=>a-b);for(const time of times.slice(0,times.length-200000))cache.rows.delete(time);}
}

function responseRows(data,base){return (data.candles||[]).map(c=>candleToBar(c,base)).filter(b=>[b.time,b.open,b.high,b.low,b.close].every(Number.isFinite)&&b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close));}
async function hydrateCache(cache,symbol,base,limit,provider='toss'){if(!bridge.getCachedHistory||(cache.diskLimit||0)>=limit)return;if(cache.diskLoading){await cache.diskLoading;return hydrateCache(cache,symbol,base,limit,provider);}cache.diskLoading=(async()=>{try{const data=await dataCall(provider,'getCachedHistory',{symbol,interval:base,limit,adjusted:true});const rows=responseRows(data,base);mergeHistory(cache,rows);if(rows.length){liveMetrics.diskLoads++;cache.requiresRefresh=true;}}catch(e){liveMetrics.cacheError=e.message;}finally{cache.diskLoaded=true;cache.diskLimit=limit;}})();try{await cache.diskLoading;}finally{cache.diskLoading=null;}}
function refreshCachedHistory(cache,symbol,base,provider='toss'){if(cache.refreshing||!cache.requiresRefresh||historyCache.get(symbol+'|'+base)!==cache)return;cache.requiresRefresh=false;cache.refreshing=(async()=>{let before,latest=-Infinity,gap=true;for(const time of cache.rows.keys())latest=Math.max(latest,time);try{for(let page=0;page<100;page++){if(historyCache.get(symbol+'|'+base)!==cache)return;const data=await dataCall(provider,'getCandles',{symbol,interval:base,count:200,before,adjusted:true});const rows=responseRows(data,base);if(data.historyReset){cache.rows.clear();cache.sorted=null;cache.pending=[];delete cache.exhaustedBefore;latest=-Infinity;}mergeHistory(cache,rows);cache.updatedAt=Date.now();if(data.cacheWriteFailed)liveMetrics.cacheWriteFailures++;liveMetrics.cacheRefreshes++;liveMetrics.cacheError='';gap=rows.length>0&&rows[0].time>latest&&Boolean(data.nextBefore);if(page===0||page%8===0||!gap)for(const fn of resyncListeners)fn();if(!gap)break;before=data.nextBefore;}if(gap)liveMetrics.cacheError=l10n("ui.95ec322a56ef");}catch(e){liveMetrics.cacheError=l10n("ui.36749e5951a0")+e.message;}finally{cache.refreshing=null;}})();}

function tsToSec(v) {
  if (typeof v === 'number') return v > 2e10 ? Math.floor(v / 1000) : Math.floor(v);
  const ms = Date.parse(v); return Number.isFinite(ms) ? Math.floor(ms / 1000) : NaN;
}
export function candleToBar(c,interval='1d') {
  // Toss minute history is labelled by its closing minute; live buckets and
  // OpenAlgo use the opening minute. Daily timestamps are trading-day midnight.
  return { time: tsToSec(c.timestamp ?? c.time)-(interval==='1m'?60:0), open: Number(c.openPrice ?? c.open), high: Number(c.highPrice ?? c.high), low: Number(c.lowPrice ?? c.low), close: Number(c.closePrice ?? c.close), volume: Number(c.volume || 0) };
}

function mapOpenAlgoInterval(interval) {
  const raw = String(interval || '5m').trim();
  const aliases = { '1D': '1d', D: '1d', '1W': '1W', W: '1W', '1M': '1M', '1mo': '1M', MN: '1M', M: '1M' };
  return aliases[raw] || raw;
}

const intervalSeconds = { '1m':60,'3m':180,'5m':300,'15m':900,'30m':1800,'1h':3600,'2h':7200,'4h':14400,'1d':86400,'1W':604800,'1M':2678400 };
// Custom intervals: Nm / Nh from 1-minute bars, Nd from daily bars.
function secondsOf(interval){if(intervalSeconds[interval])return intervalSeconds[interval];const m=/^(\d+)(m|h)$/.exec(interval);return m?Number(m[1])*(m[2]==='h'?3600:60):60;}
const dayBucket=interval=>{const m=/^(\d+)d$/.exec(interval);return m?Number(m[1]):0;};
const dailyMemo=new Map(),isDaily=interval=>{let v=dailyMemo.get(interval);if(v===undefined){v=['1d','1W','1M'].includes(interval)||dayBucket(interval)>0;dailyMemo.set(interval,v);}return v;};
function baseInterval(interval) { return isDaily(interval) ? '1d' : '1m'; }
const calendars=new Map(),midnights=new Map();
function calendar(symbol){const zone=stockTimezone(symbol);if(!calendars.has(zone))calendars.set(zone,new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',timeZoneName:'shortOffset'}));return {zone,format:calendars.get(zone)};}
function dateParts(format,time){return Object.fromEntries(format.formatToParts(new Date(time*1000)).map(p=>[p.type,p.value]));}
function localMidnight(date,zone,format){const key=zone+'|'+date.toISOString().slice(0,10);if(midnights.has(key))return midnights.get(key);const nominal=date.getTime()/1000;let guess=nominal;for(let i=0;i<2;i++){const offset=dateParts(format,guess).timeZoneName.match(/^GMT([+-])(\d{1,2})(?::(\d{2}))?$/);const seconds=offset?(offset[1]==='-'?-1:1)*(Number(offset[2])*3600+Number(offset[3]||0)*60):0;guess=nominal-seconds;}midnights.set(key,guess);if(midnights.size>1024)midnights.delete(midnights.keys().next().value);return guess;}
export function bucketTime(time, interval, symbol='NVDA',sessionMode='all') {
  if(isDaily(interval)){
   const {zone,format}=calendar(symbol),p=dateParts(format,time);let date=new Date(Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day)));
   if(dayBucket(interval)>1){const n=dayBucket(interval);date=new Date(Math.floor(date.getTime()/86400000/n)*n*86400000);}
   if(interval==='1W')date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
   if(interval==='1M')date.setUTCDate(1);
   return localMidnight(date,zone,format);
  }
  const sec = secondsOf(interval);
  return sessionBucket(time,sec,symbol,sessionMode);
}
export function aggregateBars(bars, interval, symbol='NVDA',sessionMode='all') {
  bars=sessionRows(bars,symbol,sessionMode,interval);
  if (interval === '1m' || interval === '1d') return bars;
  const groups = new Map();
  for (const b of bars) {
    const t = bucketTime(b.time, interval, symbol,sessionMode);
    const g = groups.get(t);
    if (!g) groups.set(t, { time:t, open:b.open, high:b.high, low:b.low, close:b.close, volume:b.volume || 0 });
    else { g.high = Math.max(g.high, b.high); g.low = Math.min(g.low, b.low); g.close = b.close; g.volume += b.volume || 0; }
  }
  return [...groups.values()].sort((a,b)=>a.time-b.time);
}

// One pass over the minute rows: session filter, bucket, OHLCV and the display wick range together (it used to filter
// twice and bucket every row twice).
export function displayAggregateBars(raw,interval,symbol='NVDA',sessionMode='all'){
 raw=sessionRows(raw,symbol,sessionMode,interval);
 const kr=isKorea(symbol),daily=isDaily(interval);
 if(interval==='1m'||interval==='1d')return kr?raw:raw.map(b=>({...b,tossWickBounds:daily?{high:b.high,low:b.low}:minuteDisplayBounds(b)}));
 const groups=new Map();
 for(const b of raw){const t=bucketTime(b.time,interval,symbol,sessionMode);let g=groups.get(t);const v=kr?null:daily?b:minuteDisplayBounds(b);
  if(!g){g={time:t,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume||0};if(!kr)g.tossWickBounds={high:v.high,low:v.low};groups.set(t,g);}
  else{if(b.high>g.high)g.high=b.high;if(b.low<g.low)g.low=b.low;g.close=b.close;g.volume+=b.volume||0;if(!kr){if(v.high>g.tossWickBounds.high)g.tossWickBounds.high=v.high;if(v.low<g.tossWickBounds.low)g.tossWickBounds.low=v.low;}}}
 return [...groups.values()].sort((a,b)=>a.time-b.time);
}

function liveDisplayBounds(bar,interval,symbol){
 if(isKorea(symbol))return bar;
 if(isDaily(interval))return {...bar,tossWickBounds:{high:bar.high,low:bar.low}};
 const rows=cachedHistory(symbol,'1m').rows,end=bar.time+secondsOf(interval);
 let high=-Infinity,low=Infinity;
 for(let t=bar.time;t<end;t+=60){const minute=rows.get(t);if(!minute)continue;const visual=minuteDisplayBounds(minute);high=Math.max(high,visual.high);low=Math.min(low,visual.low);}
 return {...bar,tossWickBounds:Number.isFinite(high)&&Number.isFinite(low)?{high,low}:minuteDisplayBounds(bar)};
}


// 30-minute summary bars from the local store (see history-store rollups): the only intraday history older than the
// 1-minute window, and a fast path for long 30m–4h views. "All sessions" reads the store's UTC buckets directly;
// regular-session charts take the 30-minute bars inside the session (both markets open on a half hour) and re-bucket
// them from the session open. 3m–15m charts always come from 1-minute rows.
const ROLLUP_INTERVALS=new Set(['15m','30m','1h','2h','4h']);
async function rollupBars(provider,symbol,interval,before,limit,sessionMode='all'){
 // 3.2.87: the 무료 mode (Penny / Alpaca quotes) keeps no intraday rows of its own, so every 15m–4h chart was fetched
 // remotely; it now paints from the same local summaries (Alpaca backfill and Toss minutes write them). Broker modes unchanged.
 if(!['toss','free'].includes(provider||'toss')||!bridge.getRollup)return [];
 const kr=isKorea(symbol),toBar=r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4],volume:r[5],...(kr?{}:{tossWickBounds:{high:r[6],low:r[7]}})});
 try{
  if(sessionMode!=='regular')return (await call('getRollup',{symbol,interval,adjusted:true,before,limit})).map(toBar);
  const want=Math.min(20000,Math.ceil(limit*secondsOf(interval)/(interval==='15m'?900:1800)*2.6)+16),rows=await call('getRollup',{symbol,interval:interval==='15m'?'15m':'30m',adjusted:true,before,limit:want});
  const out=new Map();for(const r of rows){if(!inRegularSession(r[0],symbol))continue;const b=toBar(r),t=bucketTime(b.time,interval,symbol,'regular'),x=out.get(t);
   if(!x)out.set(t,{...b,time:t,...(b.tossWickBounds?{tossWickBounds:{...b.tossWickBounds}}:{})});else{x.high=Math.max(x.high,b.high);x.low=Math.min(x.low,b.low);x.close=b.close;x.volume+=b.volume;if(x.tossWickBounds)x.tossWickBounds={high:Math.max(x.tossWickBounds.high,b.tossWickBounds.high),low:Math.min(x.tossWickBounds.low,b.tossWickBounds.low)};}}
  const bars=[...out.values()];if(rows.length>=want)bars.shift();// the oldest bucket may be cut
  return bars.slice(-limit);
 }catch{return [];}
}
export async function readLanCache(args){
 const symbol=normalizeSymbol(args.symbol),interval=mapOpenAlgoInterval(args.interval),base=baseInterval(interval),cache=cachedHistory(symbol,base);
 const count=Math.min(5000,Math.max(1,Number(args.count)||600)),ratio=base==='1m'?secondsOf(interval)/60:interval==='1W'?7:interval==='1M'?31:1;
 await hydrateCache(cache,symbol,base,Math.min(50000,Math.ceil((count+20)*ratio)),settings.dataProvider||'toss');
 const rows=aggregateBars(sortedRows(cache),interval,symbol,'all');
 if(!rows.length)throw Error(l10n("ui.6bb753d09eed"));
 return {bars:rows.slice(-count),source:settings.dataProvider||'toss',mock:false,stored:true,partial:rows.length<count};
}
export class TossDataFeed {
  async searchSymbols(query){const q=String(typeof query==='object'?query.query:query||'').trim();const results=searchUniverse(q,50).map(s=>({symbol:s.symbol,name:s.name,exchange:s.exchange||(/^[0-9]{6}$/.test(s.symbol)?'KRX':'US')}));const code=q.toUpperCase();if(/^[0-9A-Z.\-]{1,20}$/.test(code)&&!results.some(s=>s.symbol===code))results.unshift({symbol:code,name:code,exchange:/^[0-9]{6}$/.test(code)?'KRX':'US'});return results;}
  constructor(paneIndex, demandCount = () => 200) { this.paneIndex = paneIndex; this.last = new Map(); this.demandCount = demandCount; this.pages = new Map(); }
  // the CURRENT provider, not the one at construction: module-level feeds (judge panel, RS line, verdict…) are built at import, before
  // the first mount sets it, and kept asking 'toss' (= sample candles without Toss keys) after the app switched to 'free'; their
  // mock KOSPI rows then sat in the shared history cache and every feed read them.
  get provider(){return settings.dataProvider||'toss';}
  get sessionMode(){return getSessionMode();}
  async getBars(req) {
    const symbol = normalizeSymbol(req.symbol || 'NVDA');
    const interval = mapOpenAlgoInterval(req.interval || '15m');
    const base = baseInterval(interval);
    // the same raw rows are aggregated several times per request (paint check, cache check, page loop): do it once
    let aggMemo=null;const aggregate=rows=>aggMemo&&aggMemo.rows===rows?aggMemo.out:(aggMemo={rows,out:displayAggregateBars(rows,interval,symbol,this.sessionMode)}).out;
    const from = Number(req.from || 0);
    const to = Number(req.to || 0);
    const countBack = Math.max(1, Math.min(Math.ceil(Number(req.countBack || this.demandCount()) || 200), 5000));
    if(settings.mockMode) {
      const before=req.before || (req.to && req.to<Date.now()/1000-120 ? new Date(req.to*1000).toISOString():null);
      const data=await dataCall(this.provider,'getCandles',{symbol,interval,count:Math.min(countBack||400,200),before});
      const bars=(data.candles||[]).map(c=>candleToBar(c)).sort((a,b)=>a.time-b.time);
      if(bars.length && (!this.last.has(symbol+'|'+interval) || bars.at(-1).time>this.last.get(symbol+'|'+interval).time))this.last.set(symbol+'|'+interval,{...bars.at(-1)});
      return bars;
    }
    if(!req.before&&!req.from&&!req.to&&!req.noCache&&this.sessionMode==='all'&&['1m','1d'].includes(interval)&&bridge.lanChartCache){
     try{const shared=await call('lanChartCache',{symbol,interval,count:countBack,source:this.provider});if(shared?.bars?.length){this.last.set(symbol+'|'+interval,{...shared.bars.at(-1)});return shared.bars;}}catch{}
    }
    if(req.signal?.aborted)throw new DOMException('Cancelled','AbortError');
    const cache=cachedHistory(symbol,base);
    if(!req.before&&base==='1m'&&(this.provider||'toss')==='toss')askMinuteGap(symbol);
    const sourceRatio=base==='1m'?secondsOf(interval)/60:interval==='1W'?7:interval==='1M'?31:(dayBucket(interval)||1);
    let diskLimit=Math.min(50000,Math.ceil(((countBack||200)+20)*sourceRatio*(this.sessionMode==='regular'&&base==='1m'?5:1)));
    // Older pages of 3m–4h charts come straight from precomputed bars when they exist.
    if(req.before&&ROLLUP_INTERVALS.has(interval)){const anchorTime=Date.parse(req.before)/1000,rolled=(await rollupBars(this.provider,symbol,interval,anchorTime,countBack,this.sessionMode)).filter(b=>!to||b.time<=to);
     if(rolled.length){const key=symbol+'|'+interval;this.pages.set(key+'|'+req.before,{hasMore:true,nextBefore:rolled[0].time});if(this.pages.size>16)this.pages.delete(this.pages.keys().next().value);return rolled;}}
    // Local retention does not cap chart history: read a missing page remotely, without persisting it.
    if(req.before&&!isDaily(interval)&&bridge.getRemoteHistory&&(this.provider||'toss')==='toss'){
      const anchorTime=Date.parse(req.before)/1000;
      if(bridge.getCachedHistory){const saved=await dataCall(this.provider,'getCachedHistory',{symbol,interval:base,limit:diskLimit,before:new Date((anchorTime+59)*1000).toISOString(),adjusted:true});const rows=responseRows(saved,base).filter(b=>b.time<anchorTime),local=aggregate(rows).filter(b=>b.time<anchorTime&&(!to||b.time<=to)).slice(-countBack);if(local.length){this.pages.set(symbol+'|'+interval+'|'+req.before,{hasMore:true,nextBefore:local[0].time});return local;}}
      const data=await call('getRemoteHistory',{symbol,interval,before:anchorTime,limit:countBack,sessionMode:this.sessionMode});
      if(req.signal?.aborted)throw new DOMException('Cancelled','AbortError');
      let bars=displayAggregateBars(data.bars||[],interval,symbol,this.sessionMode).filter(b=>b.time<anchorTime&&(!to||b.time<=to));
      const first=(data.bars||[]).reduce((n,b)=>Math.min(n,b.time),Infinity);if(data.hasMore&&bars.length&&first>bars[0].time)bars.shift();bars=bars.slice(-countBack);
      const key=symbol+'|'+interval;this.pages.set(key+'|'+req.before,{hasMore:bars.length>0,nextBefore:bars[0]?.time});
      if(!bars.length){liveMetrics.cacheError=l10n("ui.def3dc936e04");window.dispatchEvent?.(new CustomEvent('history:unavailable',{detail:{symbol,interval,message:liveMetrics.cacheError}}));}return bars;
    }
    // Read coarse summaries BEFORE opening/decompressing tens of thousands of minutes.
    // Only two recent buckets plus one API page are needed to update the live tail.
    let rolled=[];
    if(!req.before&&ROLLUP_INTERVALS.has(interval)){
      rolled=await rollupBars(this.provider,symbol,interval,to?to+1:Infinity,req.noCache&&from?5000:countBack,this.sessionMode);
      if(rolled.length)diskLimit=Math.min(diskLimit,Math.ceil(sourceRatio*2)+200);
    }
    if(req.signal?.aborted)throw new DOMException('Cancelled','AbortError');
    // Saved coarse history is the first paint. REST freshness and minute decompression must not block it.
    if(rolled.length&&!req.before&&!req.noCache){
      const merged=new Map(rolled.map(b=>[b.time,b]));
      const recent=aggregate(sortedRows(cache));for(const b of recent)if(b.time>rolled.at(-1).time)merged.set(b.time,b);
      const bars=[...merged.values()].sort((a,b)=>a.time-b.time).slice(-countBack),key=symbol+'|'+interval;
      const live0=this.last.get(key),live=live0&&(this.sessionMode!=='regular'||inRegularSession(live0.time,symbol))?live0:null;/* 3.3.7: 정규장만 볼 때 직전 비정규장 화면의 마지막 봉이 끝에 붙지 않게 */if(live&&bars.length&&live.time>=bars.at(-1).time){const i=bars.findIndex(b=>b.time===live.time);if(i>=0)bars[i]={...live};else bars.push({...live});}if(bars.length)this.last.set(key,{...bars.at(-1)});
      if(!cache.fastRefreshing){cache.fastRefreshing=true;void hydrateCache(cache,symbol,base,diskLimit,this.provider).then(()=>{if(cache.requiresRefresh||Date.now()-cache.updatedAt>=15000){cache.requiresRefresh=true;return refreshCachedHistory(cache,symbol,base,this.provider);}}).catch(e=>{liveMetrics.cacheError=e.message;}).finally(()=>{cache.fastRefreshing=false;});}
      liveMetrics.cacheHits++;return bars;
    }
    await hydrateCache(cache,symbol,base,diskLimit,this.provider);
    if(req.signal?.aborted)throw new DOMException('Cancelled','AbortError');
    const historical=Boolean(req.before);
    const anchor=historical?Date.parse(req.before)/1000:Infinity;
    let pageRows=[];
    // Cached rows before the anchor (binary search on the sorted cache); page rows the cache no longer holds are merged in.
    const rowsBefore=()=>{let rows=sortedRows(cache);const extra=pageRows.filter(b=>!cache.rows.has(b.time));if(extra.length){const m=new Map(rows.map(b=>[b.time,b]));for(const b of extra)m.set(b.time,b);rows=[...m.values()].sort((a,b)=>a.time-b.time);}
     if(!Number.isFinite(anchor))return rolled.length?rows.slice(-diskLimit):rows;let lo=0,hi=rows.length;while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].time<anchor)lo=mid+1;else hi=mid;}return rows.slice(0,lo);};
    let raw=rowsBefore();
    if(this.sessionMode==='regular')warmCalendars(raw,symbol);
    // Paint saved history first, even when the latest saved minute is old.
    // The refresh runs independently and asks native charts to resync afterwards.
    const localFirst=!historical&&!req.noCache&&aggregate(raw).length>0&&(cache.requiresRefresh||Date.now()-cache.updatedAt>=15000);
    if(localFirst){liveMetrics.cacheHits++;if(!cache.refreshing){cache.requiresRefresh=true;setTimeout(()=>refreshCachedHistory(cache,symbol,base,this.provider),100);}}
    if(historical&&aggregate(raw).length<(countBack||200)&&bridge.getCachedHistory){const stored=await dataCall(this.provider,'getCachedHistory',{symbol,interval:base,limit:diskLimit,before:new Date((anchor+(base==='1m'?60:0)-1)*1000).toISOString(),adjusted:true});pageRows=responseRows(stored,base);mergeHistory(cache,pageRows);raw=rowsBefore();}
    const wasCached=!req.noCache && cache.hasHistory && aggregate(raw).length>0 && (historical || Date.now()-cache.updatedAt<15000);
    const apiBefore=time=>new Date((time+(base==='1m'?60:0)-1)*1000).toISOString();
    let before=historical?apiBefore(raw[0]?.time??anchor):(!req.noCache&&raw.length&&!aggregate(raw).length?apiBefore(raw[0].time):null);
    let nextCursor,exhausted=false;
    // First paint uses one page. Shared minutes make later interval switches immediate.
    const cachedEnd=historical&&cache.exhaustedBefore!==undefined&&(!raw.length||raw[0].time<=cache.exhaustedBefore);
    if(cachedEnd)exhausted=true;
    const pageBudget=localFirst||cachedEnd?0:historical?8:this.sessionMode==='regular'&&base==='1m'?24:1;
    for(let page=0;page<pageBudget;page++) {
      if(req.signal?.aborted)throw new DOMException('Cancelled','AbortError');
      const ready=aggregate(raw);
      if((!historical && ready.length>0 && page>0) || (wasCached && !historical) || (historical && ready.length>=(countBack||200)))break;
      let data;try{data=await dataCall(this.provider,'getCandles',{symbol,interval:base,count:200,before,adjusted:true});}catch(e){
        // 3.3.13: Toss answers 404 for the minutes of a symbol that has not traded lately (warrants etc.); the daily bars exist.
        // Show it as no trades (the chart's empty state), not as a load error with a toast.
        if(base==='1m'&&(e?.status===404||/찾을 수 없|not.?found/i.test(String(e?.message||'')))){exhausted=true;break;}
        if(historical&&aggregate(raw).length&&String(e?.message||'').includes(l10n("ui.1bcfcde2454f"))){exhausted=true;break;}/* the free source has nothing older: the start of the history, not an error */
        if(aggregate(raw).length){liveMetrics.cacheError=l10n("ui.36749e5951a0")+e.message;break;}throw e;}
      if(req.signal?.aborted)throw new DOMException('Cancelled','AbortError');
      const rows=responseRows(data,base);
      if(data.historyReset){cache.rows.clear();cache.sorted=null;cache.pending=[];delete cache.exhaustedBefore;pageRows=[];rolled=[];}
      if(data.cacheWriteFailed)liveMetrics.cacheWriteFailures++;
      mergeHistory(cache,rows);if(historical)pageRows.push(...rows);
      if(!historical)cache.updatedAt=Date.now();
      raw=rowsBefore();
      exhausted=!(data.candles?.length && data.nextBefore);
      if(exhausted){cache.exhaustedBefore=rows[0]?.time??(Number.isFinite(anchor)?anchor:Infinity);break;}
      const cursor=Date.parse(data.nextBefore)/1000-(base==='1m'?60:0);
      if(!Number.isFinite(cursor)||(before&&Date.parse(data.nextBefore)>=Date.parse(before)))throw Error(l10n("ui.6e999264e814"));
      nextCursor=cursor;before=data.nextBefore;
    }
    if(this.sessionMode==='regular')warmCalendars(raw,symbol);
    let bars=aggregate(raw);
    if(to)bars=bars.filter(b=>b.time<=to);
    // First paint: fill the chart width from precomputed bars when the in-memory minutes are short.
    if(!historical&&ROLLUP_INTERVALS.has(interval)){
     const head=bars[0]?.time;
     if(!rolled.length&&!req.noCache&&bars.length<countBack)rolled=await rollupBars(this.provider,symbol,interval,head===undefined?Infinity:head+1,countBack,this.sessionMode);
     // The first minute bucket can be truncated; never replace its complete summary.
     // Keep summaries during refresh too, or refreshing a short tail erases paged history.
     if(rolled.length){const merged=new Map(rolled.map(b=>[b.time,b]));for(const b of bars)if(b.time!==head||raw[0]?.time<=b.time||!merged.has(b.time))merged.set(b.time,b);bars=[...merged.values()].sort((a,b)=>a.time-b.time);if(to)bars=bars.filter(b=>b.time<=to);}}
    // Request counts are trading bars, not elapsed wall-clock minutes. A weekend
    // or market closure must not discard the latest available trading session.
    // Keep the initial logical index range consistent with a cold first page.
    // Older saved rows remain available through native history paging.
    // Native refresh replaces its requested time window. Return every cached
    // bar in that window, so a late reconnect cannot erase already paged bars
    // between a short latest page and the controller's window boundary.
    if(req.noCache&&!historical){
      const windowBars=from?bars.filter(b=>b.time>=from):bars;
      bars=windowBars.length?windowBars:bars.slice(-countBack);
    }else{
      if(!historical&&bars.length>countBack)bars=bars.slice(-countBack);
      if(bars.length>countBack)bars=bars.slice(-countBack);
    }
    const key=symbol+'|'+interval;
    if(bars.length && (!this.last.has(key) || bars.at(-1).time>this.last.get(key).time))this.last.set(key,{...bars.at(-1)});
    if(historical){this.pages.set(key+'|'+req.before,{hasMore:bars.length>0||(!exhausted&&Number.isFinite(nextCursor)),nextBefore:bars[0]?.time??nextCursor});if(this.pages.size>16)this.pages.delete(this.pages.keys().next().value);}
    
    return bars;
  }

  async getBarsPage(req) {
    const before=new Date((req.before-1)*1000).toISOString();
    const bars=await this.getBars({...req,to:req.before-1,before,from:0});
    const key=normalizeSymbol(req.symbol||'NVDA')+'|'+mapOpenAlgoInterval(req.interval||'15m')+'|'+before;
    const page=this.pages.get(key);this.pages.delete(key);
    return {bars,...(page||{hasMore:bars.length>0,nextBefore:bars[0]?.time})};
  }
  subscribeBars(req, onBar, opts = {}) {
    const symbol = normalizeSymbol(req.symbol || 'NVDA');
    const interval = mapOpenAlgoInterval(req.interval || '15m');
    if(opts.seedFrom)this.last.set(symbol+'|'+interval,{...opts.seedFrom});
    const key = symbol;
    const listener = (tick) => {
      const price = Number(tick.price ?? tick.lastPrice ?? tick.close ?? tick.closePrice);
      if (!Number.isFinite(price)) return;
      const time = tsToSec(tick.timestamp ?? tick.dt ?? tick.tradedAt ?? Date.now());
      if (!Number.isFinite(time)) return;
      if(this.sessionMode==='regular'&&!inRegularSession(time,symbol))return;
      const volume = Number(tick.volume ?? tick.tradeVolume ?? tick.quantity ?? 0) || 0;
      const k = `${symbol}|${interval}`;
      const bt = bucketTime(time, interval,symbol,this.sessionMode);
      const prev = this.last.get(k);
      if(prev && bt<prev.time){liveMetrics.rejectedOlder++;return;}
      let bar;
      if (!prev || prev.time !== bt) bar = { time: bt, open: price, high: price, low: price, close: price, volume };
      else bar = { ...prev, high: Math.max(prev.high, price), low: Math.min(prev.low, price), close: price, volume: (prev.volume || 0) + volume };
      bar=liveDisplayBounds(bar,interval,symbol);
      this.last.set(k, bar); onBar(bar);liveMetrics.delivered++;liveMetrics.lastBarAt=Date.now();
    };
    if (!liveTickSubscribers.has(key)) liveTickSubscribers.set(key, new Set());
    liveTickSubscribers.get(key).add(listener);
    if(opts.onResync)resyncListeners.add(opts.onResync);
    const indexTimer=['KOSPI','KOSDAQ'].includes(symbol)&&opts.onResync?setInterval(opts.onResync,10000):null;
    return () => {if(indexTimer)clearInterval(indexTimer);liveTickSubscribers.get(key)?.delete(listener);if(opts.onResync)resyncListeners.delete(opts.onResync);};
  }
}
export function handleTrade(payload){
 if(payload?.type!=='message'||!payload.topic?.startsWith('trade:'))return;
 const tick=payload.data||{},symbol=normalizeSymbol(tick.symbol||tick.code||payload.topic.split(':').pop());
 const price=Number(tick.price??tick.lastPrice??tick.closePrice);if(!Number.isFinite(price)||price<=0)return;
 liveMetrics.received++;liveMetrics.lastTradeAt=Date.now();
 const volume=Number(tick.volume??tick.tradeVolume??tick.quantity??tick.ltq)||0;
 const time=bucketTime(tsToSec(tick.timestamp??tick.dt??tick.tradedAt??Date.now()),'1m');
 if(!Number.isFinite(time))return;
 const cache=cachedHistory(symbol,'1m'),old=cache.rows.get(time);
 cache.version=(cache.version||0)+1;(cache.pending??=[]).push({time});cache.rows.set(time,old?{...old,high:Math.max(old.high,price),low:Math.min(old.low,price),close:price,volume:old.volume+volume}:{time,open:price,high:price,low:price,close:price,volume});cache.updatedAt=Date.now();
 liveTickSubscribers.get(symbol)?.forEach(fn=>fn({...tick,price,volume,timestamp:time}));
}



