import {t as l10n} from "./i18n.mjs";
import {initScreenSimplify} from './screen-simplify.mjs';
import {initScreenRecord} from './screen-record.mjs';
import {initHeaderButton as initDisplayStyleButton} from './display-style.mjs';
export function initWindowHeader(){
 const panel=!!window.desktopWindow?.panelOnly||location.pathname.endsWith('tool-panel.html');let head=document.querySelector('#workspaceHeader');if(panel){head=document.createElement('header');head.id='windowUtilityHeader';document.body.prepend(head);}initScreenRecord();   // also in tool and backtest windows, whose camera menu offers it too
 if(!head)return;const camera=document.createElement('button');camera.id='headerCamera';camera.type='button';camera.title=l10n("ui.632077b43425");camera.setAttribute('aria-label',camera.title);camera.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/></svg>';const mode=()=>localStorage.getItem('desktop.camera.mode')==='copy'?'copy':'save';
 const paint=()=>{if(window.screenRecord?.recording)return;camera.title=(mode()==='copy'?l10n("menus.7e190c06e321"):l10n("menus.352de78e9cfd"))+' · '+l10n('camera.scope.'+(window.chartCapture?.scope||'chart'));camera.setAttribute('aria-label',camera.title);};
 // while recording the icon is the stop button (red, with the time); otherwise it takes the picture in the chosen mode
 camera.onclick=e=>{if(window.screenRecord?.recording)return window.screenRecord.stop();window.chartCapture?.[mode()](e);};
 camera.oncontextmenu=e=>{e.preventDefault();document.querySelector('#cameraModeMenu')?.remove();const menu=document.createElement('div');menu.id='cameraModeMenu';menu.setAttribute('role','menu');
  for(const [m,label] of [['copy',l10n("ui.c751699257f7")],['save',l10n("menus.f3a659c795f5")]]){const b=document.createElement('button');b.textContent=(mode()===m?'✓ ':'')+label;b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(mode()===m));b.onclick=()=>{localStorage.setItem('desktop.camera.mode',m);paint();menu.remove();};menu.append(b);}
  const sep=()=>{const d=document.createElement('div');d.className='camera-menu-sep';d.setAttribute('role','separator');menu.append(d);};sep();
  // capture range, shared by pictures and recordings (remembered)
  const head=document.createElement('div');head.className='camera-menu-label';head.textContent=l10n('camera.scope');menu.append(head);
  for(const sc of ['chart','window']){const cur=window.chartCapture?.scope||'chart',b=document.createElement('button');b.textContent=(cur===sc?'✓ ':'')+l10n('camera.scope.'+sc);b.title=l10n('camera.scopeHint.'+sc);b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(cur===sc));b.onclick=()=>{window.chartCapture?.setScope(sc);paint();menu.remove();};menu.append(b);}
  sep();
  const on=!!window.screenRecord?.recording,rec=document.createElement('button');rec.className='camera-menu-record'+(on?' recording':'');rec.setAttribute('role','menuitem');rec.textContent=on?l10n('record.stop'):l10n('record.start');rec.title=l10n('record.startHintScope');rec.onclick=ev=>{menu.remove();window.screenRecord?.toggle(ev);};menu.append(rec);
  document.body.append(menu);menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,e.clientX))+'px';menu.style.top=Math.min(innerHeight-menu.offsetHeight-8,e.clientY)+'px';const dismiss=ev=>{if(!menu.contains(ev.target)){menu.remove();document.removeEventListener('pointerdown',dismiss);}};document.addEventListener('pointerdown',dismiss);};
 window.addEventListener('camera:mode',paint);window.addEventListener('storage',paint);paint();head.append(camera);
 initScreenSimplify(head);if(!panel)initDisplayStyleButton(head,l10n('displayStyle.button'),l10n('displayStyle.title'))?.remove();   // 3.2.87: no top-bar button (opened from the options tab or the toolbar)initScreenRecord();
}
