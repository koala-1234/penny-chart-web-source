import {PRICE_SCALE_MODES,priceScaleLabel} from './price-scale-cycle.mjs';
import {popupMenu} from './popup-menu.mjs';
import {t as l10n} from "./i18n.mjs";
// Framing only: raw and transformed series values are never rewritten.
let mode='body';
export function setPriceView(value){mode=value==='native'?'native':'body';}
export function getPriceView(){return mode;}
const quantile=(a,p)=>a[Math.min(a.length-1,Math.floor((a.length-1)*p))];
// On a logarithmic axis the frame is worked out on log prices: a linear "middle ± span" on a stock that moved
// several-fold (leveraged ETFs) reaches down to ~0, and log(0) stretches the axis so the candles collapse into a thin top band.
const lnBar=b=>({time:b.time,open:Math.log(b.open),close:Math.log(b.close),high:Math.log(b.high>0?b.high:Math.max(b.open,b.close)),low:Math.log(b.low>0?b.low:Math.min(b.open,b.close))});
export function bodyFrame(bars,minMove=0.01,{log=false}={}){
 if(!log)return linearFrame(bars,minMove,false);
 const frame=linearFrame(bars.filter(b=>b.open>0&&b.close>0).map(lnBar),1e-6,true);
 return frame&&{...frame,min:Math.exp(frame.min),max:Math.exp(frame.max)};
}
function linearFrame(bars,minMove,logSpace){
 const valid=bars.filter(b=>Number.isFinite(b.open)&&Number.isFinite(b.close));
 if(!valid.length)return null;
 const points=valid.flatMap(b=>[b.open,b.close]).sort((a,b)=>a-b);
 const sizes=valid.map(b=>Math.abs(b.close-b.open)).sort((a,b)=>a-b);
 const q1=quantile(points,.25),q3=quantile(points,.75),median=quantile(points,.5);
 const tick=Math.min(Math.max(minMove,1e-9),Math.max(Math.abs(median)*.001,1e-9));
 const fence=Math.max((q3-q1)*3,quantile(sizes,.5)*10,tick*20,Math.abs(median)*.00001);
 // Rare isolated body endpoints should not squash the surrounding candles.
 // A sustained gap stays in the distribution; always include the latest three
 // bodies so a genuine current price change remains visible.
 const central=valid.length<20?points:points.filter(p=>p>=q1-fence&&p<=q3+fence);
 const anchors=valid.slice(-3).flatMap(b=>[b.open,b.close]);
 const low=Math.min(...central,...anchors),high=Math.max(...central,...anchors);
 const span=Math.max(high-low,quantile(sizes,.5)*8,tick*12,Math.abs(median)*.000002);
 const mid=(high+low)/2,range={min:mid-span*.9,max:mid+span*.9};// bodies use ~55% of the height
 if(!logSpace&&points[0]>0)range.min=Math.max(range.min,points[0]*.000001);
 const clipped=valid.filter(b=>b.low<range.min||b.high>range.max).length;
 return {...range,clipped,bodyClipped:valid.filter(b=>Math.min(b.open,b.close)<range.min||Math.max(b.open,b.close)>range.max).length};
}
export function attachBodyView(w,element,{preserveViewport=false}={}){
 const owner={},chart=w.chart;let stopped=false,timer,scale,key='',userView=false,last=null;
 const hooked=new WeakSet();
 // Linear and log frames differ, so switching the axis mode starts a fresh frame.
 const frameKey=()=>w.symbol()+'|'+w.interval()+'|'+w.chartType()+'|'+w.series.priceScale().options.mode;
 const badge=document.createElement('button');badge.className='body-view-badge';badge.type='button';badge.hidden=true;const controls=document.createElement('div');controls.className='price-view-controls';const cycle=document.createElement('button');cycle.className='price-scale-cycle';cycle.type='button';
 // 3.3.14: invert (inside-out) toggle next to the axis mode
 const flip=document.createElement('button');flip.className='price-scale-cycle price-invert';flip.type='button';flip.textContent=l10n('priceScale.invert');
 const paintFlip=()=>{const on=w.series.priceScale().options.inverted===true;flip.classList.toggle('on',on);flip.setAttribute('aria-pressed',String(on));flip.title=l10n('priceScale.invertTitle',{state:l10n(on?'priceScale.invertOn':'priceScale.invertOff')});};
 // 4.0.10: flipping is only the y mapping (priceToY): the range stays, so the chart is painted again at once. Before, nothing
 // asked for a paint and the flip showed up only with the next unrelated one (0.2-0.7 s later, it looked stuck).
 flip.onclick=()=>{w.series.priceScale().setOptions({inverted:w.series.priceScale().options.inverted!==true});chart.invalidate(mask=>mask.invalidateGlobal(3));paintFlip();setTimeout(()=>window.desktopUI?.save(),0);};
 paintFlip();const flipSync=setInterval(()=>{if(w.isDestroyed||!element.isConnected)return clearInterval(flipSync);paintFlip();},1000);
 controls.append(cycle,flip,badge);element.append(controls);
 function paintMode(){const current=w.series.priceScale().options.mode;cycle.textContent=priceScaleLabel(current);cycle.title=l10n('priceScale.cycle',{current:priceScaleLabel(current)});cycle.setAttribute('aria-label',cycle.title);cycle.dataset.mode=current;}
 // 4.0.10: the axis-mode button opens a menu of the four modes (it used to step to the next one per click)
 const setMode=m=>{if(w.series.priceScale().options.mode===m)return;w.series.priceScale().setOptions({mode:m});key=frameKey();reset(true);paintMode();window.desktopUI?.save();dispatchEvent(new CustomEvent('penny:bodyView'));};
 // 4.0.11: 차트 표시 옵션 › 눈금 sets the mode directly (the button opens a menu since 4.0.10, so clicking it no longer cycles)
 cycle.pennySetMode=setMode;
 cycle.onclick=()=>{const cur=w.series.priceScale().options.mode;popupMenu(cycle,PRICE_SCALE_MODES.map(m=>({label:priceScaleLabel(m),check:cur===m,run:()=>setMode(m)})),{label:l10n('disp.scale'),above:true});};
 cycle.setAttribute('aria-haspopup','menu');
 paintMode();
 const nativeReset=chart.resetScale.bind(chart);
 chart.setNavigationOptions({defaultVisibleBars:0,defaultBarSpacing:7});
 // Ease between frames (~200ms) instead of jumping; the first frame of a symbol/interval is applied at once.
 let anim=null,shown=null;
 function applyRange(active,r){if(!active.setOwnedFixedRange(owner,r))return false;scale=active;chart.invalidate(mask=>mask.invalidateGlobal(3));return true;}
 // 4.0.10 (user: the axis moved "too artificially"): a critically damped spring instead of a fixed 0.2 s ease-out. It starts
 // slowly, keeps its speed when the target moves on (panning retargets every 80 ms without stutter) and works the same at any
 // refresh rate (exact solution per frame). Widening (candles leaving the frame) is quicker than tightening. Coming back to
 // the body view on the same chart (auto-fit after a hand-zoomed axis, the badge) glides from what is on screen; only a new
 // symbol / interval / axis mode is applied at once.
 let vel={min:0,max:0},goal=null,appliedKey='';
 const spring=(x,v,g,w,dt)=>{const d=x-g,c=v+w*d,e=Math.exp(-w*dt);return [g+(d+c*dt)*e,(v-w*c*dt)*e];};
 function animateTo(active,target){
  const spanNow=target.max-target.min;if((chart.seriesStyle(w.series)||{}).bodyViewSpan!==spanNow)w.series.applyOptions({bodyViewSpan:spanNow});
  const log=active.options.mode==='logarithmic',T=log?Math.log:v=>v,Ti=log?Math.exp:v=>v;
  if(!shown||shown.key!==key||scale!==active){
   const cur=active.priceRange?.(),resume=appliedKey===key&&cur&&Number.isFinite(cur.min)&&Number.isFinite(cur.max)&&cur.max>cur.min&&(!log||cur.min>0);
   if(!resume){cancelAnimationFrame(anim);anim=null;vel={min:0,max:0};if(applyRange(active,target)){shown={...target,key};appliedKey=key;}return;}
   cancelAnimationFrame(anim);anim=null;vel={min:0,max:0};shown={min:cur.min,max:cur.max,key};
  }
  goal={min:target.min,max:target.max};
  if(anim)return;
  if(Math.abs(shown.min-goal.min)<=spanNow*1e-6&&Math.abs(shown.max-goal.max)<=spanNow*1e-6)return;
  let t0=performance.now();
  const step=now=>{const dt=Math.min(.064,Math.max(0,(now-t0)/1000));t0=now;
   const x0=T(shown.min),x1=T(shown.max),g0=T(goal.min),g1=T(goal.max),widen=g0<x0||g1>x1,wk=widen?32:22;   // 4.0.10 user: twice as fast (was 16 / 11: ~0.5 s, now ~0.25 s)
   const [m0,v0]=spring(x0,vel.min,g0,wk,dt),[m1,v1]=spring(x1,vel.max,g1,wk,dt);vel={min:v0,max:v1};
   const sp=Math.max(1e-12,g1-g0),done=Math.abs(m0-g0)<sp*2e-4&&Math.abs(m1-g1)<sp*2e-4&&Math.abs(v0)<sp*.004&&Math.abs(v1)<sp*.004;
   const r=done?{min:goal.min,max:goal.max}:{min:Ti(m0),max:Ti(m1)};
   if(!(r.max>r.min)||!applyRange(active,r)){anim=null;return;}shown={...r,key};appliedKey=key;
   if(done){vel={min:0,max:0};anim=null;}else anim=requestAnimationFrame(step);};
  anim=requestAnimationFrame(step);
 }
 function release(){cancelAnimationFrame(anim);anim=null;shown=null;if(scale?.clearOwnedFixedRange(owner))chart.invalidate(mask=>mask.invalidateGlobal(3));scale=null;last=null;}
 const schedule=()=>{if(!stopped&&!window.backgroundRendering?.sleeping&&!timer)timer=setTimeout(()=>{timer=null;update();},80);};
 function hookManual(active){
  if(hooked.has(active))return;hooked.add(active);
  for(const name of ['setPriceRange','panByPixels','scaleAtY','scaleAroundCenter']){
   const original=active[name].bind(active);
   let panDistance=0,panAt=0;
   active[name]=(...args)=>{
    if(name==='panByPixels'&&active.ownsFixedRange(owner)){
     const now=Date.now();if(now-panAt>150)panDistance=0;panAt=now;panDistance+=Number(args[0])||0;
     // Ignore horizontal panning's zero / tiny vertical mouse jitter, just as
     // the native automatic axis does before a deliberate vertical drag.
     if(Math.abs(panDistance)<=3)return;args[0]=panDistance;panDistance=0;
    }
    if(active.ownsFixedRange(owner))active.clearOwnedFixedRange(owner);userView=true;
    const result=original(...args);active.setAutoScale(false);schedule();return result;
   };
  }
  const auto=active.setAutoScale.bind(active);
  // 4.0.10: back to automatic (axis auto-fit, the badge): frame at once (next microtask), not after the 80 ms debounce, so the
  // spring starts from the range on screen in one go instead of the chart's own ease running first and handing over mid-way (a hitch)
  active.setAutoScale=value=>{if(active.ownsFixedRange(owner))active.clearOwnedFixedRange(owner);userView=!value;const result=auto(value);if(value){clearTimeout(timer);timer=null;queueMicrotask(update);}else schedule();return result;};
 }
 function reset(keepViewport=false){
  const viewport=keepViewport?chart.getVisibleLogicalRange():null;
  userView=false;release();
  // A previous body view may be restored as a fixed range without its runtime
  // owner. Initial framing must release that saved range before claiming it.
  w.series.priceScale().setFixedRange(null);
  nativeReset();if(viewport&&viewport.to-viewport.from>2)chart.setVisibleLogicalRange(viewport);schedule();
 }
 chart.resetScale=reset;
 function update(){
  if(stopped||w.isDestroyed||window.backgroundRendering?.sleeping)return;
  const nextKey=frameKey();
  const ready=w.dataController?.getState().status;
  if(ready&& !['ready','refreshing','stale'].includes(ready))return;
  paintMode();
  if(key!==nextKey){const initial=key==='',axisOnly=key.split('|').slice(0,3).join('|')===nextKey.split('|').slice(0,3).join('|');key=nextKey;reset(axisOnly||initial&&preserveViewport);}
  if(!(chart.seriesStyle(w.series)||{}).desktopPriceSeries)w.series.applyOptions({desktopPriceSeries:true});
  const active=w.series.priceScale();
  hookManual(active);
  if(scale&&scale!==active)release();
  if(mode!=='body'||userView){release();if((chart.seriesStyle(w.series)||{}).bodyViewSpan)w.series.applyOptions({bodyViewSpan:0});badge.hidden=mode!=='body';badge.textContent=l10n("ui.8e71a25b096c");badge.title=l10n("menus.dc597bd3193c");return;}
  // A manual vertical drag belongs to the user until reset / symbol change.
  if(active.ownedFixedRangeState(owner)?.manual){release();userView=true;w.series.applyOptions({bodyViewSpan:0});badge.textContent=l10n("ui.a041a92f8d5a");return;}
  const logical=chart.getVisibleLogicalRange(),bars=chart.primaryBars();
  const data=chart.dataLayer,start=data.indexToTime(Math.max(0,Math.floor(logical.from))),end=data.indexToTime(Math.min(data.length-1,Math.ceil(logical.to)));
  const visible=bars.filter(b=>start!==undefined&&end!==undefined&&b.time>=start&&b.time<=end);
  const frame=bodyFrame(visible,Number(active.options.minMove)||.01,{log:active.options.mode==='logarithmic'});if(!frame)return;
  const span=frame.max-frame.min;
  // Widen at once when prices leave the frame; tighten only once the view has clearly calmed down,
  // so panning does not make the candles suddenly jump to fill the whole height.
  if(last&&last.key===key){const cur=last.max-last.min,inside=frame.min>=last.min&&frame.max<=last.max;if(inside&&span>cur*.6){frame.min=last.min;frame.max=last.max;}}
  last={...frame,key};animateTo(active,{min:frame.min,max:frame.max});
  badge.hidden=false;badge.textContent=frame.bodyClipped?l10n("ui.639073a9b880"):l10n("ui.7587a46e51f1");
  badge.title=l10n("menus.dc597bd3193c")+(frame.bodyClipped?l10n("ui.da99e93601ca")+frame.bodyClipped+l10n("ui.bd0df22abd6d"):'');
 }
 // 4.0.10: the badge opens a menu: 몸통 중심 / 기본 자동 for this chart (it used to switch between them per click)
 const setUserView=v=>{if(userView===v)return;userView=v;release();w.series.applyOptions({bodyViewSpan:0});if(!userView)w.series.priceScale().setAutoScale(true);chart.invalidate(mask=>mask.invalidateGlobal(3));schedule();dispatchEvent(new CustomEvent('penny:bodyView'));};
 // 4.0.11: 차트 표시 옵션 reads and sets this chart's own state (the badge), so the panel and the badge never disagree
 w.pennyBodyView={setUserView,setMode,get userView(){return userView;}};
 badge.onclick=()=>popupMenu(badge,[{label:l10n('disp.bodyCentered'),check:!userView,run:()=>setUserView(false)},{label:l10n('disp.nativeAuto'),check:userView,run:()=>setUserView(true)}],{label:l10n('disp.barBasis'),above:true});
 badge.setAttribute('aria-haspopup','menu');
 // Follow the candles on a manual price axis (TradingView-style): moving the time axis (drag left/right, scroll, time zoom)
 // keeps the user's vertical zoom but slides the price range so the visible candles stay inside, widening only when they
 // no longer fit. Pure vertical changes (price-axis drag / zoom) never trigger it, so it never fights the user.
 let followFrame=0,lastLogical=null;
 function follow(){followFrame=0;if(stopped||w.isDestroyed||!userView||window.backgroundRendering?.sleeping)return;
  const logical=chart.getVisibleLogicalRange();if(!logical)return;const moved=!lastLogical||Math.abs(logical.from-lastLogical.from)>1e-6||Math.abs(logical.to-lastLogical.to)>1e-6;lastLogical={from:logical.from,to:logical.to};if(!moved)return;
  const active=w.series.priceScale(),range=active.priceRange?.(),log=active.options.mode==='logarithmic';if(!range||!Number.isFinite(range.min)||!Number.isFinite(range.max)||range.max<=range.min||(log&&range.min<=0))return;
  const to=log?Math.log:v=>v,from=log?Math.exp:v=>v,cur={min:to(range.min),max:to(range.max)};
  const data=chart.dataLayer,start=data.indexToTime(Math.max(0,Math.floor(logical.from))),end=data.indexToTime(Math.min(data.length-1,Math.ceil(logical.to)));if(start===undefined||end===undefined)return;
  const vis=chart.primaryBars().filter(b=>b.time>=start&&b.time<=end&&Number.isFinite(b.high)&&Number.isFinite(b.low)&&(!log||b.low>0));if(vis.length<2)return;
  // a single spike wick must not blow the range up: ignore the extreme 2% on each side once there are enough bars
  const lows=vis.map(b=>to(b.low)).sort((a,b)=>a-b),highs=vis.map(b=>to(b.high)).sort((a,b)=>a-b),trim=vis.length>=50?.02:0;
  const lo=quantile(lows,trim),hi=quantile(highs,1-trim),span=cur.max-cur.min,need=(hi-lo)*1.16;let min=cur.min,max=cur.max;
  if(need>span){const mid=(hi+lo)/2;min=mid-need/2;max=mid+need/2;}
  else{const m=span*.08;if(lo<min+m){const d=min+m-lo;min-=d;max-=d;}if(hi>max-m){const d=hi-(max-m);min+=d;max+=d;}}
  if(Math.abs(min-cur.min)>span*1e-6||Math.abs(max-cur.max)>span*1e-6){active.setPriceRange({min:from(min),max:from(max)});chart.invalidate(mask=>mask.invalidateGlobal(3));}}
 const followSoon=()=>{if(userView&&!followFrame)followFrame=requestAnimationFrame(follow);else if(!userView)lastLogical=chart.getVisibleLogicalRange();};
 const off=[w.on('data',schedule),w.on('symbol',schedule),w.on('interval',schedule),w.on('layout',schedule),...['pan','zoom','resize','data:update','objects:change','layout:change'].map(e=>chart.on(e,schedule)),...['pan','zoom','view:change'].map(e=>chart.on(e,followSoon))];
 const stopSleep=window.backgroundRendering?.onChange(sleeping=>{if(sleeping){clearTimeout(timer);timer=null;cancelAnimationFrame(anim);anim=null;shown=null;}else update();});
 chart.on('destroy',()=>{stopSleep?.();cancelAnimationFrame(anim);cancelAnimationFrame(followFrame);stopped=true;clearTimeout(timer);off.forEach(fn=>fn());controls.remove();});
 reset(preserveViewport);
 // Mark the restored symbol as initialized so the delayed first framing pass
 // cannot overwrite the user's saved price axis.
 return {refresh:schedule,reset,restoreManual(range){if(!range||!Number.isFinite(range.min)||!Number.isFinite(range.max)||range.max<=range.min)return;release();key=frameKey();userView=true;w.series.priceScale().setPriceRange(range);w.series.priceScale().setAutoScale(false);schedule();},diagnostics:()=>({mode,userView,frame:last,range:w.series.priceScale().priceRange(),autoScale:w.series.priceScale().autoScale,fixedRange:w.series.priceScale().fixedRange,status:w.dataController?.getState().status,fixed:w.series.priceScale().ownsFixedRange(owner)})};
}
