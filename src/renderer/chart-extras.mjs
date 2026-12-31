import {t as l10n} from "./i18n.mjs";
import * as imageDrawings from './image-drawings.mjs';
import * as indicatorControls from './indicator-controls.mjs';
// Toolbar features that work on the chart itself:
//   watermark      symbol name / free text / picture layers on every chart (renderer/watermark.mjs)
//   insertImage    a native drawing pinned to the viewport; chart pan/zoom does not move or resize it
//   layerGroup / layerMerge / layerSplit / layerUngroup   the layer operations of the "레이어" tab as toolbar icons (they act on the drawings selected on the chart)
import {putBlob,getBlob,delBlob,prepare,pickFile} from './image-store.mjs';
import {sync as syncWatermarks,openWatermarkSettings,toggleWatermark,paintShelfButtons,initWatermark} from './watermark.mjs';
import {ICON_PATHS} from './shelf-model.mjs';
import {lookupSymbol} from './universe.mjs';
import {initAiRange} from './ai-range.mjs'; // 3.3.16 AI 구간 분석 (4.0.11: only the button in the AI tab head)
import * as scriptObjects from './script-objects.mjs';
import {makeLayer,mergeLayers,splitSelected,nextLayerName,lockedIn} from './layers-ui.mjs';
const IMG_KEY='desktop.chartImages.v1';
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d;}catch{return d;}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
const widgetOf=c=>{const w=c?.widget;return w&&!w.isDestroyed?w:null;};
const cells=()=>window.grid?.cells?.()||[];
const say=text=>{const s=document.querySelector('#status');if(s)s.textContent=text;};
const symKey=w=>String(w.exchange?.()||'')+':'+w.symbol();

function paintButtons(){
 paintShelfButtons();
}

// Images use the native drawing controller: viewport anchors, selection, handles, layers and history.
const insertImage=imageDrawings.insertImage,removeImage=imageDrawings.removeImage,frame=imageDrawings.frame;

// ---------------------------------------------------------------- layer icons (act on the drawings selected on the chart)
const active=()=>widgetOf(window.grid?.active?.());
const selectionOf=w=>[...(w.draw.selection?.()||[])].map(x=>typeof x==='string'?x:x?.id).filter(Boolean);
const layersTouching=(w,sel)=>w.draw.groups().filter(g=>g.members.some(m=>sel.includes(m)));
const refresh=()=>{window.drawLayers?.refresh?.();window.desktopUI?.save?.();};
function layerAction(id){
 const w=active();if(!w){say(l10n("ui.a522188a1518"));return;}
 const sel=selectionOf(w);
 if(!sel.length){say(l10n("ui.5f52312e283d"));return;}
 if(id==='layerGroup'){makeLayer(w,sel,nextLayerName(w));say(l10n("ui.66996fe395f5")+sel.length+l10n("ui.b0137618c1ba"));}
 else if(id==='layerMerge'){const gs=layersTouching(w,sel);if(gs.length<2){say(l10n("ui.f36ebc26d00c"));return;}mergeLayers(w,gs.map(g=>g.id));say(l10n("menus.59b48c796943")+gs.length+l10n("ui.d6ed9a31eeae"));}
 else if(id==='layerSplit'){const g=layersTouching(w,sel).find(g=>g.members.some(m=>!sel.includes(m)&&w.draw.get(m)));if(!g){say(l10n("ui.6a533d67bfb4"));return;}const r=splitSelected(w,g.id);say(r.ok?l10n("ui.5ec48fa7c467"):r.reason);}
 else if(id==='layerUngroup'){const gs=layersTouching(w,sel);if(!gs.length){say(l10n("ui.fb8173f5b28d"));return;}for(const g of gs)w.draw.removeGroup(g.id,false,{force:lockedIn(w,g.members)});say(l10n("menus.59b48c796943")+gs.length+l10n("ui.cfc12d2b8597"));}
 refresh();
}

