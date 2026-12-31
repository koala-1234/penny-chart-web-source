import {t as l10n} from "./i18n.mjs";
// 3.2.45: "단축키 바꾸기" from any right-click menu (toolbar icons, drawing tools, indicators). It opens listening: the next key
// (or mouse middle / back / forward button) becomes the shortcut; a key another function used moves here and the box says so.
import {eventChord,rebindShortcut,shortcutWarning,shortcutLabel,shortcutNames,isExtraShortcut} from './shortcut-model.mjs';
const NAMES='penny.shortcut.names';
try{for(const [id,name] of Object.entries(JSON.parse(localStorage.getItem(NAMES)||'{}')))shortcutNames.set(id,name);}catch{}
const remember=(id,name)=>{if(!isExtraShortcut(id)||!name||shortcutNames.get(id)===name)return;shortcutNames.set(id,name);try{localStorage.setItem(NAMES,JSON.stringify(Object.fromEntries(shortcutNames)));}catch{}};
const keysOf=id=>window.appPreferences?.shortcuts?.[id]||[];
// " · Alt+T" after a menu label when the function already has a key
export const keyHint=id=>keysOf(id).length?'  ·  '+keysOf(id).join(' / '):'';
let pop=null;
export function closeShortcutPop(){if(!pop)return;pop.box.remove();for(const [t,fn] of pop.off)pop.doc.removeEventListener(t,fn,true);pop=null;window.iconWindowCapturing=false;}
export function openShortcutPop(id,name,at){
 closeShortcutPop();remember(id,name);
 const doc=at?.ownerDocument||document,win=doc.defaultView||window,point=at?.getBoundingClientRect?(r=>({x:r.left,y:r.bottom}))(at.getBoundingClientRect()):at||{x:win.innerWidth/2-135,y:win.innerHeight/3};
 const box=doc.createElement('div');box.className='shelf-menu shelf-key-editor key-pop';box.setAttribute('role','dialog');box.setAttribute('aria-label',(name||shortcutLabel(id))+l10n("menus.d8b2439ab250"));
 const state={id,name:name||shortcutLabel(id),box,doc,listening:true,note:'',off:[]};pop=state;window.iconWindowCapturing=true;
 const paint=()=>{
  box.replaceChildren();
  const head=doc.createElement('div');head.className='key-pop-head';const title=doc.createElement('strong');title.textContent=l10n("menus.b89cf1718d51")+state.name;
  const x=doc.createElement('button');x.type='button';x.className='key-pop-close';x.textContent='×';x.setAttribute('aria-label',l10n("ui.94b7dba15907"));x.onclick=closeShortcutPop;head.append(title,x);
  const row=doc.createElement('div');row.className='shelf-key-slots';
  const slot=doc.createElement('button');slot.type='button';slot.dataset.keySlot=0;slot.textContent=state.listening?l10n("menus.736c6bb17a55"):keysOf(id).join(' / ')||l10n("menus.dca33c2210eb");
  slot.classList.toggle('capturing',state.listening);slot.classList.toggle('empty',!state.listening&&!keysOf(id).length);slot.onclick=()=>{state.listening=true;window.iconWindowCapturing=true;state.note='';paint();};row.append(slot);
  if(keysOf(id).length){const c=doc.createElement('button');c.type='button';c.dataset.keyClear=0;c.textContent=l10n("ui.bc539fed7842");c.title=l10n("ui.282caca24038");c.onclick=()=>void assign('');row.append(c);}
  const msg=doc.createElement('p');msg.className='hint key-note';msg.textContent=state.note||(state.listening?l10n("menus.11a62b398c45"):keysOf(id).length?'':l10n("menus.a517efaac7cc"));
  box.append(head,row,msg);
 };
 async function assign(key){
  try{
   const before=window.appPreferences.shortcuts,owner=key&&Object.keys(before).find(o=>o!==id&&(before[o]||[]).includes(key));
   const next=key?rebindShortcut(before,id,0,key):rebindShortcut({...before,[id]:[]},id,0,'');
   if(key)next[id]=[key];
   const r=await window.tossDesk.saveAppPreferences({shortcuts:next});if(!r.ok)throw Error(r.error.message);
   window.appPreferences=r.data;window.shortcutsUI?.refreshHints?.();window.shortcutsUI?.refreshBindings?.();window.shelfEditor?.refreshKeys?.();
   state.note=owner?'“'+key+l10n("menus.6edc4fc0bbc2")+shortcutLabel(owner)+l10n("menus.d4d287cd4982")+shortcutLabel(owner)+l10n("menus.62e3ed428058"):key?l10n("menus.012e160f8b79"):l10n("menus.65f5406344d3");
   state.note=[state.note,shortcutWarning(key)].filter(Boolean).join(' ');
  }catch(err){state.note=err.message;}
  state.listening=false;window.iconWindowCapturing=false;if(pop===state)paint();
 }
 const on=(t,fn)=>{doc.addEventListener(t,fn,true);state.off.push([t,fn]);};
 on('keydown',e=>{
  if(!state.listening){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeShortcutPop();}return;}
  e.preventDefault();e.stopImmediatePropagation();if(e.repeat||e.isComposing)return;
  if(e.key==='Escape'&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){state.listening=false;window.iconWindowCapturing=false;state.note='';paint();return;}
  const key=eventChord(e);if(key)void assign(key);
 });
 on('mousedown',e=>{if(state.listening&&[1,3,4].includes(e.button)&&!box.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();const key=eventChord(e);if(key)void assign(key);}});
 on('pointerdown',e=>{if(!box.contains(e.target)&&e.button===0)closeShortcutPop();});
 paint();doc.body.append(box);
 const m=box.getBoundingClientRect();box.style.left=Math.max(6,Math.min(win.innerWidth-m.width-6,point.x+4))+'px';box.style.top=Math.max(6,Math.min(win.innerHeight-m.height-6,point.y+4))+'px';
}
// Drawing tools on the chart's left rail (the tool lists that open from each group, the brush / highlighter buttons, the select
// tool): right-click gives the same "단축키 바꾸기" menu. Group buttons keep their own right-click (it opens the list); pinned
// tools keep theirs (unpin).
const railTool=t=>{
 const row=t.closest?.('.oac-fly__row[data-tool]');if(row)return {id:'draw_'+row.dataset.tool,name:row.querySelector('.oac-fly__name')?.textContent};
 const quick=t.closest?.('[data-quick-drawing]');if(quick)return {id:'draw_'+quick.dataset.quickDrawing,name:quick.getAttribute('aria-label')};
 const select=t.closest?.('.oac-rail__tool:not(.oac-rail__group):not(.oac-rail__fav)');if(select&&select.dataset.tools==='')return {id:'draw_cursor',name:select.getAttribute('aria-label')};
 return null;
};
export async function shortcutMenu(e,id,name){
 e.preventDefault();e.stopPropagation();const {popupMenu}=await import('./popup-menu.mjs'),at={x:e.clientX,y:e.clientY};
 popupMenu(e.target,[{label:l10n("shortcut.change")+keyHint(id),run:()=>openShortcutPop(id,name,at)}],{label:name,at});
}
document.addEventListener('contextmenu',e=>{const hit=railTool(e.target);if(hit&&shortcutLabel(hit.id)!==hit.id)void shortcutMenu(e,hit.id,hit.name||shortcutLabel(hit.id));},true);
