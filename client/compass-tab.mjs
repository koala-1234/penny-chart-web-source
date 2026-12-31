// Web version of the PC app's compass-tab.mjs: the same tab beside the AI signals. Here the Compass is one of the pages lying over the
// charts (windows.js), which already knows about signing in, its place under the header and the phone layout. windows.js paints the tab.
import {t as l10n} from './i18n.mjs';
export function createCompassTab({slot,leave}){
 const tab=document.createElement('button');tab.type='button';tab.id='openCompass';tab.className='home-tab';tab.textContent=l10n('ui.b3875d6d8ec7');tab.title=l10n('compass.tabOpen');tab.setAttribute('aria-pressed','false');slot.append(tab);
 async function show(page){const r=await window.tossDesk.openCompass(page?{page}:{});if(r?.ok!==false)leave();return r;}   // a visitor who is not signed in is asked first and stays where they are
 tab.onclick=()=>void show();
 return {show,hide(){},place(){},capture(){},get open(){return tab.getAttribute('aria-pressed')==='true';}};
}
