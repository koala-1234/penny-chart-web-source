import {language} from './i18n.mjs';
// 3.4.3: 'CFTC 포지션' pane: weekly COT net positions of the futures behind the chart's symbol (cot-map.mjs), from cftc-cot.cjs.
//   • Groups: TFF asset managers / leveraged funds / dealers; disaggregated managed money / producers / swap dealers.
//     The first ticked group is drawn as shaded bars under its line (the main group), the others as lines.
//   • Mode: net contracts (thousands), net as % of open interest, 3-year percentile (0–100, guides at 20 / 80),
//     or the main group's weekly change (green up, red down).
//   • Each bar uses the newest report already public by the bar's end (Tuesday's positions, published Friday).
//   • A card at the pane's top-left: contract, report dates, and per group the net, the weekly change and a 3-year
//     percentile gauge (extremes marked); or 'No COT' for symbols with no futures contract.
import {registerIndicator,getIndicator} from './vendor/openalgo-charts.mjs';
import {cotContract,buildSeries,fitToBars,GROUPS} from './cot-map.mjs';
import {intervalSec} from './coin-flow-indicator.mjs';
export const COT_ID='cftc-cot';
const ko=()=>language!=='en';
const GN={
 ko:{assetMgr:'자산운용사',levFunds:'레버리지 펀드',dealer:'딜러',managedMoney:'투기 자금',producer:'생산자·실수요',swap:'스왑 딜러',noncomm:'비상업',comm:'상업',nonrept:'소규모'},
 en:{assetMgr:'Asset managers',levFunds:'Leveraged funds',dealer:'Dealers',managedMoney:'Managed money',producer:'Producers / users',swap:'Swap dealers',noncomm:'Non-commercial',comm:'Commercial',nonrept:'Non-reportable'}};
const W={
 ko:{title:'CFTC 포지션 (COT)',mode:'표시',net:'순포지션 (천 계약)',pct:'미결제약정 대비 순포지션 (%)',rank:'3년 백분위 (0–100)',chgMode:'첫 그룹 주간 변화 (천 계약)',slot:i=>['첫째 (막대)','둘째','셋째'][i]+' 그룹',color:i=>['첫째','둘째','셋째'][i]+' 그룹 색',up:'증가 색',down:'감소 색',grp:'그룹 (금융: 자산운용사 · 레버리지 펀드 · 딜러 / 원자재: 투기 자금 · 생산자 · 스왑 딜러)',
  none:'COT 없음',noneWhy:'이 종목에 연결된 CFTC 선물 계약이 없습니다. 개별 주식은 선물 포지션 보고 대상이 아닙니다.',loading:'CFTC 자료를 불러오는 중…',fail:'CFTC 자료를 받지 못했습니다',stale:'인터넷 연결 실패로 저장된 자료를 보여줍니다',
  asOf:(d,r)=>`${d.slice(5).replace('-','/')}(화) 기준 · ${r.slice(5).replace('-','/')} 공개`,hNet:'순포지션',hChg:'주간',hPctl:'3년 위치',high:'3년 최고권',low:'3년 최저권',
  about:'미국 CFTC가 매주 공개하는 선물 포지션(COT)입니다. 차트 종목에 맞는 선물(S&P 500, 나스닥 100, 금, 원유, 통화, 비트코인 등)의 참가자 그룹별 순포지션(롱 − 숏)을 보여 줍니다. 화요일 기준 자료가 금요일에 공개되므로 최대 열흘가량 늦습니다. 3년 위치는 최근 3년 중 지금 순포지션의 백분위입니다(0 최저 · 100 최고). 개별 주식에는 자료가 없습니다.',
  inverse:c=>`${c} 선물 기준: 롱이 늘면 이 차트(달러 기준)는 내려가는 쪽입니다.`,
  report:{tff:'금융 선물',disagg:'원자재',legacy:'Legacy'},k:'천',hi:'80',lo:'20'},
 en:{title:'CFTC positioning (COT)',mode:'Show',net:'Net position (k contracts)',pct:'Net as % of open interest',rank:'3-year percentile (0–100)',chgMode:'First group weekly change (k contracts)',slot:i=>['First (bars)','Second','Third'][i]+' group',color:i=>['First','Second','Third'][i]+' group color',up:'Rise color',down:'Fall color',grp:'Groups (financial: asset managers · leveraged funds · dealers / commodities: managed money · producers · swap dealers)',
  none:'No COT',noneWhy:'This symbol has no CFTC futures contract. Single stocks are not in the futures position reports.',loading:'Loading CFTC data…',fail:'Could not load CFTC data',stale:'Offline: showing saved data',
  asOf:(d,r)=>`as of ${d.slice(5).replace('-','/')} (Tue) · out ${r.slice(5).replace('-','/')}`,hNet:'Net',hChg:'Week',hPctl:'3-year range',high:'3-year high zone',low:'3-year low zone',
  about:'Weekly CFTC Commitments of Traders for the futures behind the chart (S&P 500, Nasdaq-100, gold, crude, currencies, bitcoin …): net position (longs − shorts) of each trader group. Positions are as of Tuesday and published Friday, so up to about ten days old. 3-year range is the percentile of the current net within the last three years (0 lowest · 100 highest). Single stocks have no data.',
  inverse:c=>`${c} futures: more longs means this USD-based chart tends to fall.`,
  report:{tff:'Financial futures',disagg:'Commodities',legacy:'Legacy'},k:'k',hi:'80',lo:'20'}};
