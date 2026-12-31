import {t as l10n} from "./i18n.mjs";
import {getIndicator} from "./vendor/openalgo-charts.mjs";
import {copyIndicator} from './indicator-transfer.mjs';
// Real DOM hit areas above the canvas legend. Chart gestures never own these clicks.
const attached=new WeakMap(),labels={hide:l10n("ui.d7bb4b75b1f4"),settings:l10n("ui.c14a567ea996"),close:l10n("ui.fc81e222b97c"),up:l10n("menus.08f78639fac6"),down:l10n("menus.d12567dd6d4d"),collapse:l10n("ui.0d2c2495e11a"),maximize:l10n("menus.ecd829d81403"),source:l10n('indicatorSource.button')};
// Layers (3.2.30, drawings since 3.2.32): the legend is the layer list of the chart's object stack (w.objects.stack),
// top row = top layer. Indicator rows are the engine's own legend rows; the candles and every drawing layer (a drawing
// group, or "그림" for loose drawings in a run) get a row of their own in a slot the engine leaves free for them
// (vendor hook globalThis.pennyLegendGap). Any row is dragged onto another row of the same pane to move it above /
// below it (w.objects.place). The candles start on top of the series and stay there (new indicators included) until
// the user drops them somewhere else; drawings stay above everything until they are moved.
const SRC='source:primary',ind=id=>'indicator:'+id;
const primaryPane=w=>{try{return w.chart.primaryPaneIndex?.()??0;}catch{return 0;}};
function stackOf(w,pi){try{return w.chart.seriesStack(pi)||[];}catch{return [];}}
function keepCandlesOnTop(w,state){
 const now=performance.now();if(now-(state.stackAt||0)<250)return;state.stackAt=now;
 const stack=stackOf(w,primaryPane(w));if(!stack.includes(SRC)||stack.length<2)return;
 if(state.candleTop===undefined)state.candleTop=w.chart._sourceAbove===undefined||stack.at(-1)===SRC;
 if(state.candleTop&&stack.at(-1)!==SRC){try{if(w.chart.moveInSeriesStack(SRC,stack.at(-1),'above'))window.desktopUI?.save?.();}catch{}}
}
// the layers of one pane, top first: {key, kind:'ind'|'src'|'drw', ids (object ids, top first), name, groupId}
function layersOf(w,pi){
 let st=[];try{st=w.objects.stack(pi)||[];}catch{}
 const out=[];let loose=0;
 for(const r of [...st].reverse()){
  if(r.kind==='indicator'){out.push({key:r.id,kind:'ind',ids:[r.id],name:r.name});continue;}
  if(r.kind==='source'){out.push({key:r.id,kind:'src',ids:[r.id],name:l10n('layers.candles')});continue;}
  if(r.kind!=='drawing')continue;
  const g=r.groupId||null,last=out.at(-1);
  if(last?.kind==='drw'&&last.groupId===g){last.ids.push(r.id);continue;}
  let name=l10n('layers.loose');if(g){try{name=w.objects.get(g)?.name||name;}catch{}}
  out.push({key:g||'loose:'+(loose++),kind:'drw',ids:[r.id],name,groupId:g});
 }
 return out;
}
// Legend markers (3.2.34): ★ built-in indicator, ■ external (saved / library script), ● drawing layer (the layer rows
// below). The engine asks for the marker of a legend row by its id (the indicator instance id); other rows keep the dot.
// 3.2.36: ★ = native app code (SMA, volume …), ■ = anything run as a script (saved scripts …), ● = drawings
const isScript=id=>{const d=getIndicator(id);return !!(d?.script||d?.category==='Script'||/^script-/.test(id||''));};
const markKinds=new Map();
const markOf=id=>markKinds.get(String(id).replace(/^indicator:/,''))||null;
globalThis.pennyLegendMarkWidth=id=>markOf(id)==='star'?9:null;
globalThis.pennyLegendMark=(g,id,x,y,s,w)=>{const k=markOf(id);if(!k)return false;g.beginPath();
 if(k==='star'){const cx=x+w/2,R=4.6*s,r=R*.45;for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r:R;g[i?'lineTo':'moveTo'](cx+q*Math.cos(a),y+q*Math.sin(a));}g.closePath();g.fill();}
 else{const h=5.6*s;g.roundRect?g.roundRect(x+.2*s,y-h/2,h,h,1*s):g.rect(x+.2*s,y-h/2,h,h);g.fill();}
 return true;};
