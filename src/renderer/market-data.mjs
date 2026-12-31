import {t as l10n} from "./i18n.mjs";
import {marketBars} from './market-regime.mjs';
// 판정은 SPY·QQQ만 쓰고, IWM(러셀 2000 ETF)은 표시용이다. 셋 다 로컬 저장 일봉을 먼저 읽는다.
const INDEX_SYMBOLS=['SPY','QQQ','IWM'];
// 코스피·코스닥 팩은 KOSPI·KOSDAQ 지수로 판정하고 서울 날짜를 쓴다 (VIX 없음)
export const KR_PACKS=['kospi','kosdaq'];
// 코스피·코스닥 나침반은 막아 둠 (1000종목 넘는 일봉 읽기·받기가 무거움). 다시 열려면 true.
export const KR_COMPASS=false;
export const compassPacksShown=packs=>KR_COMPASS?packs:(packs||[]).filter(p=>!isKrUniverse(p));
export const isKrUniverse=u=>KR_PACKS.includes(u?.id)||u?.market==='KR';
export const indexSymbolsOf=u=>isKrUniverse(u)?['KOSPI','KOSDAQ']:INDEX_SYMBOLS;
// The first day whose daily bar is not finished yet; bars before it are used ("before").
// 3.3.4: once the market has closed (New York 16:30 / Seoul 16:00) the day's own bar counts. Before this, the session that had
// just closed stayed out until midnight in New York, so a Korean morning always showed the market one session late.
export const marketToday=(u,now=new Date())=>{const kr=isKrUniverse(u),p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:kr?'Asia/Seoul':'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(x=>[x.type,x.value]));const day=p.year+'-'+p.month+'-'+p.day;if(Number(p.hour)*60+Number(p.minute)<(kr?960:990))return day;const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);};
// The normal provider IPC persists these candles in the existing history store.
export async function loadMarketData(request,{provider='free',universe={},before,force=false,localOnly=false,localBatch=8,batch=!!globalThis.tossDesk?.getCompassHistoryBatch,batchSize=25,active=()=>true,onData=()=>{},onProgress=()=>{}}={}){
 const kr=isKrUniverse(universe),INDEX_SYMBOLS=indexSymbolsOf(universe),REF=INDEX_SYMBOLS[0];
 const symbols=[...new Set(universe.symbols||[])],all=[...new Set([...INDEX_SYMBOLS,...symbols])],set={indices:{},stocks:{},symbols,before,universe,vix:null,localHistory:{},indexSymbols:INDEX_SYMBOLS.slice(0,2),extraIndex:INDEX_SYMBOLS[2]||null},errors=[];
 const req=symbol=>({provider,symbol,interval:'1d',limit:360,count:200,adjusted:true,background:true,...(set.indices[REF]?.length?{referenceDates:set.indices[REF].slice(-300).map(p=>p.date)}:{})});
 // Free KR dailies arrive as UTC ('2026-10-25T15:00Z' = Seoul 26th); marketBars slices YYYY-MM-DD from the string, so map to Seoul calendar dates first (same as judge-panel).
 const SEOUL=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
 const seoulDay=c=>{const t=c?.timestamp??c?.time;if(typeof t!=='string'||!/(Z|[+-]00:?00)$/.test(t))return c;const ms=Date.parse(t);return Number.isFinite(ms)?{...c,timestamp:SEOUL.format(new Date(ms))+'T00:00:00.000+09:00',time:undefined}:c;};
 const normalize=rows=>kr?(rows||[]).map(r=>(r&&typeof r.date==='string'&&r.close!=null&&r.timestamp==null&&r.time==null&&r.openPrice==null)?r:seoulDay(r)):rows;
 const put=(symbol,rows)=>{set.stocks[symbol]=marketBars(normalize(rows),{before});if(INDEX_SYMBOLS.includes(symbol))set.indices[symbol]=set.stocks[symbol];};
 let lastPublished=0,checked=0,updated=0,failed=0,consecutive=0,blocked=false;
 const progress=(phase,symbol='')=>onProgress({phase,symbol,checked,total:all.length,updated,failed,blocked,local:Object.values(set.localHistory).filter(Boolean).reduce((a,p)=>({daily:a.daily+(p.daily||0),aggregated:a.aggregated+(p.aggregated||0),closeOnly:a.closeOnly+(p.closeOnly||0)}),{daily:0,aggregated:0,closeOnly:0})});
 const readLocal=async symbol=>{try{const cached=await request('getCompassHistory',req(symbol));put(symbol,cached.candles||[]);set.localHistory[symbol]=cached.local||null;}catch(e){put(symbol,[]);errors.push({symbol,phase:'cache',error:e.message});}checked++;};
 // 3.4.4: saved dailies go a group at a time over one IPC (compass:history-batch; each item is what compass:history answers):
 // Penny ChartR pays ~1.2 ms per IPC call, 150 single calls were ~0.4 s warm. The first group stays localBatch long so the
 // first saved stocks still show at once. A host without the channel (older preload or host, an answer that is not one item
 // per request) falls back to readLocal for the rest of this load.
 const readGroup=async group=>{let res;try{res=await request('getCompassHistoryBatch',group.map(req));}catch{}if(!Array.isArray(res)||res.length!==group.length){batch=false;return false;}
  group.forEach((symbol,i)=>{const r=res[i];try{if(!r?.ok)throw new Error(r?.error?.message||l10n("ui.dc9ab089e542"));const cached=r.data;put(symbol,cached.candles||[]);set.localHistory[symbol]=cached.local||null;}catch(e){put(symbol,[]);errors.push({symbol,phase:'cache',error:e.message});}checked++;});return true;};
 // 3.2.108: the count goes out from the start (0/N) and after each index, so the Compass loading screen shows 로컬 일봉·분봉 확인 at once
 // (the first count used to come only after the three indices; on the first open of a day that took over 4 s and the screen gave up)
 progress('cache');for(const symbol of INDEX_SYMBOLS){if(!active())break;await readLocal(symbol);progress('cache');}if(active())onData(set);lastPublished=Date.now();
 const rest=all.filter(s=>!INDEX_SYMBOLS.includes(s));for(let i=0,n;i<rest.length&&active();i+=n){n=Math.min(i?Math.max(batchSize,localBatch):localBatch,rest.length-i);if(!(batch&&n>1&&await readGroup(rest.slice(i,i+n)))){n=Math.min(localBatch,rest.length-i);await Promise.all(rest.slice(i,i+n).map(readLocal));}if(active()&&(checked<=INDEX_SYMBOLS.length+localBatch||checked===all.length||Date.now()-lastPublished>=120)){onData(set);lastPublished=Date.now();}progress('cache');}
 if(!active())return {data:set,errors,cancelled:true};onData(set);
 if(localOnly){const dates=(set.indices[REF]||[]).map(p=>p.date),days=symbols.map(s=>new Set((set.stocks[s]||[]).map(p=>p.date))),need=Math.ceil(symbols.length*0.7);set.asOf=[...dates].reverse().find(d=>days.filter(h=>h.has(d)).length>=need)||dates.at(-1);progress('complete');return {data:set,errors,blocked:false,cancelled:false};}   /* judge on the newest day that most saved stocks already have (the index is often fresher than the stocks) */   // background reading (판정 tab): saved daily bars only
 const requiredDates=()=>{const dates=(set.indices[REF]||[]).slice(-300).map(p=>p.date);return dates;};
 const holes=symbol=>{const required=requiredDates(),map=new Map((set.stocks[symbol]||[]).map(p=>[p.date,p])),highDates=new Set(required.slice(-262));return required.filter(d=>{const p=map.get(d);return !p||(highDates.has(d)&&(p.high===null||p.low===null));});};
 const fetchSymbol=async symbol=>{let rows=set.stocks[symbol]||[],cursor,previous;try{for(let page=0;page<3&&active();page++){const gaps=holes(symbol);const latest=rows.at(-1)?.date,reference=set.indices[REF]?.at(-1)?.date;const gap=gaps.at(-1);if(!force&&gap&&reference&&latest===reference&&page===0)cursor=gap+'T23:59:59.999Z';const response=await request(provider==='toss'?'getCandles':'getBrokerCandles',{...req(symbol),...(cursor?{before:cursor}:{})});if(!active())return;if(response.historyReset)rows=[];rows=marketBars([...rows,...normalize(response.candles||[])],{before});put(symbol,rows);const next=response.nextBefore;if((rows.length>=300&&!holes(symbol).length)||!next||next===cursor||next===previous)break;previous=cursor;cursor=next;}if(!rows.length)throw Error(l10n("ui.f9c132b9561c"));put(symbol,rows);updated++;consecutive=0;}catch(e){if(!active())return;failed++;consecutive++;errors.push({symbol,phase:'update',error:e.message});if(consecutive>=3)blocked=true;}progress('update',symbol);};
 // Local first: do not refresh a complete, current benchmark just because the window opened.
 const previousSession=()=>{const d=new Date((before||new Date().toISOString().slice(0,10))+'T12:00:00Z');do{d.setUTCDate(d.getUTCDate()-1);}while([0,6].includes(d.getUTCDay()));return d.toISOString().slice(0,10);};
 for(const symbol of INDEX_SYMBOLS){if(!active()||blocked)break;const rows=set.stocks[symbol]||[];if(force||rows.length<300||rows.at(-1)?.date<previousSession()||rows.slice(-262).some(p=>p.high===null||p.low===null))await fetchSymbol(symbol);}if(active())onData(set);
 // A short benchmark (e.g. KOSPI with ~200 Toss bars) only sends stocks below 300 saved bars back to the provider,
 // not every stock: holes() already checks each stock against the benchmark dates that exist.
 // 3.2.95: a stock the provider could not fill (new listing, delisted, a gap the provider also lacks) is remembered with its
 // number of missing days. Until the benchmark gets a new day, opening the window does not ask for it again unless more days
 // are missing; 갱신 (force) always asks.
 const UNFILLABLE='desktop.compass.unfillable.v1',refLast=(set.indices[REF]||[]).at(-1)?.date||'',memoKey=(universe.id||'')+'|'+refLast;
 let unfillable={};try{const saved=JSON.parse(localStorage.getItem(UNFILLABLE)||'null');if(saved?.key===memoKey)unfillable=saved.symbols||{};}catch{}
 const known=symbol=>!force&&Number.isFinite(unfillable[symbol])&&holes(symbol).length<=unfillable[symbol];
 // 3.2.95: 갱신 (force) no longer asks for all ~500 stocks: only those whose saved bars stop before the last finished session,
 // that still have missing days (the remembered ones included) or that are short. The data collector keeps the rest current.
 const stale=symbol=>((set.stocks[symbol]||[]).at(-1)?.date||'')<previousSession();
 const short=symbol=>(set.stocks[symbol]||[]).length<Math.min(300,Math.max(252,requiredDates().length));
 const needs=symbol=>force?stale(symbol)||holes(symbol).length>0||short(symbol):!known(symbol)&&(holes(symbol).length>0||short(symbol));
 const pending=symbols.filter(s=>!INDEX_SYMBOLS.includes(s)&&needs(s));let completed=0;
 for(let i=0;i<pending.length&&active()&&!blocked;i+=2){await Promise.all(pending.slice(i,i+2).map(fetchSymbol));completed+=2;if(active()&&(completed%10===0||i+2>=pending.length))onData(set);}
 if(active()&&!blocked&&refLast){const failedNow=new Set(errors.filter(e=>e.phase==='update').map(e=>e.symbol));for(const s of pending){if(failedNow.has(s))continue;const left=holes(s).length;if(left>0)unfillable[s]=left;else delete unfillable[s];}try{localStorage.setItem(UNFILLABLE,JSON.stringify({key:memoKey,symbols:unfillable}));}catch{}}
 if(active()&&!kr){try{const quotes=await request('widgetQuotes',['VIX']),v=quotes.find?.(q=>q.id==='VIX');if(v&&Number.isFinite(v.price)){const ms=typeof v.timestamp==='number'?(v.timestamp<2e10?v.timestamp*1000:v.timestamp):Date.parse(v.timestamp);set.vix={value:v.price,date:Number.isFinite(ms)?new Date(ms).toISOString().slice(0,10):null,source:v.source,stale:!!v.stale};}}catch{}if(active())onData(set);}
 progress(blocked?'blocked':'complete');return {data:set,errors,blocked,cancelled:!active()};
}
