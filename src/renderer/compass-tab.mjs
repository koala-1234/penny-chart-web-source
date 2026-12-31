// 4.2.0 (user): the Market Compass as a tab beside the AI signals, in the main window. It is the page of the separate window in an iframe
// (embed-bridge.mjs lends it this window's API), built on first use and kept, so coming back is instant.
import {t as l10n} from './i18n.mjs';
export function createCompassTab({slot,place,behind,leave,onState}){
 const tab=document.createElement('button');tab.type='button';tab.id='openCompass';tab.className='home-tab';tab.textContent=l10n('ui.b3875d6d8ec7');tab.title=l10n('compass.tabOpen');tab.setAttribute('aria-pressed','false');slot.append(tab);
 const root=document.createElement('main');root.id='compassView';root.className='home-view compass-view';root.hidden=true;root.setAttribute('aria-label',l10n('ui.b3875d6d8ec7'));document.body.append(root);
 let frame=null;
 function show(page){
  leave();place(root);root.hidden=false;document.body.classList.add('home-open');for(const e of behind())e.inert=true;tab.setAttribute('aria-pressed','true');onState('compass');
  if(!frame){frame=document.createElement('iframe');frame.title=l10n('ui.b3875d6d8ec7');frame.src='compass-window.html'+(page?'?page='+encodeURIComponent(page):'');root.append(frame);}
  else if(page){const w=frame.contentWindow;if(w?.setCompassPage)w.setCompassPage(page);else if(w)w.__compassPage=page;}
  frame.focus();
 }
 function hide(){if(root.hidden)return;root.hidden=true;document.body.classList.remove('home-open');for(const e of behind())e.inert=false;tab.setAttribute('aria-pressed','false');onState('chart');}
 // a picture is taken past the window edge, which only the page itself can do: while it is taken the frame is as tall as its content
 function capture(height){document.documentElement.classList.toggle('compass-capturing',height>0);if(frame)frame.style.height=height>0?height+'px':'';}
 tab.onclick=()=>show();
 return {show,hide,capture,place:()=>place(root),get open(){return !root.hidden;},get frame(){return frame;}};
}