// The classic left rail belongs to the chart engine, so the picture / layer icons are added into its control group, just before Undo.
const RAIL_EXTRAS=[['insertImage',l10n("ui.87de71175138"),'image'],['layerGroup',l10n("ui.d7ba4ee99b2c"),'layer-group'],['layerMerge',l10n("ui.8cca0a58b6b6"),'layer-merge'],['layerSplit',l10n("ui.03fe7f2fa35a"),'layer-split'],['layerUngroup',l10n("ui.8dcf04d16e65"),'layer-ungroup']];
function injectRail(){
 for(const c of cells()){
  const w=widgetOf(c);if(!w)continue;const ctl=w.root.querySelector('.oac-rail__ctl');if(!ctl||ctl.querySelector('[data-rail-extra]'))continue;
  const undo=[...ctl.children].find(b=>/undo/i.test(b.getAttribute('aria-label')||b.title||''));
  const sep=document.createElement('div');sep.className='oac-rail__sep';sep.dataset.railExtra='sep';
  const btns=RAIL_EXTRAS.map(([id,label,icon])=>{const b=document.createElement('button');b.type='button';b.className='oac-rail__btn oac-rail__btn--chrome';b.dataset.railExtra=id;b.title=label;b.setAttribute('aria-label',label);
   b.innerHTML='<span class="oac-glyph oac-glyph--chrome" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+(ICON_PATHS[icon]||'')+'"/></svg></span>';
   b.onclick=()=>window.chartExtras.run(id,b);return b;});
  for(const el of [sep,...btns])undo?ctl.insertBefore(el,undo):ctl.append(el);
 }
}
// TradingAgents (multi-agent analysis window) starts on the active chart's symbol
function openTradingAgents(){const w=widgetOf(window.grid?.active?.())||widgetOf(cells()[0]),symbol=String(w?.symbol?.()||''),e=symbol?lookupSymbol(symbol):null;return window.tossDesk?.openTradingAgents?.({symbol,name:e?.name&&e.name!==symbol?e.name:''});}
const ACTIONS=new Set(['tradingAgents','compareSymbol','watermark','mobileSync','insertImage','layerGroup','layerMerge','layerSplit','layerUngroup']);
export function initChartExtras(){
 if(window.chartExtras)return window.chartExtras;
 imageDrawings.initImageDrawings();initAiRange();
 setInterval(()=>{if(document.hidden)return;syncWatermarks();paintButtons();injectRail();},1000);
 let raf=0;const loop=()=>{raf=requestAnimationFrame(loop);if(document.hidden||window.backgroundRendering?.sleeping)return;try{frame(false);scriptObjects.frame();indicatorControls.frame();}catch{}};loop();
 // dropping a picture file on a chart places it there
 document.addEventListener('dragover',e=>{if(e.dataTransfer?.types?.includes('Files')&&e.target.closest?.('.oac-chart'))e.preventDefault();});
 document.addEventListener('drop',e=>{const f=[...(e.dataTransfer?.files||[])].find(f=>f.type.startsWith('image/'));const box=e.target.closest?.('.oac-chart');if(!f||!box)return;e.preventDefault();const r=box.getBoundingClientRect();const cell=cells().find(c=>c.element.contains(box));if(cell)window.grid.setActive(cell.id);void insertImage({file:f,x:e.clientX-r.left,y:e.clientY-r.top});});
 window.chartExtras={has:id=>ACTIONS.has(id),openWatermarkSettings,run:(id,anchor,e)=>{if(id==='tradingAgents')return openTradingAgents();if(id==='compareSymbol')return window.symbolSearch?.open('',{purpose:'compare',anchor:anchor instanceof Element?anchor:e?.currentTarget||null});if(id==='watermark')return toggleWatermark();if(id==='mobileSync')return window.pennyMobileSync?.open();if(id==='insertImage')return insertImage();return layerAction(id);},insertImage,removeImage,items:imageDrawings.items,syncWatermarks};
 initWatermark();paintButtons();return window.chartExtras;
}
