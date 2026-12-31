import {t as l10n} from "./i18n.mjs";
// Indicator picker option: apply a newly added indicator to the selected chart only, or to every chart in the visible layout.
// (Charts in another window / on another monitor are not touched; do that there.)
import {attachScriptDrop} from './script-drop.mjs';
import {placeIndicatorBelow} from './indicator-transfer.mjs';
import {polishIndicatorSettings} from './indicator-settings-polish.mjs';
import {showIndicatorSource,noteSettingsTarget,addSourceButton} from './indicator-source.mjs';
import {toggleAlert} from './ma-alerts.mjs';
const KEY='desk.indicatorScope';
try{localStorage.removeItem(KEY);}catch{/* storage blocked */}
export const scopeAll=()=>false;
const setScope=all=>{try{localStorage.setItem(KEY,all?'all':'one');}catch{}};
let syncing=false;
// Only a real click / key press in the picker spreads the indicator; scripted adds (AI tools, restore) never do.
const userInitiated=()=>{const e=window.event;return !!e&&e.isTrusted===true;};
export function hookIndicators(widget){
 attachScriptDrop(widget);
 const chart=widget?.chart;if(!chart||chart.__scopeHooked||typeof chart.addIndicator!=='function')return;chart.__scopeHooked=true;
 // The legend's gear icon only emits "indicatorSettings"; nothing in this build opens the settings dialog for it, so do it here.
 // 3.2.13: the legend's </> button → the indicator's code in the 코드 tab; the settings window learns which indicator it is for
 try{chart.on('indicatorSource',e=>{const ind=chart.indicators?.().find(i=>i.id===e?.instanceId);void showIndicatorSource(e?.indicatorId,ind?.name||'');});}catch{/* older engine */}
 if(typeof widget._openDialog==='function'&&!widget.__sourceHook){widget.__sourceHook=true;const openDialog=widget._openDialog;widget._openDialog=function(kind,t,...a){if(kind==='indicatorSettings'){const ind=chart.indicators?.().find(i=>i.id===t?.dataset?.instanceId);noteSettingsTarget(ind?{indicatorId:ind.indicatorId,name:ind.name}:null);}return openDialog.call(this,kind,t,...a);};}
 // 3.2.55: the legend's bell switches all of the indicator's alarms on / off (ma-alerts.mjs); none chosen yet → its settings window
 try{chart.on('indicatorAlert',e=>{const id=e?.instanceId,study=chart.indicators?.().find(i=>i.id===id);if(!study)return;toggleAlert(widget,study,()=>{if(typeof widget._openDialog!=='function')return;const t=document.createElement('button');t.dataset.instanceId=id;widget._openDialog('indicatorSettings',t);});});}catch{/* older engine */}
 try{chart.on('indicatorSettings',e=>{const id=e?.instanceId;if(!id||typeof widget._openDialog!=='function')return;const t=document.createElement('button');t.dataset.instanceId=id;widget._openDialog('indicatorSettings',t);});}catch{/* older engine */}
 // Indicators always read the real OHLC. On a Heikin Ashi chart the engine would otherwise feed them the smoothed candles;
 // 'underlying' falls back to the normal bars when no transform is on, so it is safe to set on every study.
 const realBars=()=>{for(const study of chart.indicators())if(study.barSource?.()==='chart')try{study.setBarSource('underlying');}catch{/* older engine */}};
 realBars();chart.on('objects:change',realBars);
 const original=chart.addIndicator.bind(chart);
 chart.addIndicator=(...args)=>{
  const added=original(...args);
  placeIndicatorBelow(widget,added);
  if(!syncing&&scopeAll()&&userInitiated()){syncing=true;try{for(const cell of window.grid?.cells?.()||[]){const other=cell.widget;if(!other||other===widget||other.isDestroyed)continue;try{other.chart.addIndicator(args[0]);}catch{}}}finally{syncing=false;}}
  return added;
 };
}
function decorate(dialog){
 for(const x of dialog.querySelectorAll('.pick-scope'))x.remove();   // option removed
 return;
 const count=window.grid?.cells?.().length||1,row=document.createElement('label');row.className='pick-scope';row.title=l10n("ui.e899a52abc09");
 const box=document.createElement('input');box.type='checkbox';box.checked=scopeAll();box.setAttribute('aria-label',l10n("ui.293c8f2d0aac"));box.onchange=()=>setScope(box.checked);
 const text=document.createElement('span');text.textContent=count>1?l10n("ui.62f834205baa")+count+l10n("ui.598ed2825002"):l10n("ui.c28e7ab03401");row.append(box,text);
 dialog.append(row);
}
// The chart engine's dialogs (indicator picker etc.) live inside the chart pane, which clips them. If one ends up partly outside
// the pane (dragged, or the pane was resized / the window moved between monitors), slide it back inside.
function keepInPane(panel){
 polishIndicatorSettings(panel);if(panel.matches?.('.oac-indset'))addSourceButton(panel);
 if(panel.__keepInPane||panel.__pop)return;panel.__keepInPane=true;const paneOf=()=>panel.closest('.oac-widget')||panel.parentElement;let pane=paneOf();
 let dx=0,dy=0,busy=false;
 const fit=()=>{if(!panel.isConnected||busy||panel.ownerDocument!==document)return;pane=paneOf();if(!pane)return;busy=true;panel.style.translate='';const r=panel.getBoundingClientRect(),p=pane.getBoundingClientRect();
  const m=4,nx=Math.min(0,p.right-m-r.right)+Math.max(0,p.left+m-r.left),ny=Math.min(0,p.bottom-m-r.bottom)+Math.max(0,p.top+m-r.top);
  dx=nx;dy=ny;panel.style.translate=dx||dy?dx+'px '+dy+'px':'';busy=false;};
 requestAnimationFrame(fit);setTimeout(fit,150);
 const ro=new ResizeObserver(()=>requestAnimationFrame(fit));if(pane)ro.observe(pane);ro.observe(panel);
 panel.addEventListener('pointerup',()=>requestAnimationFrame(fit),true);
}
export function initIndicatorScope(){
 new MutationObserver(list=>{for(const m of list)for(const n of m.addedNodes)if(n.nodeType===1){const d=n.matches?.('.oac-pick')?n:n.querySelector?.('.oac-pick');if(d)decorate(d);for(const p of n.matches?.('.oac-dialog')?[n]:n.querySelectorAll?.('.oac-dialog')||[])keepInPane(p);}}).observe(document.body,{childList:true,subtree:true});
 window.indicatorScope={all:scopeAll,set:setScope,hook:hookIndicators};
}
