import {t as l10n} from "./i18n.mjs";
import {lookupSymbol} from './universe.mjs';
import {readCompassFilter} from './compass-filter.mjs';
// Original transparent formula; this is not StockCharts' proprietary JdK calculation.
export const BASE_SECTORS=Object.freeze([['XLK',l10n("ui.bf3949b6fe3c")],['XLF',l10n("ui.778cc3fcc579")],['XLE',l10n("ui.7154da110a18")],['XLV',l10n("ui.52b334643569")],['XLI',l10n("ui.d19e3abaefe9")],['XLY',l10n("ui.1b7dff3cc3e1")],['XLP',l10n("ui.64f4ab0e6f21")],['XLU',l10n("ui.51ab685b3ec0")],['XLB',l10n("ui.85884279e724")],['XLRE',l10n("ui.fb33a90fed04")],['XLC',l10n("ui.d6572c214412")]]);
// 3.3.7 (user): stocks or ETFs the user adds to the rotation chart (compass filter, up to 10). SECTORS is changed in place so
// every module that imported it sees the same list; the 11 sector ETFs always come first.
export const SECTORS=[...BASE_SECTORS];
export function setRotationExtras(list=[]){const base=new Set(BASE_SECTORS.map(([s])=>s)),extra=[...new Set(list)].filter(s=>!base.has(s)&&s!=='SPY').slice(0,10);SECTORS.length=BASE_SECTORS.length;for(const s of extra)SECTORS.push([s,lookupSymbol(s)?.name||s]);return SECTORS;}
export function dailyCloses(rows,{before}={}){
 const days=new Map();
 for(const row of rows||[]){
  const raw=row.timestamp??row.time??row.date,ms=typeof raw==='number'?(raw<2e10?raw*1000:raw):Date.parse(raw);
  const close=Number(row.closePrice??row.close);if(!Number.isFinite(ms)||!Number.isFinite(close)||close<=0)continue;
  const date=new Date(ms).toISOString().slice(0,10);if(before&&date>=before)continue;
  const previous=days.get(date);if(!previous||ms>=previous.ms)days.set(date,{date,close,ms});
 }
 return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
export function quadrant(x,y){return x>=100?(y>=100?l10n("ui.cd5799828354"):l10n("ui.d43389376b46")):(y>=100?l10n("ui.5c1bd15c6aa4"):l10n("ui.de6a09e77f35"));}
// Ratio = 100 * (ETF/SPY) / SMA20(ETF/SPY).
// Momentum = 100 * Ratio / Ratio from five common trading sessions earlier.
export function rotationValues(sector,benchmark,{window=20,momentum=5,before}={}){
 if(!Number.isInteger(window)||window<2||!Number.isInteger(momentum)||momentum<1)throw Error(l10n("ui.db24331eb582"));
 const spy=new Map(dailyCloses(benchmark,{before}).map(p=>[p.date,p.close]));
 const joined=dailyCloses(sector,{before}).filter(p=>spy.has(p.date)).map(p=>({date:p.date,etfClose:p.close,spyClose:spy.get(p.date),value:p.close/spy.get(p.date)}));
 const strength=[];let sum=0;
 for(let i=0;i<joined.length;i++){
  sum+=joined[i].value;if(i>=window)sum-=joined[i-window].value;
  if(i>=window-1)strength.push({...joined[i],mean:sum/window,x:100*joined[i].value/(sum/window)});
 }
 const trail=[];for(let i=momentum;i<strength.length;i++){const x=strength[i].x,y=100*x/strength[i-momentum].x;if(Number.isFinite(x)&&Number.isFinite(y))trail.push({...strength[i],previousStrength:strength[i-momentum].x,x,y,quadrant:quadrant(x,y)});}
 return trail;
}
export function rotationTrail(sector,benchmark,{tail=12,...options}={}){
 if(!Number.isInteger(tail)||tail<1||tail>60)throw Error(l10n("ui.db24331eb582"));
 return rotationValues(sector,benchmark,options).slice(-tail).map(({date,x,y,quadrant})=>({date,x,y,quadrant}));
}
// Sequential requests reuse each provider's scheduler, persistent history store and pending-request cache.
// 3.2.95: refresh=false (opening the window) asks the provider only for ETFs whose saved bars stop before the last finished
// session; the 갱신 buttons pass refresh=true and ask for all of them.
const lastSession=before=>{const d=new Date((before||new Date().toISOString().slice(0,10))+'T12:00:00Z');do{d.setUTCDate(d.getUTCDate()-1);}while([0,6].includes(d.getUTCDay()));return d.toISOString().slice(0,10);};
export async function loadRotationData(call,provider,{onProgress=()=>{},onData=()=>{},before,refresh=true,count=200}={}){
 setRotationExtras(readCompassFilter().rotation);
 const data={},status={},symbols=['SPY',...SECTORS.map(([s])=>s)],req=symbol=>({provider,symbol,interval:'1d',limit:count,count,adjusted:true,background:true}),snapshot=()=>({data,status,provider,before});
 // Finish the local-cache pass first: a slow quote request must not hide other saved sectors.
 // saved bars of all 12 symbols are read at once (one after another took ~0.3 s each)
 onProgress(symbols[0]+l10n("ui.81b42c63e653"));await Promise.all(symbols.map(async symbol=>{let rows=[],error='';try{rows=(await call(provider==='toss'?'getCachedHistory':'getBrokerHistory',req(symbol))).candles||[];}catch(e){error=e.message;}data[symbol]=dailyCloses(rows,{before});status[symbol]={cached:true,error,date:data[symbol].at(-1)?.date||null};}));
 onData(snapshot());
 const current=lastSession(before);
 for(const symbol of symbols){if(!refresh&&data[symbol].length>=40&&(data[symbol].at(-1)?.date||'')>=current)continue;onProgress(symbol+l10n("ui.9fab4c799d74"));try{const response=await call(provider==='toss'?'getCandles':'getBrokerCandles',req(symbol)),fresh=response.candles||[];data[symbol]=dailyCloses([...(response.historyReset?[]:data[symbol]),...fresh],{before});status[symbol]={cached:!fresh.length,error:'',date:data[symbol].at(-1)?.date||null};}catch(e){status[symbol]={...status[symbol],error:e.message};}onData(snapshot());}
 return snapshot();
}
