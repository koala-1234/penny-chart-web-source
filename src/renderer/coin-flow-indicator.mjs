import {language,t as l10n} from './i18n.mjs';
// 3.2.87: 코인 흐름 as chart layers (the 코인 흐름 tab's series, under a coin chart, at the chart's own bar size).
//   • 'coin-flow' is the one entry in the indicator list: its settings tick the series to show. Its own pane shows the first
//     ticked series; every other ticked series gets its own pane below ('coin-flow-layer', added and removed here), so ticking
//     all of them stacks them like several indicators.
//   • Data come from the main process (coin-flow.cjs history): Binance / Coinbase / Hyperliquid directly, Coinalyze with the key.
//     Each bar of the chart sums (flow, liquidations), averages (premium, funding) or takes the last reading (OI) of the points inside it.
//   • Every layer has a small note at its top-left: what it is and where it comes from, and in yellow anything the user must know:
//     no key, no market, waiting for the Coinalyze limit (40 a minute), data older than it should be, or not a coin chart.
import {registerIndicator} from './vendor/openalgo-charts.mjs';
export const COIN_FLOW_ID='coin-flow',COIN_FLOW_LAYER_ID='coin-flow-layer';
const ko=()=>language!=='en';
export const COIN_FLOW_SERIES=['bnFutCvd','bnSpotCvd','cbSpotCvd','hlFutCvd','hlSpotCvd','premium','oi','liq','funding'];
const DEFAULT_ON=new Set(['bnFutCvd','bnSpotCvd','oi']);
const USD=new Set(['bnFutCvd','bnSpotCvd','cbSpotCvd','hlFutCvd','hlSpotCvd','oi','liq']);
const CZ=new Set(['cbSpotCvd','hlFutCvd','liq','oi','funding']);// Coinalyze (oi and funding fall back to Binance without the key)
const NAMES={
 ko:{bnFutCvd:'Binance 선물 CVD',bnSpotCvd:'Binance 현물 CVD',cbSpotCvd:'Coinbase 현물 CVD',hlFutCvd:'Hyperliquid 선물 CVD',hlSpotCvd:'Hyperliquid 현물 CVD (추정)',premium:'Coinbase 프리미엄 (%)',oi:'미결제약정 OI',liq:'청산 (위 숏 · 아래 롱)',funding:'펀딩비 (%)'},
 en:{bnFutCvd:'Binance futures CVD',bnSpotCvd:'Binance spot CVD',cbSpotCvd:'Coinbase spot CVD',hlFutCvd:'Hyperliquid futures CVD',hlSpotCvd:'Hyperliquid spot CVD (estimate)',premium:'Coinbase premium (%)',oi:'Open interest',liq:'Liquidations (shorts up, longs down)',funding:'Funding (%)'}};
const W={
 ko:{title:'코인 흐름',layer:'코인 흐름 · 한 층',series:'항목',auto:'코인 흐름 묶음이 관리',line:'선 색',up:'플러스 색',down:'마이너스 색',group:'층 (위에서부터)',
  notCoin:'코인 차트에서만 표시합니다.',none:'설정에서 층을 하나 이상 고르세요.',loading:'불러오는 중…',needKey:'Coinalyze 키가 필요합니다 (옵션 > 연결 > Coinalyze, 무료).',
  queue:s=>`Coinalyze 요청 한도(분당 40회)로 대기 중입니다. 약 ${s}초 뒤 표시됩니다.`,slow:s=>`응답이 늦습니다 (${s}초째). Coinalyze 한도나 거래소 응답을 기다리는 중입니다.`,
  stale:m=>`자료 지연: 마지막 자료가 ${m} 전입니다.`,coarse:(a,b)=>`이 출처는 ${a} 자료만 있어 ${b} 막대에 나눠 담지 못합니다.`,partial:'앞쪽 막대는 출처에 자료가 없어 비어 있습니다.',min:'분',hour:'시간',day:'일',musd:'백만 USD'},
 en:{title:'Coin flow',layer:'Coin flow · one layer',series:'Series',auto:'Managed by Coin flow',line:'Line color',up:'Positive color',down:'Negative color',group:'Layers (top to bottom)',
  notCoin:'Shown on coin charts only.',none:'Tick at least one layer in the settings.',loading:'Loading…',needKey:'Needs a Coinalyze key (Options > Connections > Coinalyze, free).',
  queue:s=>`Waiting for the Coinalyze limit (40 a minute). About ${s}s.`,slow:s=>`Slow answer (${s}s): waiting for the Coinalyze limit or the exchange.`,
  stale:m=>`Delayed: the newest point is ${m} old.`,coarse:(a,b)=>`This source has ${a} data only, coarser than the ${b} bars.`,partial:'Earlier bars are empty: the source has no data that far back.',min:'m',hour:'h',day:'d',musd:'USD m'}};
