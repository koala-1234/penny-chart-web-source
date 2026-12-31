import {t as l10n} from "./i18n.mjs";
// Top-row button that opens / closes the right-hand panel (sub tabs). It sits next to the "···" menu so it is always visible.
import {iconize} from './icons.mjs';
export function initPanelToggle(){
 const host=document.querySelector('#deskButtons'),panel=document.querySelector('#deskPanel'),more=document.querySelector('#openSystemMenu');
 if(!host||!panel)return null;
 const b=document.createElement('button');b.id='togglePanel';b.type='button';b.dataset.icon='panel';b.dataset.region='panel-toggle';
 const paint=()=>{const open=!panel.hidden;b.setAttribute('aria-pressed',String(open));b.title=open?l10n("ui.9ab895dc5960"):l10n("ui.68df5b01e5b5");b.setAttribute('aria-label',b.title);};
 b.onclick=()=>document.querySelector('#openDesk')?.click();
 host.insertBefore(b,more||null);iconize(host);paint();
 new MutationObserver(paint).observe(panel,{attributes:true,attributeFilter:['hidden']});
 return {paint};
}
