import {t as l10n,uiLocale} from "./i18n.mjs";
import {popupMenu} from './popup-menu.mjs';
// TradingView-style thin watch list. Right-click on empty list space: row height and visible columns (per viewer, remembered).
// 3.2.9: text size in three steps (작게 · 보통 · 크게), also from the 가 button in the heading; the list is scaled as a whole.
const KEY='desk.watchLook.v1',DEFAULT={density:'compact',change:true,percent:true,font:'m'};
const FONTS=[['s',l10n('watch.font.s')],['m',l10n('watch.font.m')],['l',l10n('watch.font.l')]];
const DENSITY=[['compact',l10n("ui.7823c3de4277")],['normal',l10n("ui.2179da2cffa2")],['roomy',l10n("ui.c9ce17f78d37")]];
const read=()=>{try{return {...DEFAULT,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch{return {...DEFAULT};}};
export function initWatchDensity(){
 const tab=document.querySelector('#watchTab');if(!tab)return null;
 let look=read();
 const paint=()=>{tab.dataset.density=DENSITY.some(d=>d[0]===look.density)?look.density:'compact';tab.classList.toggle('hide-change',!look.change);tab.classList.toggle('hide-percent',!look.percent);tab.dataset.font=FONTS.some(f=>f[0]===look.font)?look.font:'m';};
 const save=patch=>{look={...look,...patch};try{localStorage.setItem(KEY,JSON.stringify(look));}catch{}paint();};
 tab.addEventListener('contextmenu',e=>{
  if(e.target.closest('.watch-row,button,select,input,textarea,.color-tag,#symbolDetails'))return;
  e.preventDefault();
  popupMenu(null,[...DENSITY.map(([id,label])=>({label:l10n("ui.65e727e55a5a")+label,check:look.density===id,run:()=>save({density:id})})),{sep:true},
   {label:l10n("ui.3b6ef5393c29"),check:look.change,run:()=>save({change:!look.change})},{label:l10n("ui.2b3bf969d1df"),check:look.percent,run:()=>save({percent:!look.percent})},{sep:true},
   ...fontItems(),{sep:true},
   {label:l10n("ui.856832edcaae"),run:()=>save({...DEFAULT})}],{label:l10n("ui.97f46a6656be"),at:{x:e.clientX,y:e.clientY}});
 });
 function fontItems(){return FONTS.map(([id,label])=>({label:l10n('watch.font')+' · '+label,check:look.font===id,run:()=>save({font:id})}));}
 const manage=tab.querySelector('#watchManage');if(manage&&!tab.querySelector('#watchFont')){const b=document.createElement('button');b.id='watchFont';b.type='button';b.textContent=uiLocale().startsWith('ko')?'가':'Aa';b.title=l10n('watch.font');b.setAttribute('aria-label',l10n('watch.font'));
  b.onclick=()=>{const r=b.getBoundingClientRect();popupMenu(null,fontItems(),{label:l10n('watch.font'),at:{x:r.left,y:r.bottom+4}});};manage.before(b);}
 paint();return {get look(){return {...look};},save};
}