// engine hook: free legend slots above an indicator row for the candle / drawing rows listed before it
globalThis.pennyLegendGap=(host,a)=>{const g=host.__pennyLegendGaps;if(!g)return 0;const i=host._indicators?.find(x=>x.legend()===a.legend);return i?g.get(i.id)||0:0;};
const rowsIn=(state,pi)=>[...state.geo.values()].filter(g=>g.pane===pi&&(state.rows.has(g.id)||state.vrows.has(g.id))).sort((a,b)=>a.y-b.y);
const itemOf=(state,g)=>state.items.get(g.id)||(state.rows.has(g.id)?{key:g.id,kind:'ind',ids:[ind(g.id)]}:null);
function dropTarget(state,drag,clientY){
 const sr=state.root.getBoundingClientRect(),y=clientY-sr.top,rows=rowsIn(state,drag.pane).filter(g=>g.id!==drag.id);if(!rows.length)return null;
 let best=null,bd=Infinity;for(const g of rows){const d=y<g.y?g.y-y:y>g.y+g.h?y-g.y-g.h:0;if(d<bd){bd=d;best=g;}}
 if(bd>40)return null;
 const side=y<best.y+best.h/2?'above':'below',order=rowsIn(state,drag.pane).map(g=>g.id);
 // a drop that leaves the order as it is shows no marker and does nothing
 const next=order.filter(k=>k!==drag.id);next.splice(next.indexOf(best.id)+(side==='above'?0:1),0,drag.id);
 return next.every((k,i)=>k===order[i])?null:{g:best,side};
}
// move one layer (all its objects, keeping their order) right above / below another layer
function placeLayer(w,me,target,side){
 const o=w.objects,up=[...me.ids].reverse();let ok=false; // up: bottom first
 const anchor=side==='above'?target.ids[0]:target.ids.at(-1);
 try{
  if(side==='above'){ok=o.place(up[0],anchor,'above');for(let k=1;k<up.length;k++)o.place(up[k],up[k-1],'above');}
  else{ok=o.place(up.at(-1),anchor,'below');for(let k=up.length-2;k>=0;k--)o.place(up[k],up[k+1],'below');}
 }catch{}
 return ok;
}
function startDrag(state,w,kind,id,pane,e,el){
 endDrag(state,null,true);
 const d=state.drag={kind,id,pane,x0:e.clientX,y0:e.clientY,active:false,el,w,pid:e.pointerId};try{el.setPointerCapture(e.pointerId);}catch{}
 const mv=ev=>moveDrag(state,ev),up=ev=>endDrag(state,ev),cancel=ev=>endDrag(state,ev,true);
 window.addEventListener('pointermove',mv,true);window.addEventListener('pointerup',up,true);window.addEventListener('pointercancel',cancel,true);
 d.off=()=>{window.removeEventListener('pointermove',mv,true);window.removeEventListener('pointerup',up,true);window.removeEventListener('pointercancel',cancel,true);};
}
function moveDrag(state,e){
 const d=state.drag;if(!d||e.pointerId!==d.pid)return;
 if(!d.active){if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<4)return;d.active=true;d.el.classList.add('dragging');state.root.classList.add('layer-dragging');}
 const hit=document.elementFromPoint(e.clientX,e.clientY);
 const other=d.kind==='ind'?(window.grid?.cells()||[]).find(c=>c.widget!==d.w&&!c.widget.isDestroyed&&c.element.contains(hit)&&hit?.closest('.oac-stage')):null;
 if(d.copyTarget?.element!==other?.element)d.copyTarget?.element.classList.remove('indicator-copy-target');
 d.copyTarget=other;
 if(other){other.element.classList.add('indicator-copy-target');state.marker.hidden=true;d.target=null;return;}
 if(!d.w.root.contains(hit)){d.target=null;state.marker.hidden=true;return;}
 const t=d.target=dropTarget(state,d,e.clientY),m=state.marker;
 if(!t){m.hidden=true;return;}
 m.hidden=false;Object.assign(m.style,{left:t.g.x+'px',top:(t.side==='above'?t.g.y-2:t.g.y+t.g.h-1)+'px',width:Math.max(60,t.g.w)+'px'});
}
function endDrag(state,e,cancel){
 const d=state.drag;if(!d||(e&&e.pointerId!==d.pid))return;if(e&&!cancel)moveDrag(state,e);state.drag=null;d.off?.();state.marker.hidden=true;d.el.classList.remove('dragging');state.root.classList.remove('layer-dragging');d.copyTarget?.element.classList.remove('indicator-copy-target');
 try{d.el.releasePointerCapture(d.pid);}catch{}
 if(!d.active)return;state.noClick=performance.now();
 if(!cancel&&d.copyTarget){
  try{const copied=copyIndicator(d.w,d.copyTarget.widget,d.id);const note=document.querySelector('#status');if(copied){window.grid.setActive(d.copyTarget.id,{focus:false});window.desktopUI?.save?.();frame();if(note)note.textContent=l10n('ictl.copied');}else if(note)note.textContent=l10n('ictl.dup');}
  catch(error){const note=document.querySelector('#status');if(note)note.textContent=l10n('ictl.fail',{msg:error.message});}
  return;
 }
 if(cancel||!d.target)return;
 const me=itemOf(state,{id:d.id}),target=itemOf(state,d.target.g);if(!me||!target)return;
 if(placeLayer(d.w,me,target,d.target.side)){state.candleTop=stackOf(d.w,primaryPane(d.w)).at(-1)===SRC;state.stackAt=performance.now();window.desktopUI?.save?.();frame();}
}
const CANDLE_ICON='<svg viewBox="0 0 14 14" width="12" height="12" aria-hidden="true"><path d="M4 1.5v11M10 2.5v9" stroke="currentColor" stroke-width="1.2"/><rect x="2.5" y="4" width="3" height="5" rx=".5" fill="currentColor"/><rect x="8.5" y="5" width="3" height="4" rx=".5" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>';
const DOT_ICON='<svg viewBox="0 0 14 14" width="10" height="12" aria-hidden="true"><circle cx="5" cy="7" r="3.4" fill="currentColor"/></svg>';
const DRAW_ICON='<svg viewBox="0 0 14 14" width="12" height="12" aria-hidden="true"><path d="M2 12l1-3.2L9.6 2.2a1.2 1.2 0 0 1 1.7 0l.5.5a1.2 1.2 0 0 1 0 1.7L5.2 11 2 12z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const EYE_ICON='<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="8" cy="8" r="2" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';
const EYE_OFF_ICON='<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M2.5 13.5l11-11" stroke="currentColor" stroke-width="1.2"/></svg>';
const drawingIds=it=>it.ids.filter(id=>id.startsWith('drawing:'));
function layerVisible(w,it){try{if(it.groupId)return w.objects.get(it.groupId)?.visible!==false;return drawingIds(it).every(id=>w.objects.get(id)?.visible!==false);}catch{return true;}}
// a panel-only (detached) window has no side panel of its own: there the tab opens as its own window, like the app menu does
async function openLayersTab(){
 try{if(window.desktopWindow?.panelOnly){await window.tossDesk?.panelDetach?.('layers');return;}
  const p=document.querySelector('#deskPanel');if(p)p.hidden=false;await window.desk?.selectTab?.('layers');window.drawLayers?.refresh?.();}catch{}
}
function vrowFor(w,state,cell,it){
 let el=state.vrows.get(it.key);
 if(!el){
  el=document.createElement('div');el.className='layer-vrow';el.dataset.layer=it.key;el.tabIndex=0;el.setAttribute('role','group');
  el.innerHTML='<span class="layer-vrow__ico"></span><span class="layer-vrow__name"></span>';
  for(const t of ['mousedown','dblclick','contextmenu','wheel'])el.addEventListener(t,e=>e.stopPropagation(),t==='wheel'?{passive:true}:undefined);
  el.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.button!==0)return;e.preventDefault();window.grid.setActive(cell.id);
   if(!e.target.closest('button'))startDrag(state,w,'v',el.dataset.layer,primaryPane(w),e,el);},true);
  el.addEventListener('pointermove',e=>{e.stopPropagation();moveDrag(state,e);});
  el.addEventListener('pointerup',e=>{e.stopPropagation();endDrag(state,e);});el.addEventListener('pointercancel',e=>endDrag(state,e,true));
  el.addEventListener('click',e=>{e.stopPropagation();if(performance.now()-(state.noClick||0)<300)return;const cur=state.items.get(el.dataset.layer);if(!cur||cur.kind!=='drw')return;
   if(e.target.closest('.layer-vrow__eye')){const on=!layerVisible(w,cur);try{if(cur.groupId)w.objects.setVisible(cur.groupId,on);else for(const id of drawingIds(cur))w.objects.setVisible(id,on);}catch{}window.desktopUI?.save?.();el.dataset.sig='';return;}
   try{w.draw.select(drawingIds(cur).map(id=>id.slice(8)));}catch{}});
  // 3.3.17 (user): double-click a drawing layer row → the "레이어" sub tab opens in the side panel (its drawings stay selected)
  el.addEventListener('dblclick',e=>{e.stopPropagation();const cur=state.items.get(el.dataset.layer);if(!cur||cur.kind!=='drw'||e.target.closest('.layer-vrow__eye'))return;
   openLayersTab();});
  state.root.append(el);state.vrows.set(it.key,el);
 }
 const vis=it.kind!=='drw'||layerVisible(w,it),sig=it.kind+'|'+it.name+'|'+it.ids.length+'|'+vis;
 if(el.dataset.sig!==sig){el.dataset.sig=sig;el.classList.toggle('is-src',it.kind==='src');el.classList.toggle('is-hidden',!vis);
  el.querySelector('.layer-vrow__ico').innerHTML=it.kind==='src'?CANDLE_ICON:DOT_ICON;
  el.querySelector('.layer-vrow__name').textContent=it.kind==='drw'&&it.ids.length>1?it.name+' · '+it.ids.length:it.name;
  el.querySelector('.layer-vrow__eye')?.remove();
  if(it.kind==='drw'){const b=document.createElement('button');b.type='button';b.className='layer-vrow__eye';b.innerHTML=vis?EYE_ICON:EYE_OFF_ICON;b.title=b.ariaLabel=(vis?labels.hide:l10n("ui.a61d568e9d1d"))+' · '+it.name;el.append(b);}
  el.title=(it.kind==='src'?l10n('layers.candlesTip'):it.name+l10n('layers.drawTip'));}
 return el;
}
// legend slots for the candle / drawing rows, then place those rows in them (primary pane only)
function layerRows(w,state,cell,sr){
 const pi=primaryPane(w),pane=w.chart.panes()[pi]?.element,pr=pane?.getBoundingClientRect();
 const legendRows=[...state.geo.values()].filter(g=>g.pane===pi&&state.rows.has(g.id)).sort((a,b)=>a.y-b.y);
 const items=legendRows.length&&pr?.width?layersOf(w,pi):[];
 state.items=new Map(items.filter(it=>it.kind!=='ind').map(it=>[it.key,it]));
 const gaps=new Map(),pending=[],slots=[];let lastInd=null;
 for(const it of items){if(it.kind!=='ind'){pending.push(it);continue;}const id=it.key.slice(10);if(pending.length)gaps.set(id,pending.length);slots.push([id,pending.splice(0)]);lastInd=id;}
 const sig=[...gaps].join(';'),host=w.chart;
 if((host.__pennyLegendGapSig||'')!==sig){host.__pennyLegendGaps=gaps;host.__pennyLegendGapSig=sig;try{host._legendStack?._restackLegends?.();}catch{}}
 const alive=new Set(),geo=new Map(legendRows.map(g=>[g.id,g])),pitch=legendRows[0]?.h||24;
 const put=(it,x,y,h)=>{const el=vrowFor(w,state,cell,it);alive.add(it.key);Object.assign(el.style,{left:x+'px',top:y+'px',height:h+'px'});
  state.geo.set(it.key,{id:it.key,pane:pi,x,y,w:el.offsetWidth||120,h});};
 for(const [id,before] of slots){const g=geo.get(id);if(!g)continue;before.forEach((it,k)=>put(it,g.x,g.y-(before.length-k)*pitch,g.h));}
 const last=lastInd&&geo.get(lastInd);if(last)pending.forEach((it,k)=>put(it,last.x,last.y+(k+1)*pitch,last.h));
 for(const [key,el] of state.vrows)if(!alive.has(key)){el.remove();state.vrows.delete(key);state.geo.delete(key);}
}
export function frame(){
 for(const cell of window.grid?.cells?.()||[]){
  const w=cell.widget;if(!w||w.isDestroyed)continue;
  const stage=w.root.querySelector('.oac-stage');if(!stage)continue;
  let state=attached.get(w);
  if(!state){const root=document.createElement('div');root.className='indicator-controls';stage.append(root);state={root,rows:new Map(),widgets:new Map(),geo:new Map(),vrows:new Map(),items:new Map()};attached.set(w,state);w.chart.on('destroy',()=>root.remove());
   const marker=document.createElement('div');marker.className='layer-drop';marker.hidden=true;
   root.append(marker);state.marker=marker;
  }
  const rows=w.chart.indicatorLegendControls(),alive=new Set(),sr=stage.getBoundingClientRect();
  for(const info of rows){
   const pane=w.chart.panes()[info.paneIndex]?.element,pr=pane?.getBoundingClientRect();if(!pr?.width||!pr.height)continue;
   alive.add(info.instanceId);let row=state.rows.get(info.instanceId);
   if(!markKinds.has(info.instanceId)){const def=w.chart.indicators().find(i=>i.id===info.instanceId);markKinds.set(info.instanceId,isScript(def?.indicatorId)?'square':'star');try{w.chart._legendStack?._restackLegends?.();}catch{}}
   if(!row){
    row=document.createElement('div');row.className='indicator-control-row';row.dataset.indicatorInstance=info.instanceId;row.setAttribute('role','group');row.tabIndex=0;
    row.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.stopPropagation();e.preventDefault();window.grid.setActive(cell.id);for(const r of state.rows.values())r.classList.toggle('selected',r===row);(e.target.closest('button')||row).focus({preventScroll:true});
     if(!e.target.closest('button'))startDrag(state,w,'ind',info.instanceId,info.paneIndex,e,row);},true);
    row.addEventListener('pointermove',e=>{e.stopPropagation();moveDrag(state,e);});
    row.addEventListener('pointerup',e=>endDrag(state,e));row.addEventListener('pointercancel',e=>endDrag(state,e,true));
    row.addEventListener('click',e=>{e.stopPropagation();if(performance.now()-(state.noClick||0)<300)return;const b=e.target.closest('[data-legend-action]');if(b)run(b.dataset.legendAction);});
    const run=action=>{w.chart.runIndicatorLegendAction(info.instanceId,action);window.desktopUI?.save?.();frame();};
    row.addEventListener('dblclick',e=>{e.stopPropagation();if(!e.target.closest('button'))run('settings');});
    row.addEventListener('keydown',e=>{if(e.target!==row)return;if(e.key==='Enter'){e.preventDefault();run('settings');}if(e.key==='Escape'){row.classList.remove('selected');endDrag(state,null,true);}});
    state.root.append(row);state.rows.set(info.instanceId,row);
   }
   row.setAttribute('aria-label',info.title);row.title=info.title+l10n("menus.964eda0100fb")+l10n('layers.dragRow')+l10n('ictl.dragCopy');row.classList.toggle('is-hidden',info.hidden);
   const rx=pr.left-sr.left+info.left,ry=pr.top-sr.top+info.top;
   Object.assign(row.style,{left:rx+'px',top:ry+'px',width:info.width+'px',height:info.height+'px'});
   state.geo.set(info.instanceId,{id:info.instanceId,pane:info.paneIndex,x:rx,y:ry,w:info.width,h:info.height});
   const signature=info.buttons.map(b=>b.action+':'+b.x).join('|')+'|'+info.hidden;
   if(row.dataset.buttons!==signature){row.dataset.buttons=signature;row.replaceChildren();for(const b of info.buttons){const button=document.createElement('button');button.type='button';button.dataset.legendAction=b.action;button.title=button.ariaLabel=(b.action==='hide'&&info.hidden?l10n("ui.a61d568e9d1d"):labels[b.action]||b.action)+' · '+info.title;button.style.left=(b.x-info.left)+'px';button.style.width=b.width+'px';row.append(button);}}
  }
  for(const [id,row]of state.rows)if(!alive.has(id)){row.remove();state.rows.delete(id);state.geo.delete(id);}
  keepCandlesOnTop(w,state);layerRows(w,state,cell,sr);
 }
}
