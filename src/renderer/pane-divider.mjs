// Keep the chart engine's pane separators clear across re-layouts and element replacement.
const DARK_BAR={height:'4px',background:'linear-gradient(#2b2b2b 0,#2b2b2b 1px,#555555 1px,#555555 3px,#2b2b2b 3px)',boxShadow:'0 -1px 0 rgba(0,0,0,.55)'};
// 3.2.100: the light (ivory) style gets a warm hairline pair instead of the dark bar
const LIGHT_BAR={height:'4px',background:'linear-gradient(#e3dccf 0,#e3dccf 1px,#d2c8b5 1px,#d2c8b5 3px,#e3dccf 3px)',boxShadow:'0 -1px 0 rgba(60,50,30,.08)'};
function styleDivider(pane){const s=pane._separator?.style;if(!s)return;const boundary=pane.__dividerBoundary,BAR=globalThis.document?.documentElement?.dataset?.style==='light'?LIGHT_BAR:DARK_BAR;
 if(boundary===false)return;
 if(boundary===true&&pane.element?.style.display!=='none'){s.display='';Object.assign(s,BAR);if(pane.element?.style)pane.element.style.borderTopWidth='0px';}
 else if(boundary===undefined&&s.display!=='none')Object.assign(s,BAR);
}
export function patchPaneDividers(chart){
 for(const pane of chart._panes||[]){
  if(pane.__divider||typeof pane.setSeparator!=='function')continue;
  pane.__divider=true;
  const original=pane.setSeparator.bind(pane);
  pane.setSeparator=(color,ratio)=>{const result=original(color,ratio);pane.__dividerBoundary=color!=null;styleDivider(pane);return result;};
 }
 try{chart._layout?._syncSeparators?.();}catch{}
 // The engine can replace a separator or write styles without calling setSeparator.
 for(const pane of chart._panes||[])styleDivider(pane);
}
export function initPaneDividers(){
 if(window.__paneDividers)return;window.__paneDividers=true;
 const tick=(force=false)=>{if(!force&&(window.backgroundRendering?.sleeping||document.hidden))return;for(const c of window.grid?.cells?.()||[]){const w=c.widget;if(!w||w.isDestroyed)continue;try{patchPaneDividers(w.chart);}catch{}}};
 setInterval(()=>tick(),1500);setTimeout(()=>tick(),1200);window.paneDividers={refresh:()=>tick(true)};
}