const T=()=>W[ko()?'ko':'en'],G=()=>GN[ko()?'ko':'en'];
const COLORS=['#4fc3f7','#ffb74d','#ba68c8'],UP='#26a69a',DOWN='#ef5350';
const rgba=(hex,a)=>{const m=String(hex||'').match(/^#?([0-9a-f]{6})/i);if(!m)return hex;const n=parseInt(m[1],16);return `rgba(${n>>16},${n>>8&255},${n&255},${a})`;};

// cache: report|code -> {data, series, at, loading}
const store=new Map(),TTL=30*60e3;
function refreshCharts(){for(const c of window.grid?.cells?.()||[])for(const i of c.widget?.chart?.indicators?.()||[])if(i.indicatorId===COT_ID){try{i.setSettings({});}catch{}}}
function request(c){
 const k=c.report+'|'+c.code,hit=store.get(k);
 if(hit&&(hit.loading||Date.now()-hit.at<TTL))return hit;
 const entry={data:hit?.data||null,series:hit?.series||null,at:hit?.at||0,loading:true};store.set(k,entry);
 Promise.resolve(window.tossDesk?.cotHistory?.({report:c.report,code:c.code}))
  .then(r=>{if(r?.ok){entry.data=r.data;entry.series=buildSeries(r.data);}else if(!entry.data)entry.data={error:r?.error?.message||T().fail};})
  .catch(e=>{if(!entry.data)entry.data={error:e.message};})
  .finally(()=>{entry.loading=false;entry.at=Date.now();refreshCharts();});
 return entry;
}
const slotsOf=s=>[s?.g1!==false,s?.g2!==false,s?.g3!==false];
const firstOf=s=>Math.max(0,slotsOf(s).findIndex(Boolean));
const modeOf=s=>['net','pct','rank','chg'].includes(s?.mode)?s.mode:'net';
function calc(bars,settings,state,context){
 const n=bars?.length||0,none=()=>new Array(n).fill(null),empty={l1:none(),l2:none(),l3:none(),main:none(),chg:none()};
 const c=cotContract(context?.symbol);if(!n||!c)return empty;
 const e=request(c);if(!e.series)return empty;
 const mode=modeOf(settings),slots=slotsOf(settings),sec=intervalSec(context?.interval);
 if(mode==='chg'){const one=slots.map((_,i)=>i===firstOf(settings)&&slots[i]);return {...empty,chg:fitToBars(bars,e.series,{mode:'net',slots:one,sec}).change};}
 const out=fitToBars(bars,e.series,{mode,slots,sec});
 return {l1:out.lines[0],l2:out.lines[1],l3:out.lines[2],main:mode==='rank'||!slots.some(Boolean)?empty.main:out.lines[firstOf(settings)],chg:empty.chg};
}
registerIndicator({
 id:COT_ID,name:T().title,category:ko()?'시장 심리':'Sentiment',placement:'pane',
 inputs:[
  {key:'mode',type:'select',label:T().mode,default:'net',options:[{label:T().net,value:'net'},{label:T().pct,value:'pct'},{label:T().rank,value:'rank'},{label:T().chgMode,value:'chg'}]},
  ...[0,1,2].map(i=>({key:'g'+(i+1),type:'boolean',label:T().slot(i),default:true,group:T().grp})),
  ...[0,1,2].map(i=>({key:'c'+(i+1),type:'color',label:T().color(i),default:COLORS[i]})),
  {key:'upColor',type:'color',label:T().up,default:UP},{key:'downColor',type:'color',label:T().down,default:DOWN}],
 plots:[
  {key:'main',type:'histogram',title:'',style:{base:0,lineWidth:4},colorBy:({value,settings})=>value==null?undefined:rgba(settings?.['c'+(firstOf(settings)+1)]||COLORS[firstOf(settings)],.28)},
  {key:'chg',type:'histogram',title:'',style:{base:0,lineWidth:4},colorBy:({value,settings})=>value==null?undefined:value>=0?(settings?.upColor||UP):(settings?.downColor||DOWN)},
  ...[0,1,2].map(i=>({key:'l'+(i+1),type:'line',title:'',colorKey:'c'+(i+1),style:{lineWidth:i===0?2:1.6}}))],
 levels:({settings})=>modeOf(settings)==='rank'
  ?[{price:80,color:'rgba(239,83,80,.55)',title:T().hi,dashed:true},{price:50,color:'rgba(136,146,166,.35)',dashed:true},{price:20,color:'rgba(38,166,154,.6)',title:T().lo,dashed:true}]
  :[{price:0,color:'rgba(136,146,166,.55)',dashed:true}],
 calc,__pennyCache:true});
try{const d=getIndicator(COT_ID);if(d)d.description=T().about;}catch{}

// --- the card at the pane's top-left
const light=()=>document.documentElement.dataset.style==='light';
const fmtNet=(v,mode)=>v==null?'–':(v<0?'−':'')+(mode==='pct'?Math.abs(v).toFixed(1)+'%':(Math.abs(v)/1000).toLocaleString(undefined,{maximumFractionDigits:1})+T().k);
const fmtChg=(v,mode)=>v==null||v===0?(v===0?'0':'–'):(v>0?'+':'−')+fmtNet(Math.abs(v),mode);
/** what the card says, as data (kept apart from the DOM for the QA script) */
export function cardOf(sym,s){
 const t=T(),c=cotContract(sym);if(!c)return {none:true};
 const name=ko()?c.ko:c.en,e=store.get(c.report+'|'+c.code)||request(c),out={head:name,tag:t.report[c.report],rows:[],warn:[],info:''};
 if(c.inverse)out.warn.push(t.inverse(name));
 if(!e||(!e.series&&e.loading)){out.info=t.loading;return out;}
 if(e.data?.error&&!e.series){out.warn.push(t.fail+': '+e.data.error);return out;}
 if(e.data?.stale)out.warn.push(t.stale);
 const last=e.series?.at(-1);if(!last)return out;
 out.info=t.asOf(last.d,new Date(last.t*1000).toISOString().slice(0,10));
 const mode=modeOf(s)==='pct'?'pct':'net',key=mode==='pct'?'pct':'net',prev=e.series.at(-2),slots=slotsOf(s);
 GROUPS[c.report].forEach((g,i)=>{if(!slots[i])return;const v=last[key][i],p=prev?.[key][i],r=last.rank[i];
  out.rows.push({name:G()[g],color:s?.['c'+(i+1)]||COLORS[i],net:fmtNet(v,mode),chg:v!=null&&p!=null?v-p:null,chgText:v!=null&&p!=null?fmtChg(v-p,mode):'–',rank:r==null?null:Math.round(r)});});
 return out;
}
function el(tag,css,text){const d=document.createElement(tag);if(css)d.style.cssText=css;if(text!=null)d.textContent=text;return d;}
function render(box,card,lt){
 const t=T(),fg=lt?'#27272a':'#e4e4e7',dim=lt?'#71717a':'#a1a1aa',warn=lt?'#b45309':'#ffd23f',track=lt?'rgba(0,0,0,.09)':'rgba(255,255,255,.12)';
 box.textContent='';
 if(card.none){box.append(el('div',`color:${fg};font-weight:600`,t.title),el('div',`color:${warn};margin-top:2px`,'⚠ '+t.none),el('div',`color:${dim}`,t.noneWhy));return;}
 const head=el('div','display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:2px');head.append(el('span',`color:${fg};font-weight:600`,card.head),el('span',`color:${dim};border:1px solid ${track};border-radius:3px;padding:0 4px;font-size:10px`,card.tag));
 if(card.info)head.append(el('span',`color:${dim};font-size:10px`,card.info));box.append(head);
 if(card.rows.length){
  const grid=el('div','display:grid;grid-template-columns:auto auto auto auto;column-gap:10px;row-gap:2px;align-items:center');
  for(const h of ['',t.hNet,t.hChg,t.hPctl])grid.append(el('div',`color:${dim};font-size:10px;text-align:${h===t.hPctl?'left':'right'}`,h));
  for(const r of card.rows){
   const nm=el('div',`color:${fg};white-space:nowrap`);nm.append(el('span',`display:inline-block;width:8px;height:8px;border-radius:2px;background:${r.color};margin-right:5px`),document.createTextNode(r.name));
   const gauge=el('div','display:flex;align-items:center;gap:5px;white-space:nowrap');
   const bar=el('div',`position:relative;width:64px;height:6px;border-radius:3px;background:${track}`);
   if(r.rank!=null){bar.append(el('div',`position:absolute;left:0;top:0;bottom:0;width:${r.rank}%;border-radius:3px;background:${rgba(r.color,.75)}`),el('div',`position:absolute;top:-2px;bottom:-2px;left:calc(${r.rank}% - 1px);width:2px;background:${fg}`));}
   gauge.append(bar,el('span',`color:${fg};min-width:18px`,r.rank==null?'–':String(r.rank)));
   if(r.rank!=null&&(r.rank>=90||r.rank<=10))gauge.append(el('span',`color:${lt?'#fff':'#18181b'};background:${r.rank>=90?'#f59e0b':'#60a5fa'};border-radius:3px;padding:0 4px;font-size:10px`,r.rank>=90?t.high:t.low));
   grid.append(nm,el('div',`color:${fg};text-align:right;font-variant-numeric:tabular-nums`,r.net),el('div',`color:${r.chg==null||r.chg===0?dim:r.chg>0?UP:DOWN};text-align:right;font-variant-numeric:tabular-nums`,r.chgText),gauge);
  }
  box.append(grid);
 }
 for(const x of card.warn)box.append(el('div',`color:${warn}`,'⚠ '+x));
}
const notes=new WeakMap();
function paintNotes(){
 for(const cell of window.grid?.cells?.()||[]){const w=cell.widget,ch=w?.chart;if(!ch?.indicators||!w.root)continue;
  let box=notes.get(w);if(!box){box=new Map();notes.set(w,box);}
  const stage=w.root.querySelector('.oac-stage'),live=new Set();let sym='';try{sym=w.symbol?.();}catch{}
  for(const i of ch.indicators()){
   if(i.indicatorId!==COT_ID)continue;
   const pane=ch.panes?.()[i.paneIndex]?.element;if(!pane||!stage||i.visible?.()===false)continue;live.add(i.id);
   const card=cardOf(sym,i.settings?.()||{}),lt=light();let div=box.get(i.id);
   if(!div||!div.isConnected){div=document.createElement('div');div.className='penny-cot-note';stage.append(div);box.set(i.id,div);}
   const pr=pane.getBoundingClientRect(),sr=stage.getBoundingClientRect();
   Object.assign(div.style,{position:'absolute',left:(pr.left-sr.left+8)+'px',top:(pr.top-sr.top+24)+'px',maxWidth:Math.max(240,pr.width-90)+'px',maxHeight:Math.max(40,pr.height-30)+'px',overflow:'hidden',pointerEvents:'none',zIndex:'5',font:'11px/1.4 sans-serif',padding:'4px 8px',borderRadius:'6px',background:lt?'rgba(255,255,255,.86)':'rgba(20,20,22,.78)',border:lt?'1px solid rgba(0,0,0,.08)':'1px solid rgba(255,255,255,.08)',boxShadow:lt?'0 1px 4px rgba(0,0,0,.08)':'none'});
   const sig=JSON.stringify([card,lt,language]);if(div.dataset.sig===sig)continue;div.dataset.sig=sig;render(div,card,lt);
  }
  for(const [id,d] of box)if(!live.has(id)){d.remove();box.delete(id);}
 }
}
if(typeof window!=='undefined'&&!window.__pennyCotNotes){window.__pennyCotNotes=true;setInterval(paintNotes,700);}
