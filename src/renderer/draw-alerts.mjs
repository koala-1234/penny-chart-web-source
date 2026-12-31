// Easy drawing alerts: a bell on the selected-drawing toolbar turns an alert on with one click.
//   · the alert follows the drawing: the engine reads the drawing's line at every bar (source.kind 'drawing'), so
//     stretching or moving a box / trend line / channel moves the alert price with it
//   · boxes, price ranges and long/short positions get alert levels here (the engine has none for them); trend lines,
//     channels and fib levels keep being compared after their drawn end, so an alert on a line drawn in the past works
//   · a small bell is painted next to every drawing with an active alert
//   · the full alert editor keeps only the common rows; the rest sit behind '자세히' (tidyAlertEditor)
import {t as l10n} from './i18n.mjs';
import {getDrawingTool,hasDrawingTool,registerDrawingTool} from './vendor/openalgo-charts.draw.mjs';
import {mountAlertEditor} from './vendor/openalgo-charts.widget.mjs';

const KIND={rectangle:'box','price-range':'box','trend-line':'line',ray:'line','extended-line':'line','trend-angle':'line',
 'parallel-channel':'channel','disjoint-channel':'channel','flat-top-bottom':'channel','horizontal-line':'hline','horizontal-ray':'hline',
 'fib-retracement':'fib','fib-extension':'fib','fib-extension-two-point':'fib','fib-channel':'fib','long-position':'position','short-position':'position'};
export const easyAlertKind=tool=>KIND[tool];

// ---- alert levels -------------------------------------------------------------------------------------------------
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const at=(ctx,y)=>{if(!finite(y))return;const p=ctx.fromY(y);return finite(p)?{price:p}:undefined;};
const lineY=(a,b,x)=>a.x===b.x?undefined:a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x);
// Evaluate as if the drawing were extended to the right: a line drawn last week still guards today's bars.
const ahead=fn=>(ctx,level)=>fn({...ctx,drawing:{...ctx.drawing,style:{...ctx.drawing.style,extendRight:true}}},level);
// Level names are shown as given by the engine's alert form, so they come translated from here.
const lv=(id,key)=>({id,title:l10n('drawAlert.level.'+key)});
const boxLevels=()=>[lv('top','top'),lv('bottom','bottom'),lv('band','box')];
function boxValue(ctx,level='band'){
 const [a,b]=ctx.drawing.points;if(!a||!b||!finite(a.price)||!finite(b.price))return;
 const lo=Math.min(a.price,b.price),hi=Math.max(a.price,b.price);
 return level==='top'?{price:hi}:level==='bottom'?{price:lo}:level==='band'?{price:lo,upperPrice:hi}:undefined;
}
const channelLevels=()=>[lv('upper','upper'),lv('lower','lower'),lv('middle','middle'),lv('band','band'),lv('base','base'),lv('boundary','boundary')];
// Parallel channel: the engine stops at the drawn ends; here both lines run on to the right.
function parallelValue(ctx,level='band'){
 const [n,r,s]=ctx.pts;if(!s)return;
 const off=s.y-(n.y+r.y)/2,y1=lineY(n,r,ctx.x);if(y1===undefined)return;const y2=y1+off;
 if(level==='base')return at(ctx,y1);if(level==='boundary')return at(ctx,y2);if(level==='middle')return at(ctx,(y1+y2)/2);
 const p1=at(ctx,y1),p2=at(ctx,y2);if(!p1||!p2)return;
 const lo=Math.min(p1.price,p2.price),hi=Math.max(p1.price,p2.price);
 return level==='upper'?{price:hi}:level==='lower'?{price:lo}:level==='band'?{price:lo,upperPrice:hi}:undefined;
}
// Other channels: the engine value, extended, plus upper/lower taken from its band.
const channelWrap=fn=>(ctx,level='band')=>{
 if(level!=='upper'&&level!=='lower')return fn(ctx,level);
 const band=fn(ctx,'band');if(!band||!finite(band.upperPrice))return;
 return {price:level==='upper'?band.upperPrice:band.price};
};
const positionLevels=()=>[lv('target','target'),lv('stop','stop'),lv('entry','entry')];
function positionValue(ctx,level){
 const [entry,target,stop]=ctx.drawing.points;if(!entry||!target)return;
 const s=stop?.price??entry.price-(target.price-entry.price)/2;
 const p=level==='entry'?entry.price:level==='target'?target.price:level==='stop'?s:undefined;
 return finite(p)?{price:p}:undefined;
}

