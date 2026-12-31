import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
// Saved AI conversations (one per symbol), shown as a list on the left of the AI tab. Stored in localStorage; the AI panel writes, this lists.
const KEY='desktop.ai.history.v1',SIDE_KEY='desktop.ai.side',MAX_CONVERSATIONS=30,WIDE_MIN=700;// below this the list is a drawer over the chat instead of a column beside it
export const readHistory=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');return v&&typeof v==='object'?v:{};}catch{return {};}};
export function writeHistory(all){
 const keep=Object.values(all).sort((a,b)=>b.updated-a.updated).slice(0,MAX_CONVERSATIONS);
 try{localStorage.setItem(KEY,JSON.stringify(Object.fromEntries(keep.map(e=>[e.key,e]))));}catch{/* full or blocked: the open conversation still works in memory */}
 window.dispatchEvent(new Event('ai:history'));
}
const when=t=>new Date(t).toLocaleString(uiLocale(),{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
const firstQuestion=e=>(e.messages.find(m=>String(m.role).includes('ai-user'))?.text||'').replace(/\s+/g,' ').slice(0,50);
// panel: {tab, toggle, openConversation(key), currentKey()}
export function initAiHistory({tab,toggle,openConversation,currentKey}){
 const side=document.createElement('aside');side.className='ai-side';side.setAttribute('aria-label',l10n("ui.42aaef4200ff"));
 side.innerHTML=`<div class="ai-side-head">${l10n("ui.9a7569f26dc2")}</div><ul class="ai-side-list"></ul>`;
 tab.prepend(side);const list=side.querySelector('ul');
 const state={wide:true,narrow:false};try{state.wide=localStorage.getItem(SIDE_KEY)!=='off';}catch{}
 let narrow=false;
 const apply=()=>{const open=narrow?state.narrow:state.wide;tab.classList.toggle('has-side',open&&!narrow);tab.classList.toggle('side-drawer',open&&narrow);side.hidden=!open;toggle.setAttribute('aria-pressed',String(open));};
 new ResizeObserver(()=>{const n=tab.clientWidth>0&&tab.clientWidth<WIDE_MIN;if(n!==narrow){narrow=n;apply();}}).observe(tab);
 function paint(){const all=Object.values(readHistory()).sort((a,b)=>b.updated-a.updated),cur=currentKey();list.replaceChildren();
  if(!all.length){const li=document.createElement('li');li.className='ai-side-empty';li.textContent=l10n("ui.1b5361057796");list.append(li);return;}
  for(const e of all){const li=document.createElement('li');li.classList.toggle('on',e.key===cur);
   const b=document.createElement('button');b.type='button';b.title=e.key+' · '+when(e.updated);const t=document.createElement('span');t.textContent=firstQuestion(e)||e.key;const s=document.createElement('small');s.textContent=e.key+' · '+when(e.updated);b.append(t,s);b.onclick=()=>{openConversation(e.key);if(narrow){state.narrow=false;apply();}};
   const x=document.createElement('button');x.type='button';x.className='ai-side-del';x.textContent='×';x.title=l10n("ui.e7abc1a318f8");x.setAttribute('aria-label',l10n("ui.e7abc1a318f8"));x.onclick=ev=>{ev.stopPropagation();if(e.key===currentKey())return;const a=readHistory();delete a[e.key];writeHistory(a);};
   li.append(b,x);list.append(li);}}
 toggle.onclick=()=>{if(narrow)state.narrow=!state.narrow;else{state.wide=!state.wide;try{localStorage.setItem(SIDE_KEY,state.wide?'on':'off');}catch{}}apply();};
 window.addEventListener('ai:history',paint);window.addEventListener('ai:context',paint);
 apply();paint();
 return {paint};
}
