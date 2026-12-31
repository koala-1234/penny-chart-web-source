import {t as l10n} from "./i18n.mjs";
// The engine keeps its menu inside its own chart, so in a small chart of a grid it opened away from the mouse. The chart menu opens
// at the mouse and only has to stay inside the app window (moved up/left to fit, scrolled when it is taller than the window).
let mouse=null;
function place(menu){
 if(!menu.isConnected)return;const limitY=innerHeight-4,r0=menu.getBoundingClientRect();if(!r0.width)return;
 if(!menu._at)menu._at=mouse&&performance.now()-mouse.t<1500?{x:mouse.x,y:mouse.y}:{x:r0.left,y:r0.top};   // opened from the keyboard: where the engine put it
 menu.style.position='fixed';menu.style.right='auto';menu.style.bottom='auto';menu.style.zIndex='16000';
 if(menu.scrollHeight>limitY-4){menu.style.maxHeight=(limitY-4)+'px';menu.style.overflowY='auto';}
 const r=menu.getBoundingClientRect();menu.style.left=Math.max(4,Math.min(menu._at.x,innerWidth-4-r.width))+'px';menu.style.top=Math.max(4,Math.min(menu._at.y,limitY-r.height))+'px';
}
export function initContextReset(){
 document.addEventListener('contextmenu',e=>{mouse={x:e.clientX,y:e.clientY,t:performance.now()};},true);
 const observer=new MutationObserver(()=>{
  for(const menu of document.querySelectorAll('.oac-ctx')){
   requestAnimationFrame(()=>place(menu));
   if(menu.querySelector('[data-desktop-reset]'))continue;
   const b=document.createElement('button');b.type='button';b.className='oac-ctx__row';b.setAttribute('role','menuitem');b.dataset.desktopReset='true';b.textContent=l10n("ui.364dd7862af2");
   b.textContent=l10n("ui.f600e8c155e3");
   b.onclick=()=>{window.resetChartView(false);window.widget?.context.overlays.closeAll();};
   const fit=document.createElement('button');fit.type='button';fit.className='oac-ctx__row';fit.setAttribute('role','menuitem');fit.dataset.desktopFit='true';fit.textContent=l10n("ui.ab7d00fd38ac");fit.onclick=()=>{window.fitChartView(false);window.widget?.context.overlays.closeAll();};menu.prepend(b,fit);
   const agents=document.createElement('button');agents.type='button';agents.className='oac-ctx__row';agents.setAttribute('role','menuitem');agents.dataset.desktopAgents='true';agents.textContent=l10n('symbolMenu.tradingAgents');agents.onclick=()=>{window.widget?.context.overlays.closeAll();void window.chartExtras?.run('tradingAgents');};fit.after(agents);
  }
 });observer.observe(document.body,{childList:true,subtree:true});
}