// ---- bell on the canvas ---------------------------------------------------------------------------------------------
const belled=new WeakMap();   // drawing object -> 'armed' | 'spent'
const BELL=typeof Path2D==='function'?new Path2D('M8 1.6c-2.4 0-4.2 1.9-4.2 4.3v2.6L2.4 10.9h11.2l-1.4-2.4V5.9c0-2.4-1.8-4.3-4.2-4.3zM6.3 12.2a1.8 1.8 0 0 0 3.4 0z'):null;
function bellAnchor(kind,t){
 const d=t.rc.dpr||1,W=t.rc.plotWidth*d,pts=t.pts;if(!pts?.length)return;
 if(kind==='hline')return {x:W-22*d,y:pts[0].y};
 let best=pts[0];for(const p of pts)if(p.x>best.x||p.x===best.x&&p.y<best.y)best=p;
 if(kind==='box'||kind==='position'){const top=Math.min(...pts.map(p=>p.y));return {x:best.x,y:top};}
 return best;
}
function paintBell(kind,t){
 const state=belled.get(t.drawing);if(!state||!BELL)return;
 const a=bellAnchor(kind,t);if(!a||!finite(a.x)||!finite(a.y))return;
 const d=t.rc.dpr||1,W=t.rc.plotWidth*d,H=(t.rc.plotHeight||1e6)*d,r=9*d;
 const x=Math.min(W-r-2*d,Math.max(r+2*d,a.x+12*d)),y=Math.min(H-r-2*d,Math.max(r+2*d,a.y-12*d)),c=t.ctx;
 c.save();c.setLineDash([]);c.globalAlpha=state==='armed'?1:.55;
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=state==='armed'?'#f5b942':'#7c7c7c';c.fill();
 c.translate(x-6.4*d,y-6.6*d);c.scale(.8*d,.8*d);c.fillStyle='#1b1b1b';c.fill(BELL);c.restore();
}

let patched=false;
export function patchAlertTools(){
 if(patched)return;patched=true;
 const patch=(id,extra)=>{if(!hasDrawingTool(id))return;const tool=getDrawingTool(id),kind=KIND[id],draw=tool.draw;
  registerDrawingTool({...tool,...extra,...typeof draw==='function'?{draw:t=>{draw(t);try{paintBell(kind,t);}catch{/* never break the drawing */}}}:{}});};
 for(const id of ['rectangle','price-range'])patch(id,{alertValue:boxValue,alertLevels:boxLevels});
 for(const id of ['long-position','short-position'])patch(id,{alertValue:positionValue,alertLevels:positionLevels});
 patch('parallel-channel',{alertValue:parallelValue,alertLevels:channelLevels});
 for(const id of ['disjoint-channel','flat-top-bottom']){const t=hasDrawingTool(id)&&getDrawingTool(id);if(t?.alertValue)patch(id,{alertValue:channelWrap(ahead(t.alertValue)),alertLevels:channelLevels});}
 for(const id of ['trend-line','ray','extended-line','trend-angle','fib-retracement','fib-extension','fib-extension-two-point','fib-channel']){const t=hasDrawingTool(id)&&getDrawingTool(id);if(t?.alertValue)patch(id,{alertValue:ahead(t.alertValue)});}
 for(const id of ['horizontal-line','horizontal-ray'])patch(id,{});
}

