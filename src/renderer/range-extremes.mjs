import {t as l10n} from './i18n.mjs';
import {isIntraday} from './session-shade.mjs';
import {viewportDisplayBar} from './wick-display.mjs';
import {isKorea} from './market-session.mjs';
// 3.3.31 화면 고점·저점: the highest high and the lowest low among the bars on screen get an arrow and a label
// "2.89 (-2.42%, 12.01 02:30)": the price, how far the live price has moved from it, and when (the chart's own time zone;
// daily and longer bars show the date only). Zooming or scrolling finds them again. 옵션 › 화면 › 화면 고점·저점 turns it off.
const KEY='desktop.chart.rangeExtremes.v1';
const enabled=()=>{try{return localStorage.getItem(KEY)!=='0';}catch{return true;}};
const HIGH='#ef5350',LOW='#4c8dff';
// first index whose time is >= t (bars sorted by time)
function lowerBound(bars,t){let a=0,b=bars.length;while(a<b){const m=(a+b)>>1;if(bars[m].time<t)a=m+1;else b=m;}return a;}
// 3.3.40: the highest peak and lowest trough among bars with time in [t0, t1]. A peak is higher than the bar before it and not
// lower than the bar after it, judged on the real neighbours even when they are off screen: the first bar on screen in a
// downtrend coming in from the left is the edge of the window, not a high. The newest bar (still forming) only needs the bar
// before it; the oldest stored bar has nothing to compare with and never counts. -1 when there is none (that label is hidden).
// The earliest wins a tie.
export function extremes(bars,t0,t1){
 let hi=-1,lo=-1;const last=bars.length-1,ok=v=>Number.isFinite(v);
 for(let i=Math.max(1,lowerBound(bars,t0));i<=last&&bars[i].time<=t1;i++){const b=bars[i],p=bars[i-1],n=i<last?bars[i+1]:null;
  if(ok(b.high)&&ok(p.high)&&b.high>p.high&&(!n||!ok(n.high)||b.high>=n.high)&&(hi<0||b.high>bars[hi].high))hi=i;
  if(ok(b.low)&&ok(p.low)&&b.low<p.low&&(!n||!ok(n.low)||b.low<=n.low)&&(lo<0||b.low<bars[lo].low))lo=i;}
 return hi<0&&lo<0?null:{hi,lo};
}
// the price as the header shows it, not rounded to the axis ticks: Korean stocks in whole won with commas, others with 2
// decimals (4 under 1, 6 under 0.01)
export function priceText(price,korea=false){
 if(!Number.isFinite(price))return '';if(korea)return Math.round(price).toLocaleString('en-US');
 const a=Math.abs(price);return price.toFixed(a<0.01?6:a<1?4:2);
}
export function pctText(live,price){if(!(live>0)||!(price>0))return '';const p=(live/price-1)*100;return (p>0?'+':p<0?'-':'')+Math.abs(p).toFixed(2)+'%';}
const fmtCache=new Map();
export function timeText(sec,zone,intraday){
 const key=(zone||'')+'|'+intraday;let f=fmtCache.get(key);
 if(!f){f=new Intl.DateTimeFormat('en-CA',{...(zone?{timeZone:zone}:{}),year:'2-digit',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});fmtCache.set(key,f);}
 const p=Object.fromEntries(f.formatToParts(new Date(sec*1000)).map(x=>[x.type,x.value]));
 return intraday?`${p.month}.${p.day} ${p.hour}:${p.minute}`:`${p.year}.${p.month}.${p.day}`;
}
export class RangeExtremes{
 constructor(){this.s=null;this.host=null;this.shown=null;}
 attached(h){this.host=h;}detached(){this.host=null;}zOrder(){return 'top';}autoscaleInfo(){return null;}
 set(s){
  const sig=s?[s.bars.length,s.bars[0]?.time,s.bars.at(-1)?.time,s.bars.at(-1)?.high,s.bars.at(-1)?.low,s.bars.at(-1)?.close,s.zone,s.intraday,s.legend?.w,s.legend?.h,s.bg,JSON.stringify(s.avoid||[]),s.style?.bodyViewSpan,s.wick,s.korea].join('|'):'';
  if(sig===this.sig)return;this.sig=sig;this.s=s;this.host?.requestUpdate?.();
 }
 // a failure here must never take the price pane down with it
 draw(ctx,t){try{this.paint(ctx,t);}catch(e){this.shown=null;if(!this.warned){this.warned=true;console.warn('range extremes',e?.message);}}}
 paint(ctx,t){
  this.shown=null;const s=this.s,ts=t.timeScale,dl=t.dataLayer;if(!s||!ts||!dl||!s.bars.length)return;const n=dl.length;if(!(n>0))return;
  const r=ts.visibleRange(),i0=Math.max(0,Math.ceil(r.from)),i1=Math.min(n-1,Math.floor(r.to));if(i1<i0)return;
  const t0=dl.indexToTime(i0),t1=dl.indexToTime(i1);if(!Number.isFinite(t0)||!Number.isFinite(t1))return;
  const ex=extremes(s.bars,t0,t1);if(!ex)return;
  const live=s.bars.at(-1).close,d=t.dpr||1,W=t.plotWidth,H=t.plotHeight;
  ctx.save();ctx.font=`500 ${11*d}px system-ui, sans-serif`;ctx.textAlign='left';
  // labels keep clear of the indicator legend (top-left) and of the options level labels (옵션 매물대 레벨, beside the latest bar)
  const L=s.legend,A=s.avoid||[],over=(r)=>(L&&r.x<L.w&&r.x+r.w>0&&r.y<L.h&&r.y+r.h>0)||A.some(b=>r.x<b.x+b.w&&r.x+r.w>b.x&&r.y<b.y+b.h&&r.y+r.h>b.y);
  const mark=(bar,price,up,color)=>{
   const x=ts.indexToX(dl.timeToIndexFloat(bar.time)),y=t.priceScale.priceToY(price);
   if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>W||y<0||y>H)return null;
   // 3.3.36 (Toss style): the high's label sits above the wick tip with ↓ under it, the low's below with ↑ over it, centred on
   // the bar, plain coloured text (no box, line or dot). The arrow points at the tip as drawn (a spike wick may be drawn shorter,
   // 옵션 › 꼬리 표시); the label keeps the real price. Korean prices end in 원.
   let tip=y;try{const v=viewportDisplayBar(bar,s.style||{}),ty=t.priceScale.priceToY(up?v.high:v.low);if(Number.isFinite(ty))tip=ty;}catch{/* drawn as is */}
   const text=`${priceText(price,s.korea)}${s.korea?'원':''} (${pctText(live,price)}, ${timeText(bar.time,s.zone,s.intraday)})`;
   const w=ctx.measureText(text).width/d,LH=15,AH=12,GAP=2,box=(lx,cy)=>({x:lx-2,y:cy-LH/2,w:w+4,h:LH});
   const clampX=lx=>Math.max(4,Math.min(W-w-4,lx));
   // no room above the high (below the low) inside the pane: the label goes beside the tip at its height instead, with no arrow
   const side=up?tip-GAP-AH-LH<2:tip+GAP+AH+LH>H-2;
   let cy=0;const ay=up?tip-GAP-AH/2:tip+GAP+AH/2;cy=side?Math.max(LH/2,Math.min(H-LH/2,tip)):up?tip-GAP-AH-LH/2:tip+GAP+AH+LH/2;
   let lx=side?(x+10+w<=W-4?x+10:x-10-w):clampX(x-w/2);
   // the indicator legend or an options level label in the way: move the label sideways past it, right first
   for(let k=0;k<3;k++){const r=box(lx,cy),hit=[L&&{x:0,y:0,w:L.w,h:L.h},...A].find(b=>b&&r.x<b.x+b.w&&r.x+r.w>b.x&&r.y<b.y+b.h&&r.y+r.h>b.y);if(!hit)break;
    const right=hit.x+hit.w+4,left=hit.x-w-6;lx=right+w<=W-4?right:left>=4?left:lx;if(lx!==right&&lx!==left)break;}
   // 4.1.0: a narrow chart has no room beside the legend: the label then goes under it, next to the bar
   let under=false;if(L&&over(box(lx,cy))&&L.h+LH+4<H-2){const y2=L.h+2+LH/2,near=x+12+w<=W-4?x+12:clampX(x-12-w),b=box(near,y2);if(!over(b)){cy=y2;lx=near;under=true;}}
   const r=box(lx,cy);
   // moved off the bar: a thin line from the arrow to the label's nearest edge says which bar it belongs to
   if(under){ctx.strokeStyle=color;ctx.globalAlpha=0.6;ctx.lineWidth=d;ctx.beginPath();ctx.moveTo(x*d,tip*d);ctx.lineTo((r.x>x?r.x:r.x+r.w)*d,cy*d);ctx.stroke();ctx.globalAlpha=1;}
   else if(!side&&(r.x>x||r.x+r.w<x)){const ex=r.x>x?r.x:r.x+r.w,ey=up?ay-AH/2:ay+AH/2;ctx.strokeStyle=color;ctx.globalAlpha=0.6;ctx.lineWidth=d;ctx.beginPath();ctx.moveTo(x*d,ey*d);ctx.lineTo(ex*d,cy*d);ctx.stroke();ctx.globalAlpha=1;}
   ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=3*d;ctx.strokeStyle=s.bg;ctx.fillStyle=color;
   if(!side){ctx.textAlign='center';ctx.font=`600 ${12*d}px system-ui, sans-serif`;ctx.strokeText(up?'↓':'↑',x*d,ay*d);ctx.fillText(up?'↓':'↑',x*d,ay*d);ctx.font=`500 ${11*d}px system-ui, sans-serif`;ctx.textAlign='left';}
   ctx.strokeText(text,lx*d,cy*d);ctx.fillText(text,lx*d,cy*d);
   return {price,text,x,y,tip,side,arrow:side?null:{x,y:ay,end:up?ay+AH/2:ay-AH/2},label:r};
  };
  const hiBar=ex.hi>=0?s.bars[ex.hi]:null,loBar=ex.lo>=0?s.bars[ex.lo]:null;
  this.shown={high:hiBar?mark(hiBar,hiBar.high,true,HIGH):null,low:loBar?mark(loBar,loBar.low,false,LOW):null,legend:L,W,H};
  ctx.restore();
 }
}
const prims=new WeakMap();
// where the engine painted the legend in the price pane's top-left (css px): the union of the indicator rows it last drew there
// and the "보조지표 N" toggle; without that geometry, a rough guess (about 24 px per row)
function legendBox(chart){
 try{let w=0,h=0;const add=b=>{const bw=b?.w??b?.width,bh=b?.h??b?.height;if(bw>0&&bh>0){w=Math.max(w,b.x+bw);h=Math.max(h,b.y+bh);}};
  for(const e of chart._legends||[])if(e.paneIndex===0&&!e.legend?._suppressed)add(e.legend?._box);
  add(chart._legendStack?._indicatorLegendToggle?._bounds);
  if(w>0)return {w:w+4,h:h+4};
  const rows=chart._indicatorLegendCollapsed?1:2+(chart.indicators?.()||[]).filter(st=>!st.paneIndex).length;return {w:240,h:6+rows*24};
 }catch{return {w:240,h:54};}
}
// a faint panel behind the label in the chart's background colour, so candles under it do not cut through the text
function backdrop(chart){
 let bg;try{const th=chart.theme?.();bg=th?.background??th?.backgroundColor;}catch{/* default */}
 const m=/^#([0-9a-f]{6})$/i.exec(String(bg||''));if(!m)return 'rgba(16,16,16,0.72)';
 const n=parseInt(m[1],16);return `rgba(${n>>16},${(n>>8)&255},${n&255},0.72)`;
}
function tick(){
 const on=enabled();
 for(const c of window.grid?.cells?.()||[]){const w=c.widget;if(!w?.chart?.addPrimitive||w.isDestroyed)continue;
  let p=prims.get(w);
  const bars=on?w.series?.getData?.()||[]:[];
  if(!bars.length){p?.set(null);continue;}
  if(!p){p=new RangeExtremes();w.chart.addPrimitive(p);prims.set(w,p);}
  // the legend rows are 'top' primitives too and paint in the order they were added: an indicator added after this marker
  // would cover a wick tip under the legend together with the line to its label, so the marker is re-added to paint last
  let order='';try{order=(w.chart._legends||[]).length+'|'+(w.chart.indicators?.()||[]).length;}catch{/* keep the order */}
  if(order&&p.order!==order){if(p.order!==undefined){try{w.chart.removePrimitive(p);w.chart.addPrimitive(p);}catch{/* stays where it was */}}p.order=order;}
  let zone;try{zone=w.chart.timezone?.()||undefined;}catch{zone=undefined;}
  let style={};try{style=w.chart.seriesStyle?.(w.series)||{};}catch{/* default style */}
  p.set({korea:(()=>{try{return isKorea(String(w.symbol?.()||''));}catch{return false;}})(),style,wick:window.wickDisplay?.getWickMode?.(),bars,zone,intraday:isIntraday(String(w.interval?.()||'')),legend:legendBox(w.chart),avoid:(()=>{try{return window.__optionsLevels?.labelBoxes?.(w)||[];}catch{return [];}})(),bg:backdrop(w.chart)});
 }
}
export function initRangeExtremes(){setInterval(tick,1000);tick();window.rangeExtremes={tick,diag:w=>prims.get(w)?.shown||null};}
// 옵션 › 화면: on / off
export function rangeExtremesOption(panel){
 if(!panel||panel.querySelector('#rangeExtremesOption'))return;
 const doc=panel.ownerDocument,mk=(t,c)=>{const e=doc.createElement(t);if(c)e.className=c;return e;};
 const sec=mk('section','op-sec'),h=mk('h3'),row=mk('div','op-row'),label=mk('span','op-label'),ctrl=mk('div','op-ctrl'),chk=mk('label','check op-check'),box=mk('input'),hint=mk('p','hint');
 h.textContent=l10n('rangeExtremes.optTitle');label.textContent=l10n('rangeExtremes.optLabel');box.type='checkbox';box.id='rangeExtremesOption';box.checked=enabled();
 box.onchange=()=>{try{localStorage.setItem(KEY,box.checked?'1':'0');}catch{}tick();};
 chk.append(box,l10n('rangeExtremes.optCheck'));ctrl.append(chk);row.append(label,ctrl);hint.textContent=l10n('rangeExtremes.optHint');sec.append(h,row,hint);panel.append(sec);
}
