// 4.0.9: 차트 이벤트 표시. Dividend (D), split (S) and earnings (E) badges along the bottom of the price pane of every stock
// chart, an explanation on hover, and the next earnings date in the bottom-right corner. Data: market:chart-events
// (Yahoo dividends / splits, Yahoo + SEC earnings; the host caches it for 12 hours). A fixed button next to 매매 표시 turns
// the marks on and off; its right-click menu picks the kinds.
import {t as l10n} from './i18n.mjs';
import {call} from './toss-feed.mjs';

const KEY='desktop.chart.events.v1';
const KINDS=['div','split','earn'];
const COLOR={div:'#26a69a',split:'#ab7cf0',earn:'#f5a524'};
const LETTER={div:'D',split:'S',earn:'E'};
const KIND_KEY={div:'chartEvents.kindDiv',split:'chartEvents.kindSplit',earn:'chartEvents.kindEarn'};
const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&typeof v==='object')return {on:v.on!==false,div:v.div!==false,split:v.split!==false,earn:v.earn!==false};}catch{}return {on:true,div:true,split:true,earn:true};};
export const chartEventsSettings=read;
export function saveChartEvents(next){const v={...read(),...next};try{localStorage.setItem(KEY,JSON.stringify(v));}catch{}dispatchEvent(new CustomEvent('penny:chartEvents',{detail:v}));}

