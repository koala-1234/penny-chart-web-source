// The top panel (commandRow), separate from the window header.
import {t as l10n} from './i18n.mjs';
// 3.2.87: an icon toggle. Sun = 정규장 only, moon = 비정규장 포함; the words stay in the tooltip and aria-label.
const SUN='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const MOON='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>';
export function paintSessionSwitch(mode,busy=false){
 const b=document.getElementById('sessionPanelSwitch');if(!b)return;
 const on=mode!=='regular';b.setAttribute('aria-pressed',String(on));b.disabled=busy;
 b.querySelector('.session-switch-state').innerHTML=on?MOON:SUN;
 b.title=on?l10n('ss.onTip'):l10n('ss.offTip');
 b.setAttribute('aria-label',on?l10n('ss.on'):l10n('ss.off'));
}
export function initSessionSwitch({getMode,setMode}){
 const panel=document.getElementById('commandRow');if(!panel||document.getElementById('sessionPanelSwitch'))return;
 const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./session-switch.css',import.meta.url).href;document.head.append(link);
 const control=document.createElement('div');control.className='session-panel-control';
 control.innerHTML='<button id="sessionPanelSwitch" type="button" aria-pressed="false"><span class="session-switch-state"></span></button>';
 const host=document.getElementById('deskButtons')||panel;
 host.insertBefore(control,host.querySelector('#openScript')||host.querySelector('#fixedTradeMarks')||host.firstChild);
 control.querySelector('button').onclick=()=>setMode(getMode()==='regular'?'all':'regular');
 paintSessionSwitch(getMode());
}