// ---- one-click presets --------------------------------------------------------------------------------------------
const L=k=>l10n('drawAlert.'+k);
// 옵션 › 차트 '그리기 알림 버튼' (기본 꺼짐): 꺼져 있으면 종 버튼은 알림이 걸린 도형을 골랐을 때만 보입니다 (그 알림을 끄거나 지울 수 있게).
// 3.2.13: shown by default (new key, so earlier 'off' defaults do not hide it); the 차트 option can still turn it off
const BUTTON_KEY='desktop.drawAlerts.button.v2';
const buttonOn=()=>{try{return localStorage.getItem(BUTTON_KEY)!=='0';}catch{return true;}};
export function drawAlertOption(panel){
 if(!panel||panel.querySelector('#drawAlertButton'))return;
 const doc=panel.ownerDocument,sec=doc.createElement('section'),h=doc.createElement('h3'),row=doc.createElement('div'),label=doc.createElement('span'),ctrl=doc.createElement('div'),chk=doc.createElement('label'),box=doc.createElement('input'),hint=doc.createElement('p');
 sec.className='op-sec';h.textContent=L('optTitle');row.className='op-row';label.className='op-label';label.textContent=L('optLabel');ctrl.className='op-ctrl';chk.className='check op-check';
 box.type='checkbox';box.id='drawAlertButton';box.checked=buttonOn();box.onchange=()=>{try{localStorage.setItem(BUTTON_KEY,box.checked?'1':'0');}catch{}for(const c of window.grid?.cells?.()||[])if(c.widget?.__easyAlerts)refresh(c.widget);};
 chk.append(box,L('optCheck'));ctrl.append(chk);row.append(label,ctrl);hint.className='hint';hint.textContent=L('optHint');sec.append(h,row,hint);panel.append(sec);
}
function presets(drawing){
 const kind=KIND[drawing.tool];
 if(kind==='box')return [{key:'up',level:'top',condition:'crossingUp',label:L('box.up')},{key:'down',level:'bottom',condition:'crossingDown',label:L('box.down')}];
 if(kind==='line'||kind==='hline')return [{key:'up',level:'line',condition:'crossingUp',label:L('line.up')},{key:'down',level:'line',condition:'crossingDown',label:L('line.down')},{key:'cross',level:'line',condition:'crossing',label:L('line.cross')}];
 if(kind==='channel')return [{key:'up',level:'upper',condition:'crossingUp',label:L('channel.up')},{key:'down',level:'lower',condition:'crossingDown',label:L('channel.down')},{key:'mid',level:'middle',condition:'crossing',label:L('channel.mid')}];
 if(kind==='position'){const long=drawing.tool==='long-position';
  return [{key:'target',level:'target',condition:long?'crossingUp':'crossingDown',policy:'onTouch',label:L('position.target')},{key:'stop',level:'stop',condition:long?'crossingDown':'crossingUp',policy:'onTouch',label:L('position.stop')},{key:'entry',level:'entry',condition:'crossing',policy:'onTouch',label:L('position.entry')}];}
 if(kind==='fib'){const levels=getDrawingTool(drawing.tool).alertLevels?.(drawing)??[];
  return levels.map(l=>({key:l.id,level:l.id,condition:'crossing',label:l10n('drawAlert.fib.level',{level:l.title})}));}
 return [];
}
const toolName=tool=>{try{return l10n('drawAlert.tool.'+tool);}catch{return getDrawingTool(tool).name;}};
const sameAlert=(a,id,p)=>a.source?.kind==='drawing'&&a.source.drawingId===id&&!a.source.input&&a.source.level===p.level&&a.condition===p.condition;
const drawingAlerts=(w,id)=>w.alerts?.list().filter(a=>a.source?.kind==='drawing'&&a.source.drawingId===id)??[];

function toggle(w,drawing,p){
 const found=w.alerts.list().find(a=>sameAlert(a,drawing.id,p));
 if(found?.state==='armed'){w.alerts.remove(found.id);return false;}
 if(found){w.alerts.update(found.id,{state:'armed',expiresAt:undefined});return true;}
 w.alerts.add({source:{kind:'drawing',drawingId:drawing.id,level:p.level},condition:p.condition,policy:p.policy??'onBarClose',repeat:'once',
  title:l10n('drawAlert.title',{tool:toolName(drawing.tool),what:p.label})});   // no message: the desktop notice then shows symbol · price
 return true;
}

// ---- toolbar button + menu ----------------------------------------------------------------------------------------
function selectedDrawing(w){const ids=w.draw?.selection?.()??[];if(ids.length!==1)return null;const d=w.draw.get(ids[0]);return d&&KIND[d.tool]?d:null;}
function closeMenu(w){w.__easyAlertMenu?.remove();w.__easyAlertMenu=null;}
function openMenu(w,button){
 closeMenu(w);const drawing=selectedDrawing(w);if(!drawing)return;
 const doc=button.ownerDocument,menu=doc.createElement('div');menu.className='easy-alert-menu';menu.setAttribute('role','menu');
 const info=w.draw.alertInfo(drawing.id);
 const head=doc.createElement('div');head.className='easy-alert-menu__head';head.textContent=l10n('drawAlert.menuTitle',{tool:toolName(drawing.tool)});menu.append(head);
 const render=()=>{
  for(const n of [...menu.querySelectorAll('.easy-alert-menu__item,.easy-alert-menu__sep,.easy-alert-menu__note')])n.remove();
  const list=w.alerts.list(),ps=presets(drawing);
  const item=(label,on,run,cls='')=>{const b=doc.createElement('button');b.type='button';b.className='easy-alert-menu__item '+cls;b.setAttribute('role','menuitemcheckbox');
   if(on!==undefined){b.setAttribute('aria-checked',String(on));b.dataset.on=String(on);}b.innerHTML='<span class="easy-alert-menu__check"></span><span></span>';b.lastChild.textContent=label;
   b.onclick=e=>{e.stopPropagation();run();refresh(w);render();};menu.append(b);return b;};
  if(!info.available){const n=doc.createElement('p');n.className='easy-alert-menu__note';n.textContent=L('unavailable');menu.append(n);}
  else{
   const armed=p=>list.some(a=>sameAlert(a,drawing.id,p)&&a.state==='armed');
   for(const p of ps)item(p.label,armed(p),()=>toggle(w,drawing,p));
   if(KIND[drawing.tool]==='box'&&ps.length===2){const both=ps.every(armed);item(L('box.both'),both,()=>{for(const p of ps)if(armed(p)===both)toggle(w,drawing,p);});}
  }
  const sep=doc.createElement('div');sep.className='easy-alert-menu__sep';menu.append(sep);
  item(L('more'),undefined,()=>{closeMenu(w);mountAlertEditor(w.context,undefined,{source:{kind:'drawing',drawingId:drawing.id}});},'is-plain');
  const mine=drawingAlerts(w,drawing.id);
  if(mine.length)item(l10n('drawAlert.clear',{count:mine.length}),undefined,()=>{for(const a of mine)w.alerts.remove(a.id);},'is-plain is-danger');
  const note=doc.createElement('p');note.className='easy-alert-menu__note';note.textContent=L('note');menu.append(note);
 };
 render();
 const host=w.root,r=button.getBoundingClientRect(),hr=host.getBoundingClientRect();host.append(menu);
 const left=Math.max(4,Math.min(hr.width-menu.offsetWidth-4,r.left-hr.left)),below=r.bottom-hr.top+4;
 menu.style.left=left+'px';menu.style.top=(below+menu.offsetHeight>hr.height-4?Math.max(4,r.top-hr.top-menu.offsetHeight-4):below)+'px';
 w.__easyAlertMenu=menu;
 const away=e=>{if(!menu.isConnected){doc.removeEventListener('pointerdown',away,true);return;}if(!menu.contains(e.target)&&e.target!==button&&!button.contains(e.target)){closeMenu(w);doc.removeEventListener('pointerdown',away,true);}};
 doc.addEventListener('pointerdown',away,true);
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();closeMenu(w);button.focus();}});
 menu.querySelector('.easy-alert-menu__item')?.focus();
}