const T=()=>W[ko()?'ko':'en'],N=()=>NAMES[ko()?'ko':'en'];

/** BTCUSDT / KRW-BTC / BINANCE:ETHUSDT -> the coin; anything else -> '' */
export function coinOf(symbol){const s=String(symbol?.symbol??symbol??'').toUpperCase().replace(/^.*:/,'');let m=s.match(/^KRW-([A-Z0-9]{2,15})$/);if(m)return m[1];m=s.match(/^([A-Z0-9]{2,15}?)(USDT|USDC|FDUSD)$/);return m?m[1]:'';}
/** '15m' / '4h' / '1D' / 'W' / '60' -> seconds */
export function intervalSec(iv){const s=String(iv??'').trim();if(!s)return 0;if(/^\d+$/.test(s))return +s*60;const m=s.match(/^(\d*)\s*([a-zA-Z]+)$/);if(!m)return 0;const n=+(m[1]||1),u=m[2];
 const unit=/^(s|sec)$/i.test(u)?1:/^(m|min|minute)s?$/.test(u)?60:/^(h|hour)s?$/i.test(u)?3600:/^(d|day)s?$/i.test(u)?86400:/^(w|wk|week)s?$/i.test(u)?604800:/^(M|mo|month)s?$/.test(u)?2592000:0;return n*unit;}
const span=g=>{const t=T();return g%86400===0?g/86400+t.day:g%3600===0?g/3600+t.hour:Math.round(g/60)+t.min;};

// cache: coin|sec|series -> {data, at, from, loading, startedAt}
const store=new Map(),FRESH={cz:180e3,other:60e3};
let queueWait=0,queueAsked=0;
function refreshCharts(){for(const c of window.grid?.cells?.()||[])for(const i of c.widget?.chart?.indicators?.()||[])if(i.indicatorId===COIN_FLOW_ID||i.indicatorId===COIN_FLOW_LAYER_ID){try{i.setSettings({});}catch{}}}
function request(coin,sec,series,from){
 const k=coin+'|'+sec+'|'+series,hit=store.get(k),ttl=CZ.has(series)?FRESH.cz:FRESH.other;
 if(hit&&(hit.loading||(Date.now()-hit.at<ttl&&hit.from<=from+sec)))return hit;
 const entry={data:hit?.data||null,at:hit?.at||0,from,loading:true,startedAt:Date.now()};store.set(k,entry);
 Promise.resolve(window.tossDesk?.coinFlowHistory?.({coin,series,sec,from})).then(r=>{entry.data=r?.ok?r.data:{ok:false,error:r?.error?.message||l10n('cf.loadFail')};})
  .catch(e=>{entry.data={ok:false,error:e.message};}).finally(()=>{entry.loading=false;entry.at=Date.now();refreshCharts();});
 return entry;
}
// one value per chart bar from the source points (bar i covers [time_i, time_i+1))
export function fitToBars(bars,d){
 const n=bars.length,line=new Array(n).fill(null),bar=new Array(n).fill(null),down=new Array(n).fill(null);
 if(!d?.ok||!n)return {line,bar,down};
 const pts=d.points||[],dn=d.down||[];let j=0,k=0,cum=null,carry=null;
 for(let i=0;i<n;i++){
  const a=bars[i].time,b=i+1<n?bars[i+1].time:Infinity;let sum=0,cnt=0,last=null,ds=0,dc=0;
  while(j<pts.length&&pts[j].t<a)j++;
  while(j<pts.length&&pts[j].t<b){const v=pts[j].v;if(Number.isFinite(v)){sum+=v;cnt++;last=v;}j++;}
  while(k<dn.length&&dn[k].t<a)k++;
  while(k<dn.length&&dn[k].t<b){if(Number.isFinite(dn[k].v)){ds+=dn[k].v;dc++;}k++;}
  if(d.kind==='flow'){if(cnt){cum=(cum??0)+sum;}line[i]=cum;}
  else if(d.kind==='level')line[i]=last;
  else if(d.kind==='liq'){bar[i]=cnt?sum:null;down[i]=dc?-ds:null;}
  else{const v=cnt?sum/cnt:(d.fill?carry:null);bar[i]=v;if(cnt)carry=v;}
 }
 return {line,bar,down};
}
const firstTicked=s=>COIN_FLOW_SERIES.find(k=>s?.[k]);
function calcFor(series,bars,context){
 const n=bars?.length||0,empty={line:new Array(n).fill(null),bar:new Array(n).fill(null),down:new Array(n).fill(null)};
 if(!n||!series)return empty;
 const coin=coinOf(context?.symbol),sec=intervalSec(context?.interval)||(n>1?bars[n-1].time-bars[n-2].time:3600);
 if(!coin)return empty;
 const e=request(coin,sec,series,bars[0].time);
 if(!e.data)return empty;const out=fitToBars(bars,e.data);
 // dollar series in millions, so the scale reads -56.2 rather than -56193450
 if(USD.has(series))for(const k of ['line','bar','down'])out[k]=out[k].map(v=>v==null?null:+(v/1e6).toFixed(3));
 return out;
}
const PLOTS=[
 {key:'line',type:'line',title:'',colorKey:'lineColor',style:{lineWidth:1.6}},
 {key:'bar',type:'histogram',title:'',style:{base:0,lineWidth:3},colorBy:({value,settings})=>value==null?undefined:value>=0?(settings?.upColor||'#26a69a'):(settings?.downColor||'#ef5350')},
 {key:'down',type:'histogram',title:'',style:{base:0,lineWidth:3},colorBy:({value,settings})=>value==null?undefined:(settings?.downColor||'#ef5350')}];
