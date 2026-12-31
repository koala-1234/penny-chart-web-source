import {t as l10n} from "./i18n.mjs";
// Shared WebSocket per pair/timeframe, native history paging, and automatic disk cache.
export const CRYPTO_INTERVALS=['1m','3m','5m','15m','30m','1h','4h','1d','1W','1mo'];
export const isCryptoSymbol=s=>/^(KRW-[A-Z0-9]+|[A-Z0-9]+USDT)$/.test(String(s));
const sessions=new Map();
let received=0,lastAt=0,lastState='idle',streamEvents=0,restRefreshes=0;
const status=(s,text)=>{lastState=s;document.querySelector('#status').textContent=text;};
export const diagnostics=()=>({received,lastAt,state:lastState,sessions:sessions.size,streamEvents,restRefreshes});
async function bars(req){const r=await window.tossDesk.cryptoBars(req);if(!r.ok)throw Error(r.error.message);if(r.data.stale)status('stale',l10n("ui.6a1a1bd1d7b0")+r.data.error);return r.data;}
function session(symbol,interval){
 const key=symbol+'|'+interval;if(sessions.has(key))return sessions.get(key);
 const listeners=new Set(),upbit=symbol.startsWith('KRW-'),label=upbit?l10n("menus.391b90947905"):'Binance';let ws,retry,poll,disposed=false,delay=1000,last,revision=0,refreshing=false;
 const deliver=b=>{if(disposed||last&&b.time<last.time)return;last=b;revision++;received++;lastAt=Date.now();for(const l of listeners)l.onBar(b);window.dispatchEvent(new CustomEvent('crypto-bar',{detail:{symbol,bar:b}}));};
 const refresh=async()=>{if(refreshing||disposed)return;refreshing=true;const startedRevision=revision;try{const r=await bars({symbol,interval,countBack:2,noCache:true});if(!disposed){restRefreshes++;if(startedRevision===revision)for(const b of r.bars)deliver(b);if(r.stale)status('stale',label+l10n("ui.7ef5a8f1501d"));}}catch(e){if(!disposed)status('error',label+' · '+e.message);}finally{refreshing=false;}};
 const subscriptionId=crypto.randomUUID();let connected=false,hasConnected=false;
 const offEvent=window.tossDesk.onCryptoEvent(event=>{if(disposed||event.subscriptionId!==subscriptionId)return;
  if(event.type==='state'){connected=event.state==='connected';status(event.state,label+l10n("ui.9b4450abf81d")+(connected?l10n("ui.3897b9655863"):l10n("ui.8acc3102c789")));if(connected){if(hasConnected)for(const l of listeners)l.onResync?.();hasConnected=true;void refresh();}return;}
  const data=event.data;let b;
  if(upbit){if(!data.type?.startsWith('candle.'))return;b={time:Date.parse(data.candle_date_time_utc+'Z')/1000,open:+data.opening_price,high:+data.high_price,low:+data.low_price,close:+data.trade_price,volume:+data.candle_acc_trade_volume};}
  else{if(!data.k)return;const k=data.k;b={time:k.t/1000,open:+k.o,high:+k.h,low:+k.l,close:+k.c,volume:+k.v};}
  if([b.time,b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)&&b.close>0&&b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close)){streamEvents++;deliver(b);}
 });
 function connect(){if(disposed)return;
  if(upbit&&['1d','1W','1mo'].includes(interval)){status('polling',l10n("ui.700eb5e18bf1"));void refresh();return;}
  void window.tossDesk.cryptoSubscribe({subscriptionId,symbol,interval}).then(r=>{if(!r.ok)status('error',r.error.message);}).catch(e=>status('error',e.message));
 }
 connect();poll=setInterval(()=>{if((upbit&&['1d','1W','1mo'].includes(interval))||!connected)void refresh();},5000);
 const s={listeners,seed(b){if(b&&(!last||b.time>last.time))last=b;},dispose(){disposed=true;clearTimeout(retry);clearInterval(poll);offEvent();void window.tossDesk.cryptoUnsubscribe({subscriptionId});sessions.delete(key);}};sessions.set(key,s);return s;
}
export class CryptoDataFeed{
 constructor(){this.offs=new Set();}
 async getBars(req){if(!req.before&&!req.noCache&&window.tossDesk.lanChartCache){try{const r=await window.tossDesk.lanChartCache({symbol:req.symbol,interval:req.interval==='1W'?'1w':req.interval,source:req.symbol.startsWith('KRW-')?'upbit':'binance',count:req.countBack||200});if(r.ok&&r.data?.bars?.length)return r.data.bars;}catch{}}const r=await bars({...req,symbol:req.symbol,interval:req.interval,countBack:req.countBack||200});if(r.refreshing)void bars({...req,noCache:true}).then(()=>{for(const l of sessions.get(req.symbol+'|'+req.interval)?.listeners||[])l.onResync?.();}).catch(()=>{});return r.bars;}
 async getBarsPage(req){const r=await bars({...req,countBack:req.countBack||200});return {bars:r.bars,hasMore:r.hasMore,nextBefore:r.bars[0]?.time};}
 subscribeBars(req,onBar,opts={}){const s=session(req.symbol,req.interval),listener={onBar,onResync:opts.onResync};s.seed(opts.seedFrom);s.listeners.add(listener);const off=()=>{s.listeners.delete(listener);this.offs.delete(off);if(!s.listeners.size)s.dispose();};this.offs.add(off);return off;}
 destroy(){for(const off of [...this.offs])off();}
}