// ---- bars -> calendar days -------------------------------------------------------------------------------------------
const fmtCache=new Map();
function dayOf(sec,tz,utc){const d=new Date(sec*1000);if(utc||!tz)return d.toISOString().slice(0,10);
 let f=fmtCache.get(tz);if(!f){try{f=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'});}catch{f=null;}fmtCache.set(tz,f);}
 return f?f.format(d):d.toISOString().slice(0,10);}
// Daily bars stamped at UTC midnight carry their date in UTC; any other stamp (an exchange's midnight or open) is read in the
// exchange's time zone. Intraday: the first bar of the day. Daily and longer: the bar that holds the day (the last one that
// starts on or before it).
export function placeEvents(bars,events,tz,today=new Date().toISOString().slice(0,10)){
 if(!bars?.length||!events?.length)return [];
 const times=bars.map(b=>typeof b.time==='number'?b.time:Date.parse(b.time)/1000);
 const gaps=[];for(let i=1;i<times.length&&gaps.length<50;i++)gaps.push(times[times.length-i]-times[times.length-i-1]);gaps.sort((a,b)=>a-b);
 const intraday=gaps.length>0&&gaps[Math.floor(gaps.length/2)]<86400;
 const utc=!intraday&&times.every(t=>t%86400===0);
 const days=times.map(t=>dayOf(t,tz,utc));
 const out=new Map();
 for(const e of events){if(!e?.date||e.date>today||e.date<days[0])continue;
  let lo=0,hi=days.length;   // first index with day >= e.date
  while(lo<hi){const m=(lo+hi)>>1;if(days[m]<e.date)lo=m+1;else hi=m;}
  let i;if(intraday){if(lo>=days.length||days[lo]!==e.date)continue;i=lo;}
  else{i=lo<days.length&&days[lo]===e.date?lo:lo-1;if(i<0)continue;}
  const time=times[i];if(!out.has(time))out.set(time,[]);out.get(time).push(e);}
 return [...out].map(([time,list])=>({time,events:list.sort((a,b)=>KINDS.indexOf(a.type)-KINDS.indexOf(b.type))}));
}

// ---- text --------------------------------------------------------------------------------------------------------------
const n=(v,d=2)=>Number.isFinite(v)?Number(v).toLocaleString(undefined,{maximumFractionDigits:d}):'';
export function describe(e,currency){
 if(e.type==='div')return l10n('chartEvents.div')+' '+e.date+' · '+n(e.amount,4)+(currency?' '+currency:'');
 if(e.type==='split')return (e.factor<1?l10n('chartEvents.reverse'):l10n('chartEvents.split'))+' '+e.date+' · '+e.ratio;
 let s=l10n('chartEvents.earn')+' '+e.date;
 if(e.quarter)s+=' ('+e.quarter+')';
 if(Number.isFinite(e.eps))s+=' · EPS '+n(e.eps)+(Number.isFinite(e.estimate)?' / '+l10n('chartEvents.estimate')+' '+n(e.estimate):'')+(Number.isFinite(e.surprise)?' ('+(e.surprise>0?'+':'')+n(e.surprise)+'%)':'');
 else if(e.source==='sec')s+=' · '+l10n('chartEvents.sec');
 return s;
}
export function describeNext(next){if(!next?.date)return '';return l10n('chartEvents.next')+' '+next.date+(next.estimated?' '+l10n('chartEvents.estimated'):'')+(Number.isFinite(next.estimate)?' · EPS '+l10n('chartEvents.estimate')+' '+n(next.estimate):'');}

// ---- the primitive -----------------------------------------------------------------------------------------------------
export class ChartEventsPrimitive{
 constructor(source){this.source=source;this.host=null;this.positions=[];}
 attached(host){this.host=host;}
 detached(){this.host=null;this.positions=[];}
 zOrder(){return 'top';}
 autoscaleInfo(){return null;}
 refresh(){this.host?.requestUpdate();}
 draw(ctx,c){const d=c.dpr||1;this.positions=[];const s=this.source();if(!s)return;
  ctx.save();ctx.beginPath();ctx.rect(0,0,c.plotWidth*d,c.plotHeight*d);ctx.clip();
  const size=18,gap=3,base=c.plotHeight-size/2-36;
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`700 ${11.5*d}px system-ui, sans-serif`;
  for(const g of s.groups){const i=c.dataLayer.timeToIndex(g.time);if(i==null)continue;const x=c.timeScale.indexToX(i);if(!Number.isFinite(x)||x<-size||x>c.plotWidth+size)continue;
   const kinds=[...new Set(g.events.map(e=>e.type))];
   kinds.forEach((k,j)=>{const y=base-j*(size+gap);
    ctx.fillStyle=COLOR[k];ctx.strokeStyle='rgba(0,0,0,.55)';ctx.lineWidth=d;
    ctx.beginPath();if(ctx.roundRect)ctx.roundRect((x-size/2)*d,(y-size/2)*d,size*d,size*d,3*d);else ctx.rect((x-size/2)*d,(y-size/2)*d,size*d,size*d);ctx.fill();ctx.stroke();
    ctx.fillStyle='#111';ctx.fillText(LETTER[k],x*d,(y+0.5)*d);
    this.positions.push({x,y,size,events:g.events.filter(e=>e.type===k)});});
  }
  if(s.next){const text=describeNext(s.next);if(text){ctx.font=`500 ${10.5*d}px system-ui, sans-serif`;ctx.textAlign='right';ctx.textBaseline='bottom';
   const w=ctx.measureText(text).width/d+12,x=c.plotWidth-6,y=c.plotHeight-36-size-8;
   ctx.fillStyle='rgba(20,20,20,.72)';ctx.beginPath();if(ctx.roundRect)ctx.roundRect((x-w)*d,(y-16)*d,w*d,17*d,4*d);else ctx.rect((x-w)*d,(y-16)*d,w*d,17*d);ctx.fill();
   ctx.fillStyle=COLOR.earn;ctx.fillText(text,(x-6)*d,(y-2.5)*d);}}
  ctx.restore();}
 at(x,y){for(const p of this.positions)if(Math.abs(x-p.x)<=p.size/2+2&&Math.abs(y-p.y)<=p.size/2+2)return p;return null;}
 hitTest(x,y){const i=this.positions.findIndex(p=>Math.abs(x-p.x)<=p.size/2+3&&Math.abs(y-p.y)<=p.size/2+3);return i<0?null:{externalId:'chart-event:'+i,zOrder:'top',distance:0,cursor:'pointer'};}
}

// ---- data (one copy for the chart marks and the 기업 sub tab; the host keeps it 12 hours) ---------------------------------
const data=new Map(),pending=new Map();
export function loadChartEvents(symbol){if(data.has(symbol))return Promise.resolve(data.get(symbol));if(pending.has(symbol))return pending.get(symbol);
 const job=call('chartEvents',{symbol}).then(v=>v||{events:[]},()=>({events:[],failed:true})).then(v=>{data.set(symbol,v);pending.delete(symbol);return v;});
 pending.set(symbol,job);return job;}

// ---- wiring ------------------------------------------------------------------------------------------------------------
export function initChartEvents(){
 if(window.desktopWindow?.panelOnly)return null;
 const layers=new Map();let settings=read(),tip=null;
 // stocks only: brokers name the Korean exchange KRX, KOSPI or KOSDAQ and the US one US, NASDAQ, NYSE ...; coins, rates and the
 // sample data are left out here, anything else the host turns away as unsupported
 const stockCell=c=>{const x=String(c.widget?.exchange?.()||'').toUpperCase();return !!x&&!/MACRO|DEMO|BINANCE|UPBIT|BITHUMB|BYBIT|OKX|COINBASE|CRYPTO|INDEX/.test(x)&&document.querySelector('#mode')?.value!=='sample';};
 function load(symbol){if(data.has(symbol)||pending.has(symbol))return;void loadChartEvents(symbol).then(()=>{for(const l of layers.values())l.primitive.refresh();});}
 function sourceFor(w,cache){return ()=>{
  if(!settings.on||w.isDestroyed)return null;const symbol=w.symbol(),d=data.get(symbol);if(!d)return null;
  const bars=w.series?.getData?.()||[],events=(d.events||[]).filter(e=>settings[e.type]);
  const key=[symbol,bars.length,bars[0]?.time,bars[bars.length-1]?.time,settings.div,settings.split,settings.earn,d.events?.length].join('|');
  if(cache.key!==key){cache.key=key;cache.groups=placeEvents(bars,events,d.timezone);}
  return {groups:cache.groups,next:settings.earn?d.next:null,currency:d.currency};};}
 let pinned=false,hovering=false;
 // a pinned explanation closes on the next mouse-down that is not on a badge (the chart reports clicks on primitives only)
 addEventListener('pointerdown',()=>{if(pinned&&!hovering)hide();},true);
 function hide(){pinned=false;if(tip){tip.remove();tip=null;}}
 let mouse={x:0,y:0};addEventListener('pointermove',e=>{mouse={x:e.clientX,y:e.clientY};},{capture:true,passive:true});
 function show(item,p){const s=item.primitive.source();if(!tip){tip=document.createElement('div');tip.className='chart-event-tip';tip.setAttribute('role','tooltip');document.body.append(tip);}
  tip.textContent='';const head=document.createElement('strong');head.textContent=l10n(KIND_KEY[p.events[0].type]);tip.append(head);
  for(const e of p.events){const line=document.createElement('div');line.textContent=describe(e,s?.currency);tip.append(line);}
  tip.style.left=Math.max(4,Math.min(innerWidth-tip.offsetWidth-4,mouse.x-tip.offsetWidth/2))+'px';tip.style.top=Math.max(4,mouse.y-tip.offsetHeight-14)+'px';}
 function sync(){const live=new Set();
  for(const c of window.grid?.cells?.()||[]){const w=c.widget,chart=w?.chart;if(!chart||w.isDestroyed||chart.isDestroyed)continue;live.add(chart);
   let item=layers.get(chart);
   if(!item){const cache={};const primitive=new ChartEventsPrimitive(sourceFor(w,cache));chart.addPrimitive(primitive,{anchor:'primary-pane'});
    // the chart's own hit test: hover shows the explanation, a click pins it (another click or Esc closes it)
    const pick=id=>typeof id==='string'&&id.startsWith('chart-event:')?primitive.positions[+id.slice(12)]||null:null;
    const offHover=chart.on?.('hover',e=>{const p=pick(e?.id);hovering=!!p;if(p){show(item,p);item.tipFor=chart;}else if(item.tipFor===chart&&!pinned){hide();item.tipFor=null;}});
    const offClick=chart.subscribeClick?.(id=>{const p=pick(id);if(p){pinned=true;show(item,p);item.tipFor=chart;}else if(pinned){pinned=false;hide();}});
    item={chart,primitive,off:()=>{try{offHover?.();}catch{}try{offClick?.();}catch{}},tipFor:null};layers.set(chart,item);}
   if(settings.on&&stockCell(c))load(w.symbol());}
  for(const [chart,l] of layers)if(!live.has(chart)){try{chart.removePrimitive(l.primitive);}catch{}try{typeof l.off==='function'&&l.off();}catch{}layers.delete(chart);}
 }
 addEventListener('penny:chartEvents',e=>{settings={...read(),...(e.detail||{})};hide();sync();for(const l of layers.values())l.primitive.refresh();});
 addEventListener('scroll',hide,true);addEventListener('keydown',e=>{if(e.key==='Escape'&&tip)hide();});
 setInterval(sync,700);sync();
 const api={get visible(){return settings.on;},toggleVisible(){saveChartEvents({on:!settings.on});},settings:()=>({...settings}),
  data:symbol=>data.get(symbol)||null,positions:()=>[...layers.values()].map(l=>({count:l.primitive.positions.length,positions:l.primitive.positions.map(p=>({x:p.x,y:p.y,types:p.events.map(e=>e.type)}))}))};
 window.chartEvents=api;return api;
}