const COLORS=t=>[{key:'lineColor',type:'color',label:t.line,default:'#4fc3f7'},{key:'upColor',type:'color',label:t.up,default:'#26a69a'},{key:'downColor',type:'color',label:t.down,default:'#ef5350'}];
registerIndicator({
 id:COIN_FLOW_ID,name:T().title,category:'Volume',placement:'pane',
 inputs:[...COIN_FLOW_SERIES.map(k=>({key:k,type:'boolean',label:N()[k],default:DEFAULT_ON.has(k),group:T().group})),...COLORS(T())],
 plots:PLOTS,calc:(bars,settings,state,context)=>calcFor(firstTicked(settings),bars,context),__pennyCache:true});
registerIndicator({
 id:COIN_FLOW_LAYER_ID,name:T().layer,category:'Volume',placement:'pane',
 inputs:[{key:'series',type:'select',label:T().series,default:'bnFutCvd',options:COIN_FLOW_SERIES.map(k=>({label:N()[k],value:k}))},{key:'auto',type:'boolean',label:T().auto,default:false},...COLORS(T())],
 plots:PLOTS,calc:(bars,settings,state,context)=>calcFor(settings?.series,bars,context),__pennyCache:true});

// --- layers: the ticked series after the first each get a 'coin-flow-layer' pane (auto:true); those are removed with the main one
function syncLayers(){
 for(const c of window.grid?.cells?.()||[]){const ch=c.widget?.chart;if(!ch?.indicators)continue;let changed=false;
  try{
   const list=ch.indicators(),main=list.find(i=>i.indicatorId===COIN_FLOW_ID),auto=list.filter(i=>i.indicatorId===COIN_FLOW_LAYER_ID&&i.settings?.().auto);
   const s=main?.settings?.()||{},want=main?COIN_FLOW_SERIES.filter(k=>s[k]).slice(1):[],seen=new Set();
   for(const i of auto){const k=i.settings().series;if(!want.includes(k)||seen.has(k)){ch.removeIndicator(i.id);changed=true;}else{seen.add(k);
    const look={};for(const x of ['lineColor','upColor','downColor'])if(s[x]&&i.settings()[x]!==s[x])look[x]=s[x];if(Object.keys(look).length){i.setSettings(look);changed=true;}}}
   for(const k of want)if(!seen.has(k)){ch.addIndicator(COIN_FLOW_LAYER_ID,{series:k,auto:true,lineColor:s.lineColor,upColor:s.upColor,downColor:s.downColor});changed=true;}
  }catch{}
  if(changed)try{window.desktopUI?.save?.();}catch{}}
}
// --- the note at each layer's top-left
const notes=new WeakMap();
function statusOf(series,coin,sec,bars){
 const t=T(),out={warn:[]};if(!series){out.warn.push(t.none);return out;}
 if(!coin){out.warn.push(t.notCoin);return out;}
 const e=store.get(coin+'|'+sec+'|'+series);if(!e){out.warn.push(t.loading);return out;}
 const d=e.data;
 if(e.loading&&!d){const waited=Math.round((Date.now()-e.startedAt)/1000);
  if(CZ.has(series)&&queueWait>1000)out.warn.push(t.queue(Math.ceil(queueWait/1000)));else if(waited>=5)out.warn.push(t.slow(waited));else out.info=t.loading;return out;}
 if(!d)return out;
 if(d.needKey){out.warn.push(t.needKey);return out;}
 if(!d.ok){out.warn.push(d.error||'');return out;}
 out.source=d.source;
 const last=d.points?.at(-1)?.t??d.down?.at(-1)?.t,now=Date.now()/1000,g=d.gran||sec;
 if(last&&now-last>Math.max(3*g,sec+g)+300){const m=now-last;out.warn.push(t.stale(m>=86400?Math.round(m/86400)+t.day:m>=3600?Math.round(m/3600)+t.hour:Math.round(m/60)+t.min));}
 if(g>sec&&d.kind!=='bar')out.warn.push(t.coarse(span(g),span(sec)));
 if(e.loading&&CZ.has(series)&&queueWait>1000)out.warn.push(t.queue(Math.ceil(queueWait/1000)));
 return out;
}
function paintNotes(){
 let czLoading=false;
 for(const c of window.grid?.cells?.()||[]){const w=c.widget,ch=w?.chart;if(!ch?.indicators||!w.root)continue;
  let box=notes.get(w);if(!box){box=new Map();notes.set(w,box);}
  const stage=w.root.querySelector('.oac-stage'),live=new Set();
  let sym='',iv='';try{sym=w.symbol?.();iv=w.interval?.();}catch{}
  const coin=coinOf(sym);let bars=null;
  for(const i of ch.indicators()){
   if(i.indicatorId!==COIN_FLOW_ID&&i.indicatorId!==COIN_FLOW_LAYER_ID)continue;
   const s=i.settings?.()||{},series=i.indicatorId===COIN_FLOW_ID?firstTicked(s):s.series,sec=intervalSec(iv)||3600;
   if(series&&CZ.has(series)&&store.get(coin+'|'+sec+'|'+series)?.loading)czLoading=true;
   const pane=ch.panes?.()[i.paneIndex]?.element;if(!pane||!stage||i.visible?.()===false)continue;live.add(i.id);
   const st=statusOf(series,coin,sec,bars);let el=box.get(i.id);
   if(!el||!el.isConnected){el=document.createElement('div');el.className='penny-coinflow-note';stage.append(el);box.set(i.id,el);}
   const pr=pane.getBoundingClientRect(),sr=stage.getBoundingClientRect();
   Object.assign(el.style,{position:'absolute',left:(pr.left-sr.left+8)+'px',top:(pr.top-sr.top+22)+'px',maxWidth:Math.max(180,pr.width*.6)+'px',pointerEvents:'none',zIndex:'5',font:'11px/1.35 sans-serif',padding:'2px 6px',borderRadius:'4px',background:'rgba(23,23,23,.72)',whiteSpace:'pre-wrap'});
   const sig=JSON.stringify([series,st]);if(el.dataset.sig===sig)continue;el.dataset.sig=sig;el.textContent='';
   const head=document.createElement('div');head.style.color='#d4d4d8';head.textContent=(series?N()[series]:T().title)+(USD.has(series)?' ('+T().musd+')':'')+(st.source?' · '+st.source:'');el.append(head);
   if(st.info){const d=document.createElement('div');d.style.color='#a1a1aa';d.textContent=st.info;el.append(d);}
   for(const x of st.warn){const d=document.createElement('div');d.style.color='#ffd23f';d.textContent='⚠ '+x;el.append(d);}
  }
  for(const [id,el] of box)if(!live.has(id)){el.remove();box.delete(id);}
 }
 // how long the Coinalyze limit still holds requests (asked only while a Coinalyze layer is loading)
 if(czLoading&&Date.now()-queueAsked>1500){queueAsked=Date.now();Promise.resolve(window.tossDesk?.coinFlowQueue?.()).then(r=>{queueWait=r?.ok?r.data.waitMs:0;}).catch(()=>{});}
 else if(!czLoading)queueWait=0;
}
if(typeof window!=='undefined'&&!window.__pennyCoinFlowLayers){window.__pennyCoinFlowLayers=true;setInterval(()=>{syncLayers();paintNotes();},700);}
