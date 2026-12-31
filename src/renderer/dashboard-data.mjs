import {t as l10n} from "./i18n.mjs";
import {MARKET_DASH_ROWS,dashboardMetrics,dailyBars} from './dashboard-metrics.mjs';
import {marketClock,regularSession,isKorea,inRegularSession,installSessionCalendar} from './market-session.mjs';

const jobs=new Map();
async function cached(key,ttl,fn){
 const old=jobs.get(key);if(old&&Date.now()-old.at<ttl)return old.job;
 const record={at:Date.now(),job:Promise.resolve().then(fn)};jobs.set(key,record);
 record.job.catch(()=>jobs.delete(key));while(jobs.size>80)jobs.delete(jobs.keys().next().value);
 return record.job;
}
const sectorMap={technology:'XLK','information technology':'XLK',financials:'XLF','financial services':'XLF',finance:'XLF',energy:'XLE',healthcare:'XLV','health care':'XLV',industrials:'XLI','consumer cyclical':'XLY','consumer discretionary':'XLY','consumer defensive':'XLP','consumer staples':'XLP',utilities:'XLU','basic materials':'XLB',materials:'XLB','real estate':'XLRE','communication services':'XLC'};
const ticker=s=>String(s||'').split(':').at(-1).trim().toUpperCase();
export function dashboardContext(bars,cells=[]){
 const matches=[];
 for(const c of cells){const w=c.widget;if(!w?.series?.getData)continue;const b=w.series.getData();
  if(b===bars||b?.length===bars.length&&b[0]?.time===bars[0]?.time&&['time','open','high','low','close','volume'].every(k=>b.at(-1)?.[k]===bars.at(-1)?.[k]))matches.push(w);
 }
 const symbols=new Set(matches.map(w=>ticker(w.symbol())));
 // Identical data on two different symbols is ambiguous: omit company data instead of borrowing the active chart.
 if(symbols.size!==1)return {symbol:'',interval:''};
 return {symbol:[...symbols][0],interval:matches[0].interval?.()||''};
}
export async function loadDashboardMetrics({symbol,interval='',bars=[],inputs={},provider='toss',call,now=Date.now()}={}){
 const selected=MARKET_DASH_ROWS.filter(([,key])=>inputs[key]);
 if(!inputs.dashOn||!selected.length)return null;
 symbol=ticker(symbol);
 if(!symbol)return dashboardMetrics({});
 const kr=isKorea(symbol),today=marketClock(now/1000,symbol).date;
 const intraday=/^\d+[mh]$/.test(interval),chartDaily=interval==='1d';
 const chartDate=bars.length?(chartDaily?new Date(bars.at(-1).time*1000).toISOString().slice(0,10):marketClock(bars.at(-1).time,symbol).date):today;
 async function history(sym){
  return cached('daily|'+provider+'|'+sym,30000,async()=>{
   const req={provider,symbol:sym,interval:'1d',limit:400,count:400,adjusted:true,background:true};
   let rows=[];try{rows=dailyBars((await call(provider==='toss'?'getCachedHistory':'getBrokerHistory',req))?.candles||[]);}catch{}
   // One network refresh per five minutes, also for failed/empty responses. Shared provider scheduling still applies.
   if(rows.length<260||rows.at(-1)?.date<chartDate){
    const fresh=await cached('refresh|'+provider+'|'+sym,300000,async()=>{try{return dailyBars((await call(provider==='toss'?'getCandles':'getBrokerCandles',req))?.candles||[]);}catch{return [];}});
    if(fresh.length)rows=dailyBars([...rows,...fresh]);
   }
   return rows;
  });
 }
 const keys=new Set(selected.map(([id])=>id));
 // 3.3.16: extra rows
 if(inputs.dashRsScore)keys.add('rsScore');if(inputs.dashGroup)keys.add('group');
 const needsCompany=['float','cap','sector','rs','group'].some(k=>keys.has(k));
 const companyJob=needsCompany?cached('company|'+symbol+'|'+[...keys].sort().join(','),300000,async()=>{
  let status={};try{status=await call('financialStatus');}catch{}
  const out={};
  const merge=data=>{if(!data)return;for(const [k,v]of Object.entries(data.values||{}))if(v!=null)out[k]=v;
   // SEC's shares field is Entity/CommonStockSharesOutstanding. FMP's shares field is diluted weighted-average shares.
   if(data.source==='SEC EDGAR'&&Number.isFinite(data.values?.shares))out.outstandingShares=data.values.shares;
   out.currency=data.currency||out.currency;out.asOf=data.asOf||out.asOf;out.stale=!!data.stale;};
  const fmp=status.fmp?.configured&&status.fmp.enabled!==false;
  // Read cached financials even when the connection is no longer configured; the backend never invents missing fields.
  if(kr||status.sec?.configured||!fmp)try{merge(await call('financialCompany',{symbol}));}catch{}
  if(!kr&&fmp){
   try{merge(await call('fmpProfile',{symbol}));}catch{}
   if(keys.has('float')||keys.has('cap'))try{merge(await call('fmpSharesFloat',{symbol}));}catch{}
  }
  return out;
 }):Promise.resolve({});
 const calendarJob=(keys.has('pvol')||intraday)?cached('calendar|'+(kr?'KR':'US')+'|'+today,6*3600000,async()=>{
  try{const data=await call('getSessionCalendar',{market:kr?'KR':'US',date:today});if(data?.today)installSessionCalendar(kr?'KR':'US',data);}catch{}
 }):Promise.resolve();
 const [stored,financial]=await Promise.all([history(symbol),companyJob,calendarJob]);
 let daily=stored;
 // Same-source daily chart bars supply the newest forming/closed day. Never append a 5m/weekly bar as a daily bar.
 if(chartDaily&&bars.length)daily=dailyBars([...stored,...bars]);
 const session=regularSession(now/1000,symbol);
 const sessionInfo=session?{date:today,elapsed:Math.max(0,Math.min(session.end,now/1000)-session.start),duration:session.end-session.start,estimated:session.estimated}:null;
 let current=null;
 if(intraday&&bars.length&&session&&chartDate===today){
  const step=Number(interval.slice(0,-1))*(interval.endsWith('h')?3600:60);
  const regular=bars.filter(b=>inRegularSession(b.time,symbol)&&marketClock(b.time,symbol).date===today&&b.time<=now/1000);
  // A cropped intraday chart cannot provide today's total volume or low. Require continuous coverage from the open.
  const complete=regular.length&&regular[0].time<=session.start+1&&regular.every((b,i)=>i===0||b.time-regular[i-1].time<=step+1)&&regular.at(-1).time+step>=Math.min(now/1000,session.end)-1;
  if(complete)current={date:today,time:session.start,open:regular[0].open,high:Math.max(...regular.map(b=>b.high)),low:Math.min(...regular.map(b=>b.low)),close:regular.at(-1).close,volume:regular.every(b=>Number.isFinite(b.volume))?regular.reduce((s,b)=>s+b.volume,0):null};
 }
 const sectorSymbol=!kr&&keys.has('sector')?sectorMap[String(financial.sector||'').toLowerCase()]||'':'';
 const [sectorBars,benchmark,rsBench]=await Promise.all([sectorSymbol?history(sectorSymbol):[],sectorSymbol?history('SPY'):[],keys.has('rsScore')?history(kr?'069500':'SPY'):[]]);
 const result=dashboardMetrics({daily,current,session:sessionInfo,nowDate:today,asOf:chartDate,financial,currency:financial.currency||(kr?'KRW':/^[A-Z][A-Z0-9.-]*$/.test(symbol)?'USD':''),sectorBars,benchmark,sectorSymbol,rsBench});
 // Do not present the previous session's volume/low as today's intraday statistics while today's daily candle is missing.
 if(chartDate===today&&result.date!==today){for(const id of ['vol','pvol','lod'])result.rows[id]={value:null,text:l10n('en103.ui.noRegularToday'),reason:''};}
 return result;
}
