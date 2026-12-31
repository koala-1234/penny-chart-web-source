import {language} from './i18n.mjs';
// 3.2.94 (user request): "비교" like TradingView's Compare - another symbol drawn over the price chart.
// The other symbol's closes are scaled so both lines meet at the left edge of what is on screen; from there each line
// shows its own % move (the label on the right is the other symbol's change since that bar). Scrolling moves the meeting point.
//   • Bars come from the same feed as the chart (stored bars first), in the chart's own interval; kept 2 minutes (30 for daily).
//   • A chart bar takes the other symbol's last close at or before it (12 h slack for daily bars stamped in UTC).
//   • Several symbols: add the indicator again (toolbar "비교" button or the indicator list).
import {registerIndicator} from './vendor/openalgo-charts.mjs';
import {TossDataFeed} from './toss-feed.mjs';
export const COMPARE_ID='compare-symbol';
const ko=()=>language!=='en';
const COLORS=['#ff9f43','#a29bfe','#00d2d3','#ff6b81','#7bed9f','#eccc68'];
const feed=new TossDataFeed(0,()=>2000),cache=new Map();// symbol|interval -> {bars,at,loading,error}
const daily=iv=>!/^\d+(s|m|h)?$/.test(String(iv||''));   // 1m 15m 1h 60 = intraday; 1d 1D 1W 1M D = daily or longer
const clean=s=>String(s||'').trim().toUpperCase().replace(/^.*:/,'');
function refreshCharts(){for(const c of window.grid?.cells?.()||[])for(const i of c.widget?.chart?.indicators?.()||[])if(i.indicatorId===COMPARE_ID){try{i.setSettings({});}catch{}}}
function barsOf(symbol,interval,count){
 const key=symbol+'|'+interval,hit=cache.get(key),fresh=daily(interval)?30*60e3:2*60e3;
 if(hit?.bars&&Date.now()-hit.at<fresh&&hit.count>=count)return hit.bars;
 if(!hit?.loading&&!(hit?.error&&Date.now()-hit.at<60e3)){const entry={bars:hit?.bars||null,at:hit?.at||0,count,loading:true};cache.set(key,entry);
  feed.getBars({symbol,exchange:/^\d[0-9A-Z]{5}$/.test(symbol)||/^KOS(PI|DAQ)$/.test(symbol)?'KRX':'US',interval,countBack:Math.min(5000,count)})
   .then(r=>{const list=(Array.isArray(r)?r:r?.bars||[]).filter(b=>Number.isFinite(b?.close)&&b.close>0).sort((a,b)=>a.time-b.time);entry.bars=list;entry.error=list.length?null:'empty';})
   .catch(e=>{entry.error=e.message||'error';}).finally(()=>{entry.loading=false;entry.at=Date.now();refreshCharts();});}
 return hit?.bars||null;
}
// left edge on screen per chart (symbol|interval), read from the open charts; a scroll that moves it recomputes the lines
const edges=new Map();
function readEdges(){let moved=false;
 for(const c of window.grid?.cells?.()||[]){const w=c.widget;const mine=w?.chart?.indicators?.().filter(i=>i.indicatorId===COMPARE_ID)||[];if(!mine.length)continue;
  // the legend shows which symbol each line is (the engine's legend title is the indicator name; it is rebuilt now and then)
  for(const i of mine){try{const want=(ko()?'비교 · ':'Compare · ')+clean(i.settings().symbol),l=i.legend?.();if(l&&l.options?.().title!==want)l.setOptions({title:want});}catch{}}
  let data;try{data=w.series.getData();}catch{continue;}const r=w.chart.getVisibleLogicalRange?.();if(!data?.length||!r)continue;
  const i=Math.max(0,Math.min(data.length-1,Math.ceil(r.from))),t=data[i]?.time,k=clean(w.symbol?.())+'|'+(w.interval?.()||'');
  if(t!==undefined&&edges.get(k)!==t){edges.set(k,t);moved=true;}}
 if(moved)refreshCharts();}
setInterval(readEdges,400);
registerIndicator({
 id:COMPARE_ID,name:ko()?'비교 (다른 종목 겹쳐보기)':'Compare symbol',category:'Trend',placement:'onchart',
 inputs:[
  {key:'symbol',type:'text',label:ko()?'비교할 종목':'Symbol',default:'QQQ'},
  {key:'color',type:'color',label:ko()?'선 색':'Line color',default:COLORS[0]}
 ],
 plots:[{key:'cmp',type:'line',title:'Compare',colorKey:'color',style:{lineWidth:2}}],
 calc:(bars,settings,state,context)=>{
  const n=bars?.length||0,out={cmp:new Array(n).fill(null)};const sym=clean(settings?.symbol);if(n<2||!sym||sym===clean(context?.symbol))return out;
  const interval=context?.interval||'1d',list=barsOf(sym,interval,n);if(!list?.length)return out;
  const slack=daily(interval)?12*3600:0,edge=edges.get(clean(context?.symbol)+'|'+interval);
  // other symbol's close for every chart bar
  const other=new Array(n).fill(null);let j=0;
  for(let i=0;i<n;i++){const t=bars[i].time+slack;while(j+1<list.length&&list[j+1].time<=t)j++;if(list[j].time<=t&&bars[i].time-list[j].time<(daily(interval)?10*86400:7*86400))other[i]=list[j].close;}
  // meeting bar: the left edge on screen (or the first bar both have)
  let base=-1;if(edge!==undefined){for(let i=0;i<n;i++)if(bars[i].time>=edge&&other[i]&&bars[i].close>0){base=i;break;}}
  if(base<0)base=other.findIndex((v,i)=>v&&bars[i].close>0);if(base<0)return out;
  const k=bars[base].close/other[base];for(let i=0;i<n;i++)if(other[i])out.cmp[i]=+(other[i]*k).toPrecision(8);
  return out;
 },
 __pennyCache:true
});
/** Add a compare line for `symbol` to a chart widget (each new one gets the next colour). */
export function addCompare(widget,symbol){const sym=clean(symbol);if(!widget?.chart||!sym)return null;
 const have=widget.chart.indicators().filter(i=>i.indicatorId===COMPARE_ID);const same=have.find(i=>clean(i.settings?.().symbol)===sym);if(same)return same;
 return widget.chart.addIndicator(COMPARE_ID,{symbol:sym,color:COLORS[have.length%COLORS.length]});}
