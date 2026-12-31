import {language} from './i18n.mjs';
// RS선 (O'Neil / IBD style relative strength line): the stock's close divided by its market index close, scaled to 100 at the first bar.
// A rising line means the stock is beating the market, a falling one that it lags; a new high of the line before the price is the classic tell.
//   • The index is picked from the chart's symbol: KOSPI / KOSDAQ for Korean codes, SPY for the rest (or set by hand in the settings).
//   • The engine's calc only gets the chart's bars, so the index's daily bars are fetched here, kept for 30 minutes, and every RS line
//     on the open charts is asked to recompute once they arrive (the same way script-js.mjs refreshes after request.security).
//   • A bar takes the index close of its own day (or the last one before it), so it works on daily, weekly and intraday charts alike.
import {registerIndicator} from './vendor/openalgo-charts.mjs';
import {TossDataFeed} from './toss-feed.mjs';
import {lookupSymbol} from './universe.mjs';
import {krPackId} from './kr-market.mjs';
export const RS_LINE_ID='rs-line';
const ko=()=>language!=='en';
const INDEXES=['auto','SPY','QQQ','KOSPI','KOSDAQ'],HISTORY=2500,FRESH=30*60e3,feed=new TossDataFeed(0,()=>HISTORY);
const cache=new Map();// index -> {bars, at, loading}
const autoIndex=symbol=>{const s=String(symbol||'').replace(/^.*:/,'');if(!s||/USDT$|^KRW-|^(KOSPI|KOSDAQ|SPX|NDX|DJI|VIX|SPY|QQQ)$/.test(s))return null;return /^\d/.test(s)?(krPackId(s)==='kosdaq'?'KOSDAQ':'KOSPI'):'SPY';};
function refreshCharts(){for(const c of window.grid?.cells?.()||[])for(const i of c.widget?.chart?.indicators?.()||[])if(i.indicatorId===RS_LINE_ID){try{i.setSettings({});}catch{}}}
function indexBars(ix){
 const hit=cache.get(ix);if(hit?.bars&&Date.now()-hit.at<FRESH)return hit.bars;
 if(!hit?.loading){const entry={bars:hit?.bars||null,at:hit?.at||0,loading:true};cache.set(ix,entry);
  feed.getBars({symbol:ix,exchange:lookupSymbol(ix)?.exchange||(/^KOS/.test(ix)?'KRX':'NYSEARCA'),interval:'1d',countBack:HISTORY})
   .then(rows=>{const list=(Array.isArray(rows)?rows:rows?.bars||[]).filter(b=>Number.isFinite(b?.close)&&b.close>0).sort((a,b)=>a.time-b.time);if(list.length){entry.bars=list;entry.at=Date.now();}})
   .catch(()=>{}).finally(()=>{entry.loading=false;if(entry.bars)refreshCharts();});}
 return hit?.bars||null;
}
registerIndicator({
 id:RS_LINE_ID,name:ko()?'RS선 (지수 대비 상대강도)':'RS line (vs index)',category:'Trend',placement:'pane',
 inputs:[
  {key:'index',type:'select',label:ko()?'비교 지수':'Index',default:'auto',options:INDEXES.map(v=>({label:v==='auto'?(ko()?'자동 (국내 KOSPI·KOSDAQ / 해외 SPY)':'Auto (KOSPI/KOSDAQ or SPY)'):v,value:v}))},
  {key:'color',type:'color',label:ko()?'선 색':'Line color',default:'#4fc3f7'}
 ],
 plots:[{key:'rs',type:'line',title:'RS',colorKey:'color',style:{lineWidth:2}}],
 calc:(bars,settings,state,context)=>{
  const n=bars?.length||0,out={rs:new Array(n).fill(null)};if(n<2)return out;
  const ix=settings?.index&&settings.index!=='auto'?settings.index:autoIndex(context?.symbol);if(!ix)return out;
  const list=indexBars(ix);if(!list)return out;
  // index bar for each chart bar: the last index close at or before the bar (12 h of slack for providers that stamp daily bars in UTC)
  let j=0,base=null;
  for(let i=0;i<n;i++){
   const t=bars[i].time+12*3600;while(j+1<list.length&&list[j+1].time<=t)j++;
   if(list[j].time>t||!(bars[i].close>0))continue;
   const ratio=bars[i].close/list[j].close;if(base==null)base=ratio;out.rs[i]=+(ratio/base*100).toFixed(3);
  }
  return out;
 },
 __pennyCache:true// indicator-cache.mjs must not keep its values: they change when the index bars arrive
});