// Which drawings carry an alert: rebuilt from the alert list whenever alerts or drawings change.
function refresh(w){
 if(!w||w.isDestroyed||!w.draw)return;
 for(const d of w.__belled??[])belled.delete(d);
 const now=[];
 for(const a of w.alerts?.list()??[]){if(a.source?.kind!=='drawing')continue;const d=w.draw.get(a.source.drawingId);if(!d)continue;
  const s=a.state==='armed'?'armed':'spent';if(belled.get(d)!=='armed')belled.set(d,s);now.push(d);}
 w.__belled=now;
 const b=w.__easyAlertButton;
 if(b){const d=selectedDrawing(w);b.hidden=!d||(!buttonOn()&&!drawingAlerts(w,d.id).length);if(d){const on=drawingAlerts(w,d.id).some(a=>a.state==='armed');b.dataset.on=String(on);b.setAttribute('aria-pressed',String(on));}else closeMenu(w);}
 try{w.chart.invalidate?.();}catch{/* repaint is best effort */}
}

export function attachEasyAlerts(w){
 patchAlertTools();
 if(!w?.alerts||!w.draw||w.__easyAlerts)return;w.__easyAlerts=true;
 const bar=w.root?.querySelector('.oac-drawbar');
 if(bar){
  const b=bar.ownerDocument.createElement('button');b.type='button';b.className='oac-btn oac-btn--icon easy-alert-btn';b.dataset.drawbar='alert';b.hidden=true;
  b.title=L('button');b.setAttribute('aria-label',L('button'));b.setAttribute('aria-haspopup','menu');
  b.innerHTML='<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M8 1.6c-2.4 0-4.2 1.9-4.2 4.3v2.6L2.4 10.9h11.2l-1.4-2.4V5.9c0-2.4-1.8-4.3-4.2-4.3zM6.3 12.2a1.8 1.8 0 0 0 3.4 0z"/></svg>';
  b.onclick=e=>{e.stopPropagation();if(w.__easyAlertMenu)closeMenu(w);else openMenu(w,b);};
  const more=bar.querySelector('[data-drawbar="more"]');(more?.previousElementSibling??more)?.before(b);
  w.__easyAlertButton=b;
 }
 const update=()=>refresh(w);
 for(const ev of ['alert:created','alert:updated','alert:removed','alert:triggered','alert:expired','alerts:restored','drawing:change','drawing:select','draw:select','draw:remove','draw:update'])w.chart.on(ev,update);
 update();
}

// ---- full editor: common rows first, the rest behind '자세히' -------------------------------------------------------
// Rows are hidden by CSS (draw-alerts.css), so they stay hidden when the engine rebuilds the form; a row with an error
// is always shown. Only the toggle button is added here, once, when the editor is created.
export function tidyAlertEditor(editor){
 if(!editor||editor.querySelector('.easy-alert-more'))return;
 const form=editor.querySelector('.oac-form');if(!form)return;
 const b=editor.ownerDocument.createElement('button');b.type='button';b.className='easy-alert-more';
 const label=()=>{const open=editor.classList.contains('show-more');b.textContent=open?L('editor.less'):L('editor.more');b.setAttribute('aria-expanded',String(open));};
 b.onclick=()=>{editor.classList.toggle('show-more');label();};label();
 form.after(b);
}
