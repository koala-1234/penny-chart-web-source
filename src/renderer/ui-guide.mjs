import {t as l10n} from "./i18n.mjs";
// Interactive help for AI tools: open a screen part, point at it, explain it. Targets are the data-region names (see UI_TERMS_KO.md).
const SIDE=['watch','order','macro','ai','news','account','verdict','insight'];
const OPTION_TABS=['connections','models','presets','orders','chart','data','shortcuts','system','security','preferences','presentation','toolbars','subtabs','extensions','about'];
export function listUiTargets(){
 const regions=[...new Set([...document.querySelectorAll('[data-region]')].map(e=>e.dataset.region))].sort();
 return {regions,open:['toolbar-editor','toolbar-editor:top','toolbar-editor:left','toolbar-editor:right','screener',...SIDE.map(t=>'side:'+t),...OPTION_TABS.map(t=>'options:'+t)],notes:l10n("ui.fe83f99496eb")};
}
export async function openUi(target){
 const t=String(target||'');
 if(t.startsWith('toolbar-editor')){await window.shelfEditor.open(t.split(':')[1]||'top');return {opened:t};}
 if(t==='screener'){document.querySelector('#openScreener')?.click();return {opened:t};}
 if(t.startsWith('side:')){const id=t.slice(5);if(!SIDE.includes(id))throw Error(l10n("ui.9eab5ebdc0fe")+id);await window.desk.selectTab(id);return {opened:t};}
 if(t.startsWith('options:')){const id=t.slice(8);if(!OPTION_TABS.includes(id))throw Error(l10n("ui.00a68c0bed1d")+id);window.optionsTabs.open(id);return {opened:t};}
 throw Error(l10n("ui.0c72111b3102"));
}
function elementFor(target){
 const t=String(target||'');
 if(t.startsWith('options:'))return document.querySelector('#optionsDialog .options-content')||document.querySelector('#optionsDialog');
 if(t.startsWith('side:'))return document.querySelector('#deskPanel');
 if(t.startsWith('toolbar-editor'))return document.querySelector('#shelfEditorWindow');
 return document.querySelector('[data-region="'+CSS.escape(t)+'"]');
}
let timer,bubble;
export function clearHighlight(){clearTimeout(timer);document.querySelectorAll('.ai-highlight').forEach(e=>e.classList.remove('ai-highlight'));bubble?.remove();bubble=null;}
export function highlightUi(target,message='',seconds=4){
 const el=elementFor(target);if(!el)throw Error(l10n("ui.810dfaa3ae83")+target+l10n("ui.b3131567c355"));
 clearHighlight();el.scrollIntoView?.({block:'nearest',inline:'nearest'});el.classList.add('ai-highlight');
 const text=String(message||'').slice(0,200);
 if(text){bubble=document.createElement('div');bubble.className='ai-tooltip';bubble.setAttribute('role','status');bubble.textContent=text;document.body.append(bubble);const r=el.getBoundingClientRect(),m=bubble.getBoundingClientRect();bubble.style.left=Math.max(6,Math.min(innerWidth-m.width-6,r.left))+'px';bubble.style.top=Math.max(6,Math.min(innerHeight-m.height-6,r.bottom+8))+'px';}
 timer=setTimeout(clearHighlight,Math.min(15,Math.max(1,Number(seconds)||4))*1000);
 return {highlighted:target,visible:el.getBoundingClientRect().width>0};
}
