import {t as l10n} from "./i18n.mjs";
import {SHELF_ACTIONS,SIDES,CUSTOM_ICONS,actionIcon} from './shelf-model.mjs';
import {defaultShelves} from './shelf-defaults.mjs';import {deleteFolder,folderName} from './shelf-folder.mjs';
import {SHORTCUTS,eventChord,validateBindings,rebindShortcut,shortcutWarning} from './shortcut-model.mjs';
import {MIME,beginDrag,isShelfDrag,showGhost,takeGhostBefore,clearGhost} from './shelf-drag.mjs';
import {applyStyle,openStyleEditor} from './shelf-style.mjs';

import {iconHtml} from './icons.mjs';
import {defaultCell,cellLabel,openCellEditor,cellForm,CELL_ACTIONS} from './text-cells.mjs';
import {indicatorsSection} from './presentation-ui.mjs';
import {dragInfo} from './shelf-drag.mjs';
export {actionIcon} from './shelf-model.mjs';
export const QUICK_ACTIONS=SHELF_ACTIONS;
const MAX=64,ALL_ON=()=>({top:true,left:true,right:true,head:true,bottom:true}),ALL_OFF=()=>({top:false,left:false,right:false,head:false,bottom:false}),REPEATABLE='textCell',repeats=a=>a==='textCell'||a==='separator'||a==='folder';
const shortLabel=a=>a.label.replace(/^[^·(]*· /,'');
const keysOf=id=>window.appPreferences?.shortcuts?.[id]||[];
// Text-style icons (1m, D, 1Y …) already say what they are; skip the duplicate caption.
const bare=id=>/^(interval_(?!1mo)|range_)/.test(id);
// Shortcut capture shares this window with the icon editor. Registered at import time so it runs before the chart's own keymap.
let capturing=null,onAssign=()=>{};
document.addEventListener('keydown',e=>{if(!capturing)return;e.preventDefault();e.stopImmediatePropagation();if(e.repeat||e.isComposing)return;if(e.key==='Escape'&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){onAssign(null);return;}const key=eventChord(e);if(!key){onAssign(undefined,l10n("menus.c533b0853236"));return;}onAssign(key);},true);
document.addEventListener('mousedown',e=>{if(!capturing||![1,3,4].includes(e.button))return;e.preventDefault();e.stopImmediatePropagation();const key=eventChord(e);if(key)onAssign(key);},true);
// Undo / redo work from anywhere while the editor is open (not only when focus is inside it); registered at import time so it runs before the chart's own Ctrl+Z.
const hooks={undo:()=>{},redo:()=>{},copy:()=>{},paste:()=>{},isOpen:()=>false};
document.addEventListener('keydown',e=>{if(!hooks.isOpen()||capturing||!(e.ctrlKey||e.metaKey)||e.altKey)return;const k=e.code==='KeyZ'?'z':e.code==='KeyY'?'y':e.key.toLowerCase();if(k!=='z'&&k!=='y'&&k!=='c'&&k!=='v')return;const t=e.target;if(t?.tagName==='TEXTAREA'||(t?.tagName==='INPUT'&&!['checkbox','radio','button'].includes(t.type))||t?.isContentEditable)return;if((k==='c'||k==='v')&&String(getSelection?.()||''))return;e.preventDefault();e.stopImmediatePropagation();if(k==='c'){hooks.copy();return;}if(k==='v'){hooks.paste();return;}if(k==='y'||e.shiftKey)hooks.redo();else hooks.undo();},true);
// "종합 패널 설정": a floating, non-modal editor inside the main window. Drag icons onto the real toolbars (or the cards below); every change auto-saves.
export function initQuickActionOptions(panel){
 // The editor lives in the options page, including its existing save/undo controls.
 const win=document.createElement('section');win.id='shelfEditorWindow';win.className='shelf-editor-window shelf-settings shelf-options-editor';win.hidden=true;win.setAttribute('role','region');win.tabIndex=-1;win.setAttribute('aria-label',l10n("ui.6ba26e279407"));
 win.innerHTML=`<header class="shelf-win-head"><strong>${l10n("ui.6ba26e279407")}</strong><span class="hint">${l10n("ui.a225092a41a9")}</span><button type="button" class="shelf-win-close" aria-label="${l10n("ui.94b7dba15907")}">×</button></header>`
  +`<div class="shelf-win-body"><div class="shelf-pane shelf-pane-left"><div class="shelf-pane-title">${l10n("ui.74a983c9bd74")} <small>${l10n("ui.8961f6b0a089")}</small></div><div class="shelf-editor-layout"></div><p class="hint shelf-top-off" hidden>${l10n("ui.fe1a0a86e9f2")}</p>`
  +'<div class="shelf-selection-editor" hidden></div></div><div class="shelf-pane shelf-pane-right">'
  +`<div class="shelf-catalog-head"><h4>${l10n("ui.ba81bbf74cbb")}</h4><label>${l10n("ui.9ea080866341")} <select class="shelf-target" aria-label="${l10n("ui.0b7a8e668b94")}"></select></label><input type="search" class="quick-search" placeholder="${l10n("ui.3347f9b6d47e")}" aria-label="${l10n("ui.61be2ed4f5b9")}"><label class="shelf-filter"><input type="checkbox" class="flt-toolbar"> ${l10n("ui.7b306c455c03")}</label><label class="shelf-filter"><input type="checkbox" class="flt-keys"> ${l10n("ui.1c51108b72b8")}</label><label class="shelf-filter" title="${l10n("ui.97b62754e3c2")}"><input type="checkbox" class="flt-label"> ${l10n("ui.55a29b8b05df")}</label><span class="shelf-count" role="status"></span></div><div class="quick-catalog"></div></div></div>`
  +`<footer class="shelf-editor-footer"><button type="button" class="shelf-undo" disabled>${l10n("ui.8bd9b45e7ac9")}</button><button type="button" class="shelf-redo" disabled>${l10n("ui.689760632f74")}</button><button type="button" class="shelf-defaults">${l10n("ui.1eabda583913")}</button><button type="button" class="shelf-open-shortcuts" title="${l10n("ui.df9c7eb0c6f1")}">${l10n("ui.04be4a47e210")}</button><span class="quick-result" role="status"></span></footer>`;
 panel.append(win);
 const $=s=>win.querySelector(s),target=$('.shelf-target');for(const [side,label]of Object.entries(SIDES))target.add(new Option(label,side));target.value='top';
 let shelves={left:[],top:[],right:[]},visible=ALL_ON(),selected=null,keyAction=null,activeSide='left',history=[],future=[],labels=ALL_OFF(),classic=true,labelMode=false,keyPop=null,timer=0,saving=Promise.resolve(),ready=false,opener=null;
 const note=text=>$('.quick-result').textContent=text,payload=e=>{try{return JSON.parse(e.dataTransfer.getData(MIME));}catch{return null;}},isDrag=isShelfDrag;
 const find=uid=>{for(const side of Object.keys(SIDES)){const index=shelves[side].findIndex(e=>e.uid===uid);if(index>=0)return {side,index,entry:shelves[side][index]};}};
 function save(){clearTimeout(timer);timer=0;saving=saving.then(async()=>{try{const latest=await window.tossDesk.presentationGet();if(!latest.ok){note(latest.error.message);return;}const r=await window.tossDesk.presentationSave({chrome:{...latest.data.chrome,shelves:structuredClone(shelves),shelfVisible:{...visible},shelfLabels:{...labels},leftClassic:classic}});note(r.ok?l10n("ui.cdf1c4df72d7"):r.error.message);}catch(e){note(l10n("menus.1c93b1b04454")+e.message);}});return saving;}
 const schedule=()=>{clearTimeout(timer);note(l10n("menus.9f678504e8e3"));timer=setTimeout(save,180);};
 const flush=()=>timer?save():saving;
 // No-op edits (full shelf, stale uid) leave no undo entry and trigger no save.
 function mutate(fn){if(!ready){note(l10n("menus.5c57cd349cf7"));return;}const prev=structuredClone({shelves,visible,labels}),key=JSON.stringify(prev);fn();if(JSON.stringify({shelves,visible,labels})===key)return;history.push(prev);if(history.length>30)history.shift();future=[];draw();schedule();}
 function undo(){const prev=history.pop();if(!prev)return;future.push(structuredClone({shelves,visible,labels}));({shelves,visible,labels}=prev);selected=find(selected)?selected:null;draw();schedule();}
 function redo(){const next=future.pop();if(!next)return;history.push(structuredClone({shelves,visible,labels}));({shelves,visible,labels}=next);selected=find(selected)?selected:null;draw();schedule();}
 function select(uid){if(labelMode){const f=find(uid);if(f&&!repeats(f.entry.action)){mutate(()=>{if(f.entry.label)delete f.entry.label;else f.entry.label=true;});note(f.entry.label?l10n("menus.2144bcb5339d"):l10n("menus.3eca5a855271"));return;}}selected=uid;keyAction=null;const f=find(uid);if(f){activeSide=f.side;target.value=f.side;}draw();}
 // The toolbar (or the sub-tab card) being edited: highlighted here and outlined on the real window.
 function paintActive(name=activeSide){activeSide=name;for(const c of win.querySelectorAll('[data-shelf-editor]'))c.classList.toggle('active',c.dataset.shelfEditor===name);$('.shelf-tab-card')?.classList.toggle('active',name==='tabs');for(const el of document.querySelectorAll('.shelf-target-active'))el.classList.remove('shelf-target-active');if(!win.hidden){const real=name==='tabs'?document.querySelector('#deskPanel .desk-tabs'):document.querySelector('#shelf-'+name);real?.classList.add('shelf-target-active');}}
 function setActive(name){if(name!=='tabs'&&!Object.hasOwn(SIDES,name))return;if(name!=='tabs')target.value=name;paintActive(name);if(name!=='tabs')drawCatalog();}
 const dupNote=l10n("menus.2b657bfea0bf"),cellNote=l10n("menus.3373c4121d55"),cellOk=side=>side==='head'||side==='bottom'||side==='top',cellOnly=side=>side==='head'||side==='bottom',onlyNote=l10n('widgets.onlyCells');
 /* head / bottom: the three cells are toggles (one of each kind); their settings sit on the right */
 const CELL_KINDS=[['info','textCell','widgets.indicators'],['text','textCellNote','widgets.text'],['news','textCellNews','widgets.news']],kindOf=e=>e.cell?.kind||'info',cellsOf=(side,kind)=>shelves[side].filter(e=>e.action===REPEATABLE&&kindOf(e)===kind),kindTaken=(side,kind,except)=>cellOnly(side)&&shelves[side].some(e=>e.action===REPEATABLE&&e.uid!==except&&kindOf(e)===kind),onNote=l10n('widgets.alreadyOn'),kept={};
 let keepDetails=false;
 function toggleCell(side,kind){const on=cellsOf(side,kind);if(on.length){kept[side+kind]=on[0].cell;shelves[side]=shelves[side].filter(e=>!on.includes(e));if(on.some(e=>e.uid===selected))selected=null;return;}
  if(side==='bottom'&&bottomFull()){note(fullNote);return;}if(shelves[side].length>=MAX){note(l10n("menus.bed07e58de89")+MAX+l10n("menus.5fb107c9d84c"));return;}
  const order=CELL_KINDS.map(k=>k[0]),entry={uid:crypto.randomUUID(),action:REPEATABLE,icon:'auto',cell:structuredClone(kept[side+kind]||defaultCell(kind))},at=shelves[side].findIndex(e=>e.action===REPEATABLE&&order.indexOf(kindOf(e))>order.indexOf(kind));
  shelves[side].splice(at<0?shelves[side].length:at,0,entry);visible[side]=true;}
 function move(uid,side,before){const f=find(uid);if(!f||before===uid||shelves[side].length>=MAX&&f.side!==side)return false;if(f.entry.action!==REPEATABLE&&cellOnly(side)){note(onlyNote);return false;}if(f.entry.action===REPEATABLE&&kindTaken(side,kindOf(f.entry),f.entry.uid)){note(onNote);return false;}if(f.entry.action===REPEATABLE&&!cellOk(side)){note(cellNote);return false;}if(f.entry.action===REPEATABLE&&side==='bottom'&&f.side!=='bottom'&&bottomFull()){note(fullNote);return false;}if(f.side!==side&&!repeats(f.entry.action)&&shelves[side].some(e=>e.action===f.entry.action)){note(dupNote);return false;}const entry=shelves[f.side].splice(f.index,1)[0],index=shelves[side].findIndex(e=>e.uid===before);shelves[side].splice(index<0?shelves[side].length:index,0,entry);selected=uid;return true;}
 // Keyboard reorder: swap with the neighbour inside the same toolbar.
 function step(uid,delta){const f=find(uid);if(!f)return false;const to=f.index+delta,list=shelves[f.side];if(to<0||to>=list.length)return false;[list[f.index],list[to]]=[list[to],list[f.index]];selected=uid;return true;}
 function clone(uid,side){const f=find(uid);if(!f||shelves[side].length>=MAX)return;if(f.entry.action!==REPEATABLE&&cellOnly(side)){note(onlyNote);return;}if(f.entry.action===REPEATABLE&&kindTaken(side,kindOf(f.entry))){note(onNote);return;}if(f.entry.action===REPEATABLE&&!cellOk(side)){note(cellNote);return;}if(f.entry.action===REPEATABLE&&side==='bottom'&&bottomFull()){note(fullNote);return;}if(!repeats(f.entry.action)&&shelves[side].some(e=>e.action===f.entry.action)){note(dupNote);return;}shelves[side].push({...f.entry,uid:crypto.randomUUID()});}
 /* Ctrl+C keeps a copy of the selected button, Ctrl+V puts it on the active toolbar (same rules as 복제) */
 let copied=null;
 function copySelected(){const f=selected&&find(selected);if(!f){note(l10n('widgets.pickFirst'));return;}copied=structuredClone(f.entry);note(l10n('widgets.copied'));}
 function pasteCopied(){if(!copied||activeSide==='tabs'||!Object.hasOwn(SIDES,activeSide))return;const side=activeSide,e=copied,cell=e.action===REPEATABLE;let ok=false;mutate(()=>{if(shelves[side].length>=MAX){note(l10n("menus.bed07e58de89")+MAX+l10n("menus.5fb107c9d84c"));return;}if(!cell&&cellOnly(side)){note(onlyNote);return;}if(cell&&kindTaken(side,kindOf(e))){note(onNote);return;}if(cell&&!cellOk(side)){note(cellNote);return;}if(cell&&side==='bottom'&&bottomFull()){note(fullNote);return;}if(!repeats(e.action)&&shelves[side].some(x=>x.action===e.action)){note(dupNote);return;}const entry={...structuredClone(e),uid:crypto.randomUUID()},at=shelves[side].findIndex(x=>x.uid===selected);shelves[side].splice(at<0?shelves[side].length:at+1,0,entry);selected=entry.uid;visible[side]=true;ok=true;});if(ok)note(l10n('widgets.pasted'));}
 /* after a delete the chip is gone; keep focus in the editor so Ctrl+Z / Ctrl+V still work */
 const refocus=side=>requestAnimationFrame(()=>win.querySelector('[data-shelf-editor="'+side+'"]')?.focus({preventScroll:true}));
 /* deleting a 기능 폴더 puts its functions back on the toolbar (shelf-folder.mjs) */
 function remove(uid){const f=find(uid);if(!f)return;if(f.entry.action==='folder'){const why=deleteFolder(shelves,uid);if(why){note(why);return;}}else shelves[f.side].splice(f.index,1);if(selected===uid)selected=null;}
 const bottomFull=(n=1)=>shelves.bottom.filter(e=>e.action===REPEATABLE).length+n>3,fullNote=l10n("menus.2f7cb2b9257b");
 function add(action,side,before){const real=CELL_ACTIONS.includes(action)?REPEATABLE:action;if(real!==REPEATABLE&&cellOnly(side)){note(onlyNote);return false;}if(real===REPEATABLE&&kindTaken(side,action==='textCellNote'?'text':action==='textCellNews'?'news':'info')){note(onNote);return false;}if(real===REPEATABLE&&!cellOk(side)){note(cellNote);return false;}if(real===REPEATABLE&&side==='bottom'&&bottomFull()){note(fullNote);return false;}if(!repeats(real)&&shelves[side].some(e=>e.action===real)){note(dupNote);return false;}if(shelves[side].length>=MAX){note(l10n("menus.bed07e58de89")+MAX+l10n("menus.5fb107c9d84c"));return false;}const entry={uid:crypto.randomUUID(),action:real,icon:'auto'},index=shelves[side].findIndex(e=>e.uid===before);if(real==='folder'){entry.label=true;entry.folder={name:'',items:[]};}if(real===REPEATABLE)entry.cell=defaultCell(action==='textCellNote'?'text':action==='textCellNews'?'news':'info');shelves[side].splice(index<0?shelves[side].length:index,0,entry);selected=entry.uid;return true;}
 // Drop from the palette, the editor cards, or the real toolbars.
 function applyDrop({uid,action,side,before}){if(!Object.hasOwn(SIDES,side))return;if(!uid&&!SHELF_ACTIONS.some(a=>a.id===action))return;mutate(()=>{if((uid?move(uid,side,before):add(action,side,before))!==false)visible[side]=true;});}
 function card(side,label){
  const box=document.createElement('section');box.className='shelf-editor-card';box.tabIndex=-1;box.dataset.shelfEditor=side;box.classList.toggle('is-off',!visible[side]);box.classList.toggle('active',side===activeSide);box.addEventListener('pointerdown',()=>{if(activeSide!==side)setActive(side);},true);
  const header=document.createElement('div');header.className='shelf-card-head';const title=document.createElement('strong');title.textContent=label+' · '+shelves[side].length;
  const sw=document.createElement('label');sw.className='shelf-switch';const toggle=document.createElement('input');toggle.type='checkbox';toggle.setAttribute('role','switch');toggle.dataset.shelfVisible=side;toggle.checked=!!visible[side];toggle.setAttribute('aria-label',label+l10n("menus.4c07927c6fc1"));toggle.onchange=()=>mutate(()=>{visible[side]=toggle.checked;});sw.append(toggle,document.createTextNode(visible[side]?l10n("ui.23c83cc93093"):l10n("ui.6f1a9874e5e2")));
  const reset=document.createElement('button');reset.type='button';reset.textContent=l10n("ui.8cf63d61bc59");reset.title=label+l10n("menus.0cfcde2beb8d");reset.dataset.shelfReset=side;reset.onclick=()=>mutate(()=>{shelves[side]=defaultShelves()[side].map(e=>({...e,uid:crypto.randomUUID()}));visible[side]=true;selected=null;});
  const clear=document.createElement('button');clear.type='button';clear.textContent=l10n("ui.0aa4deef4cc8");clear.dataset.shelfClear=side;clear.onclick=()=>mutate(()=>{shelves[side]=[];selected=null;});
  const badge=document.createElement('em');badge.className='card-active';badge.textContent=l10n("ui.7836645555fa");
  const extra=[];if(side==='left'){const cw=document.createElement('label');cw.className='shelf-switch label-switch';cw.title=l10n("ui.503db4d73198");const cc=document.createElement('input');cc.type='checkbox';cc.setAttribute('role','switch');cc.dataset.leftClassic='1';cc.checked=classic;cc.setAttribute('aria-label',l10n("menus.142fbd9a2e76"));cc.onchange=()=>{classic=cc.checked;draw();schedule();};cw.append(cc,document.createTextNode(l10n("menus.26dad3a7c005")));extra.push(cw);}
  header.append(title,badge,sw,...extra,reset,clear);
  const list=document.createElement('div');list.className='shelf-editor-list';list.dataset.shelfDrop=side;
  list.ondragover=e=>{if(isDrag(e)){const da=dragInfo()?.action,cellDrag=CELL_ACTIONS.includes(da)||da===REPEATABLE;if(da&&(cellDrag?!cellOk(side):cellOnly(side))){list.classList.add('drop-denied');e.dataTransfer.dropEffect='none';return;}e.preventDefault();showGhost(list,e,'[data-shelf-choice]');}};list.ondragleave=e=>{if(!list.contains(e.relatedTarget)){clearGhost();list.classList.remove('drop-denied');}};list.ondrop=e=>{const p=payload(e);if(!p)return;e.preventDefault();e.stopPropagation();const before=takeGhostBefore('[data-shelf-choice]','data-shelf-choice');applyDrop({...p,side,before});};
  if(cellOnly(side))for(const [kind,id,name] of CELL_KINDS){
   const on=cellsOf(side,kind).length>0,t=document.createElement('button');t.type='button';t.className='cell-toggle';t.dataset.cellToggle=kind;t.dataset.side=side;t.setAttribute('aria-pressed',String(on));t.title=l10n(name)+' · '+l10n(on?'widgets.toggleOff':'widgets.toggleOn');t.innerHTML=actionIcon(id);
   const label=document.createElement('span');label.textContent=l10n(name);const state=document.createElement('em');state.className='cell-toggle-state';state.textContent=on?'ON':'OFF';t.append(label,state);t.onclick=()=>{setActive(side);mutate(()=>toggleCell(side,kind));};list.append(t);
  }
  for(const entry of shelves[side]){
   if(cellOnly(side)&&entry.action===REPEATABLE)continue;
   const action=SHELF_ACTIONS.find(a=>a.id===entry.action);if(!action)continue;
   const b=document.createElement('button');b.type='button';b.draggable=true;b.dataset.shelfChoice=entry.uid;b.setAttribute('aria-pressed',String(entry.uid===selected));b.title=action.label+l10n("menus.00788f3e676e");b.innerHTML=actionIcon(entry.action,entry.icon);
   const text=document.createElement('span');text.textContent=entry.action===REPEATABLE?cellLabel(entry.cell):entry.action==='folder'?folderName(entry)+' ('+(entry.folder?.items||[]).length+')':shortLabel(action);if(!bare(action.id))b.append(text);if(entry.action!==REPEATABLE&&keysOf(entry.action).length){const k=document.createElement('kbd');k.textContent=keysOf(entry.action).join(' / ');b.append(k);}b.onclick=()=>select(entry.uid);b.ondblclick=e=>entry.action===REPEATABLE?openCellEditor({x:e.clientX+8,y:e.clientY+8,at:b},entry.cell||defaultCell('info'),next=>mutate(()=>{const f=find(entry.uid);if(f)f.entry.cell=next;})):openKeyPop(entry.action,{x:e.clientX,y:e.clientY});
   b.onkeydown=e=>{if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();mutate(()=>remove(entry.uid));return;}const d=e.altKey&&{ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];if(!d)return;e.preventDefault();mutate(()=>step(entry.uid,d));requestAnimationFrame(()=>$('[data-shelf-choice="'+entry.uid+'"]')?.focus());};
   b.ondragstart=e=>beginDrag(e,{uid:entry.uid,action:entry.action,html:b.innerHTML},b);applyStyle(b,entry.style);b.classList.add('on-bar-chip');b.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();select(entry.uid);openStyleEditor({x:e.clientX,y:e.clientY,at:b},action.label,entry.style,st=>mutate(()=>{const f=find(entry.uid);if(!f)return;if(st)f.entry.style=st;else delete f.entry.style;}),()=>{mutate(()=>remove(entry.uid));refocus(side);});};
   /* small × in the corner removes the button */
   const x=document.createElement('i');x.className='chip-x';x.textContent='×';x.title=l10n('widgets.remove');x.setAttribute('aria-hidden','true');x.onpointerdown=e=>e.stopPropagation();x.onclick=e=>{e.preventDefault();e.stopPropagation();mutate(()=>remove(entry.uid));refocus(side);};x.ondblclick=e=>e.stopPropagation();b.append(x);
   list.append(b);
  }
  if(!shelves[side].length&&!cellOnly(side)){const empty=document.createElement('p');empty.className='hint';empty.textContent=l10n("ui.41e3adda4bed");list.append(empty);}
  const bulk=document.createElement('div');bulk.className='shelf-bulk';const to=document.createElement('select');to.setAttribute('aria-label',label+l10n("menus.32ea98d96cb3"));for(const [key,name]of Object.entries(SIDES))if(key!==side)to.add(new Option(name,key));bulk.append(to);
  for(const [op,text]of [['move',l10n("menus.6ca3ad0de8cb")],['clone',l10n("menus.1817d67bb1b0")]]){const b=document.createElement('button');b.type='button';b.dataset.shelfBulk=op;b.dataset.fromSide=side;b.textContent=text;b.disabled=!shelves[side].length;b.onclick=()=>{if(shelves[to.value].length+shelves[side].length>MAX){note(l10n("menus.bed07e58de89")+MAX+l10n("menus.5fb107c9d84c"));return;}mutate(()=>{const have=new Set(shelves[to.value].map(e=>e.action).filter(a=>!repeats(a))),moving=shelves[side].filter(e=>!have.has(e.action)&&(e.action!==REPEATABLE||cellOk(to.value))),entries=moving.filter(e=>!(e.action===REPEATABLE&&to.value==='bottom'&&bottomFull())).map(e=>op==='clone'?{...e,uid:crypto.randomUUID()}:e);if(moving.length<shelves[side].length)note(dupNote);shelves[to.value].push(...entries);if(op==='move')shelves[side]=shelves[side].filter(e=>!moving.includes(e));visible[to.value]=true;});};bulk.append(b);}
  const trash=document.createElement('button');trash.type='button';trash.className='card-trash';trash.dataset.shelfTrash=side;trash.title=l10n("menus.86749da0e9a6")+label+l10n("menus.39e50d9a93b2");trash.setAttribute('aria-label',label+l10n("menus.cab9eef00e0f"));trash.innerHTML=iconHtml('trash');
  trash.ondragover=e=>{if(isDrag(e)){e.preventDefault();trash.classList.add('over');}};trash.ondragleave=()=>trash.classList.remove('over');trash.ondrop=e=>{trash.classList.remove('over');const p=payload(e);if(!p?.uid)return;e.preventDefault();e.stopPropagation();mutate(()=>remove(p.uid));};
  trash.onclick=()=>{const f=find(selected);if(f&&f.side===side)mutate(()=>remove(selected));else note(l10n("menus.d34f93b484a6"));};
  if(cellOnly(side)){const h=document.createElement('p');h.className='hint cell-toggle-hint';h.textContent=(side==='bottom'?l10n("ui.3ea01f3673c4")+' ':'')+l10n('widgets.toggleHint');box.append(header,h,list,bulk,trash);return box;}
  box.append(header,list,bulk,trash);return box;
 }
 function selectionEditor(){
  const editor=$('.shelf-selection-editor');editor.replaceChildren();const f=find(selected);editor.hidden=!f;if(!f)return;
  const title=document.createElement('strong');title.textContent=SHELF_ACTIONS.find(a=>a.id===f.entry.action)?.label;const actions=document.createElement('div');actions.className='shelf-item-actions';
  const swap=d=>()=>{const i=f.index,j=i+d,list=shelves[f.side];if(j>=0&&j<list.length)[list[i],list[j]]=[list[j],list[i]];};
  for(const [label,name,fn]of [['←','back',swap(-1)],['→','forward',swap(1)],[l10n("ui.fc81e222b97c"),'remove',()=>remove(selected)]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.shelfOperation=name;b.setAttribute('aria-label',name==='back'?l10n("menus.c7026658caf5"):name==='forward'?l10n("menus.cfee9148b54e"):l10n("menus.839b9d980e44"));b.disabled=name==='back'&&f.index===0||name==='forward'&&f.index===shelves[f.side].length-1;b.onclick=()=>mutate(fn);actions.append(b);}
  const destination=document.createElement('select');destination.className='shelf-destination';destination.setAttribute('aria-label',l10n("menus.d620e2bac70c"));for(const [side,label]of Object.entries(SIDES))destination.add(new Option(label,side));destination.value=Object.keys(SIDES).find(s=>s!==f.side);actions.append(destination);
  for(const [name,label,fn]of [['move',l10n("menus.c686d05434a6"),()=>{move(selected,destination.value);visible[destination.value]=true;}],['clone',l10n("ui.ec3a6b612ca3"),()=>{clone(selected,destination.value);visible[destination.value]=true;}]]){const b=document.createElement('button');b.type='button';b.dataset.shelfOperation=name;b.textContent=label;b.onclick=()=>mutate(fn);actions.append(b);}
  editor.append(title,actions);
  if(!repeats(f.entry.action)){const lw=document.createElement('label');lw.className='shelf-switch label-switch';const lc=document.createElement('input');lc.type='checkbox';lc.setAttribute('role','switch');lc.dataset.shelfEntryLabel='1';lc.checked=!!f.entry.label;lc.setAttribute('aria-label',l10n("menus.1a1e18a9fafa"));lc.onchange=()=>mutate(()=>{const g=find(selected);if(!g)return;if(lc.checked)g.entry.label=true;else delete g.entry.label;});lw.append(lc,document.createTextNode(l10n("menus.1b90a66379eb")));editor.append(lw);}
  const heading=document.createElement('h5');heading.textContent=l10n("ui.194ac1a7f79a");const icons=document.createElement('div');icons.className='shelf-icon-choices';
  for(const icon of ['auto',...CUSTOM_ICONS]){const b=document.createElement('button');b.type='button';b.dataset.shelfIcon=icon;b.title=icon==='auto'?l10n("menus.35176e5167e3"):icon;b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(icon===f.entry.icon));b.innerHTML=actionIcon(f.entry.action,icon);b.onclick=()=>mutate(()=>{find(selected).entry.icon=icon;});icons.append(b);}
  editor.append(heading,icons);
 }
 function draw(){
  const a=win.ownerDocument.activeElement,focus=a&&win.contains(a)&&a.matches('button,input[type=checkbox]')?[...a.attributes].filter(x=>/^data-(shelf|from)/.test(x.name)).map(x=>'['+x.name+'="'+x.value+'"]').join(''):'';
  const host=$('.shelf-editor-layout');host.replaceChildren(...Object.entries(SIDES).map(([side,label])=>card(side,label)));
  $('.shelf-top-off').hidden=visible.top;$('.shelf-undo').disabled=!history.length;$('.shelf-redo').disabled=!future.length;
  if(selected)document.body.dataset.shelfPicked=selected;else delete document.body.dataset.shelfPicked;
  selectionEditor();if(keyPop)renderKeyPop();drawCatalog();paintActive();window.chromeUI?.apply();if(focus)win.querySelector(focus)?.focus();
 }
  // Double-click an icon (palette or toolbar chip): a small window for that icon's shortcut only.
 function closeKeyPop(){keyPop?.box.remove();keyPop=null;capturing=null;window.iconWindowCapturing=false;}
 function openKeyPop(id,at,owner=win.ownerDocument){
  closeKeyPop();const info=SHELF_ACTIONS.find(a=>a.id===id);if(!info)return;
  const box=document.createElement('div');box.className='shelf-menu shelf-key-editor key-pop';box.setAttribute('role','dialog');box.setAttribute('aria-label',info.label+l10n("menus.d8b2439ab250"));
  owner.body.append(box);box.addEventListener('keydown',forwardPopupKey,true);keyPop={id,box};renderKeyPop();
  const m=box.getBoundingClientRect();box.style.left=Math.max(6,Math.min(owner.defaultView.innerWidth-m.width-6,at.x+8))+'px';box.style.top=Math.max(6,Math.min(owner.defaultView.innerHeight-m.height-6,at.y+8))+'px';
 }
 // One shortcut per function: press a key; if another function already uses it, it moves here and you are told.
 function renderKeyPop(){
  if(!keyPop)return;const {id,box}=keyPop,action=SHORTCUTS.find(a=>a.id===id),info=SHELF_ACTIONS.find(a=>a.id===id);box.replaceChildren();
  const head=document.createElement('div');head.className='key-pop-head';const title=document.createElement('strong');title.textContent=l10n("menus.b89cf1718d51")+info.label;const x=document.createElement('button');x.type='button';x.className='key-pop-close';x.textContent='×';x.setAttribute('aria-label',l10n("ui.94b7dba15907"));x.onclick=closeKeyPop;head.append(title,x);box.append(head);
  if(!action){const p=document.createElement('p');p.className='hint';p.textContent=l10n("ui.33b6e8c6fce4");box.append(p);return;}
  const row=document.createElement('div');row.className='shelf-key-slots';
  const b=document.createElement('button');b.type='button';b.dataset.keySlot=0;const on=capturing?.id===id;b.textContent=on?l10n("menus.736c6bb17a55"):keysOf(id).join(' / ')||l10n("menus.dca33c2210eb");b.classList.toggle('capturing',on);b.classList.toggle('empty',!keysOf(id).length&&!on);b.setAttribute('aria-label',info.label+l10n("menus.d8b2439ab250"));
  b.onclick=()=>{capturing={id,slot:0};window.iconWindowCapturing=true;note(l10n("menus.11a62b398c45"));renderKeyPop();box.querySelector('[data-key-slot]')?.focus();};row.append(b);
  if(keysOf(id).length){const c=document.createElement('button');c.type='button';c.dataset.keyClear=0;c.textContent=l10n("ui.bc539fed7842");c.title=l10n("ui.282caca24038");c.setAttribute('aria-label',l10n("menus.0a25496b8ac4"));c.onclick=()=>void assign(id,0,'');row.append(c);}
  const msg=document.createElement('p');msg.className='hint key-note';msg.textContent=$('.quick-result').textContent||l10n("menus.a517efaac7cc");box.append(row,msg);
 }
 async function assign(id,_slot,key){
  try{
   const next=structuredClone(window.appPreferences.shortcuts);let moved='';
   if(key){const owner=SHORTCUTS.find(a=>a.id!==id&&(next[a.id]||[]).includes(key));if(owner){next[owner.id]=next[owner.id].filter(k=>k!==key);moved='“'+key+l10n("menus.6edc4fc0bbc2")+owner.label+l10n("menus.d4d287cd4982")+owner.label+l10n("menus.62e3ed428058");}next[id]=rebindShortcut(next,id,0,key)[id];}
   else next[id]=[];
   const shortcuts=validateBindings(next),r=await window.tossDesk.saveAppPreferences({shortcuts});if(!r.ok)throw Error(r.error.message);window.appPreferences=r.data;window.shortcutsUI?.refreshHints();window.shortcutsUI?.refreshBindings();
   note([moved||(key?l10n("menus.012e160f8b79"):l10n("menus.65f5406344d3")),shortcutWarning(key)].filter(Boolean).join(' '));
  }catch(err){note(err.message);}
  capturing=null;window.iconWindowCapturing=false;draw();renderKeyPop();
 }
 onAssign=(key,message)=>{if(!capturing)return;if(key===undefined){note(message);return;}if(key===null){capturing=null;window.iconWindowCapturing=false;note('');draw();renderKeyPop();return;}void assign(capturing.id,capturing.slot,key);};
 function drawCatalog(){
  if(keepDetails&&cellOnly(activeSide)&&$('.quick-catalog').dataset.cellsFor===activeSide)return;
  const host=$('.quick-catalog'),q=$('.quick-search').value.trim().toLowerCase(),onlyToolbar=$('.flt-toolbar').checked,onlyKeys=$('.flt-keys').checked,placed=new Set(Object.values(shelves).flat().map(e=>e.action)),where={};for(const side of Object.keys(SIDES))for(const e of shelves[side]||[])(where[e.action]??=new Set()).add(side);let shown=0;host.replaceChildren();
  /* head / bottom: the right side shows the settings of their three cells instead of the palette */
  const cellsOnly=cellOnly(activeSide);win.classList.toggle('cells-mode',cellsOnly);$('.shelf-catalog-head h4').textContent=cellsOnly?SIDES[activeSide]+' · '+l10n('widgets.details'):l10n("ui.ba81bbf74cbb");
  if(cellsOnly){host.dataset.cellsFor=activeSide;drawDetails(host,activeSide);return;}delete host.dataset.cellsFor;
  for(const group of [...new Set(SHELF_ACTIONS.map(a=>a.group))]){
   const actions=SHELF_ACTIONS.filter(a=>!a.hidden&&a.group===group&&(!cellsOnly||CELL_ACTIONS.includes(a.id))&&(!q||(a.label+' '+a.id).toLowerCase().includes(q))&&(!onlyToolbar||placed.has(a.id))&&(!onlyKeys||keysOf(a.id).length));if(!actions.length)continue;shown+=actions.length;
   const h=document.createElement('h5');h.textContent=group;const grid=document.createElement('div');grid.className='quick-icon-grid';
   for(const action of actions){const b=document.createElement('button');b.type='button';b.draggable=true;b.dataset.quickPreset=action.id;b.title=action.label+l10n("menus.6ecad767abf1")+(keysOf(action.id).length?' · '+keysOf(action.id).join(' / '):'');b.setAttribute('aria-label',action.label);b.innerHTML=actionIcon(action.id);const text=document.createElement('span');text.textContent=shortLabel(action);if(!bare(action.id))b.append(text);if(where[action.id]){const m=document.createElement('em');m.className='on-bar';m.textContent='✓';m.title=[...where[action.id]].map(s=>SIDES[s]).join(' · ')+l10n("menus.6bbf22507c0b");m.setAttribute('aria-label',m.title);b.title+=' · '+m.title;b.append(m);b.classList.add('on-toolbar');}if(keysOf(action.id).length){const k=document.createElement('kbd');k.textContent=keysOf(action.id).join(' / ');b.append(k);}b.ondblclick=e=>openKeyPop(action.id,{x:e.clientX,y:e.clientY});b.oncontextmenu=e=>{e.preventDefault();openKeyPop(action.id,{x:e.clientX,y:e.clientY});};b.ondragstart=e=>beginDrag(e,{action:action.id,html:b.querySelector('svg,.quick-interval')?.outerHTML||''},null);grid.append(b);}
   host.append(h,grid);
  }
  $('.shelf-count').textContent=shown+l10n("ui.11600c9ada77")+(onlyToolbar||onlyKeys||q?l10n("menus.ff2a861ee59c"):'');
  if(!shown){const p=document.createElement('p');p.className='hint';p.textContent=l10n("ui.51640a2d99d6");host.append(p);}
 }
 function drawDetails(host,side){
  const p=document.createElement('p');p.className='hint cells-only-hint';p.textContent=l10n('widgets.detailsHint');host.append(p);
  for(const [kind,id,name] of CELL_KINDS){
   const entry=cellsOf(side,kind)[0],sec=document.createElement('section');sec.className='cell-detail';sec.dataset.cellDetail=kind;sec.classList.toggle('off',!entry);
   const h=document.createElement('div');h.className='cell-detail-head';const title=document.createElement('h5');title.innerHTML=actionIcon(id);title.append(l10n(name));
   const sw=document.createElement('button');sw.type='button';sw.className='cell-toggle small';sw.setAttribute('aria-pressed',String(!!entry));sw.textContent=entry?'ON':'OFF';sw.title=l10n(entry?'widgets.toggleOff':'widgets.toggleOn');sw.onclick=()=>mutate(()=>toggleCell(side,kind));h.append(title,sw);sec.append(h);
   if(kind==='info'&&indicatorsSection){sec.append(indicatorsSection);}
   if(entry)sec.append(cellForm(entry.cell||defaultCell(kind),next=>{keepDetails=true;try{mutate(()=>{const f=find(entry.uid);if(f)f.entry.cell=next;});}finally{keepDetails=false;}},{items:kind!=='info'}));
   else{const off=document.createElement('p');off.className='hint';off.textContent=l10n('widgets.detailOff');sec.append(off);}
   host.append(sec);
  }
  $('.shelf-count').textContent='';
 }
 // The first few times the editor opens, a short banner flashes over the main UI.
 function flashHint(){
  try{const n=Number(localStorage.getItem('desk.shelfHint')||0);if(n>=3)return;localStorage.setItem('desk.shelfHint',String(n+1));}catch{return;}
  document.querySelector('.shelf-hint-flash')?.remove();const h=document.createElement('div');h.className='shelf-hint-flash';h.setAttribute('role','status');
  h.innerHTML=`<b>${l10n("ui.8f2a3acf692e")}</b><span>${l10n("ui.81436f68ed5b")} <u>${l10n("ui.a9cb9a9349dc")}</u> ${l10n("ui.3fc363b12794")} <u>${l10n("ui.991f1b13e065")}</u>${l10n("ui.41f120208be3")} <u>${l10n("ui.5b601a303891")}</u>${l10n("ui.2e058cf82597")}</span>`;
  document.body.append(h);setTimeout(()=>h.classList.add('out'),5200);setTimeout(()=>h.remove(),6000);
 }
 document.addEventListener('pointerdown',e=>{if(keyPop&&!keyPop.box.contains(e.target)&&!e.target.closest?.('[data-quick-preset],[data-shelf-choice]'))closeKeyPop();},true);
 async function load(){let r;try{r=await window.tossDesk.presentationGet();}catch{r={ok:false};}if(!r.ok){ready=false;note(l10n("menus.85a68047e0e6"));return;}ready=true;shelves=structuredClone(r.data.chrome.shelves);visible={...ALL_ON(),...r.data.chrome.shelfVisible};labels={...ALL_OFF(),...r.data.chrome.shelfLabels};classic=r.data.chrome.leftClassic!==false;history=[];future=[];selected=null;note('');draw();}
 
 async function activateEditor(side='top'){if(opening)return opening;if(!win.hidden){target.value=Object.hasOwn(SIDES,side)?side:'top';drawCatalog();return;}opening=(async()=>{await flush();await load();if(panel.hidden||!document.querySelector('#optionsDialog').open)return;opener=win.ownerDocument.activeElement;target.value=Object.hasOwn(SIDES,side)?side:'top';activeSide=side==='tabs'?'tabs':target.value;win.hidden=false;document.body.classList.add('shelf-editing');draw();})();try{await opening;}finally{opening=null;}}
 let opening=null;
 async function open(side='top'){if(side==='tabs'){window.optionsTabs.open('subtabs');return;}activeSide=side==='tabs'?'tabs':Object.hasOwn(SIDES,side)?side:'top';window.optionsTabs.open('toolbars');await activateEditor(activeSide);if(side==='tabs')$('.shelf-tab-card').scrollIntoView({block:'start'});}
 async function close(navigate=true){win.hidden=true;closeKeyPop();document.body.classList.remove('shelf-editing');delete document.body.dataset.shelfPicked;paintActive();await flush();window.chromeUI?.apply();opener=null;if(navigate&&window.optionsTabs.selected==='toolbars')window.optionsTabs.select('display');}
 $('.quick-search').oninput=drawCatalog;$('.flt-toolbar').onchange=drawCatalog;$('.flt-keys').onchange=drawCatalog;$('.flt-label').onchange=e=>{labelMode=e.target.checked;note(labelMode?l10n("menus.97c6d0bae570"):'');win.classList.toggle('label-mode',labelMode);};target.onchange=()=>setActive(target.value);$('.shelf-undo').onclick=undo;$('.shelf-redo').onclick=redo;hooks.undo=undo;hooks.copy=copySelected;hooks.paste=pasteCopied;hooks.redo=redo;hooks.isOpen=()=>!win.hidden;$('.shelf-win-close').onclick=()=>void close();document.addEventListener('options:tab',e=>{if(e.detail==='toolbars'){if(document.querySelector('#optionsDialog').open)void activateEditor(activeSide);}else if(!win.hidden)void close(false);});
 document.addEventListener('options:opened',e=>{if(e.detail==='optionsDialog'&&window.optionsTabs?.selected==='toolbars')void activateEditor(activeSide);});
 document.querySelector('#optionsDialog').addEventListener('close',()=>void close(false));
 function forwardPopupKey(e){if(e.currentTarget.ownerDocument===document)return;const forwarded=new KeyboardEvent(e.type,{key:e.key,code:e.code,ctrlKey:e.ctrlKey,metaKey:e.metaKey,altKey:e.altKey,shiftKey:e.shiftKey,repeat:e.repeat,bubbles:false,cancelable:true});if(capturing||(!(e.target.matches?.('input,textarea,[contenteditable]'))&&(e.ctrlKey||e.metaKey))){document.dispatchEvent(forwarded);if(forwarded.defaultPrevented){e.preventDefault();e.stopPropagation();}}}
 win.addEventListener('keydown',forwardPopupKey,true);
 $('.shelf-open-shortcuts').onclick=()=>window.shortcutsUI?.open();$('.shelf-defaults').onclick=()=>mutate(()=>{shelves=defaultShelves();visible=ALL_ON();labels=ALL_OFF();selected=null;});
 win.addEventListener('keydown',e=>{if(e.key==='Escape'&&e.target.matches?.('.quick-search')&&e.target.value){e.preventDefault();e.stopPropagation();e.target.value='';drawCatalog();}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();void close();}});
 document.addEventListener('shelf:drop',e=>{if(!win.hidden)applyDrop(e.detail);});document.addEventListener('shelf:select',e=>{if(!win.hidden)select(e.detail.uid);});
 // Move the window by its header.
 $('.shelf-win-head').addEventListener('pointerdown',e=>{if(win.classList.contains('shelf-options-editor')||e.target.closest('button'))return;const r=win.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;win.style.right=win.style.bottom='auto';const moveTo=ev=>{win.style.left=Math.max(0,Math.min(innerWidth-120,ev.clientX-dx))+'px';win.style.top=Math.max(0,Math.min(innerHeight-60,ev.clientY-dy))+'px';},up=()=>{removeEventListener('pointermove',moveTo);removeEventListener('pointerup',up);};win.style.left=r.left+'px';win.style.top=r.top+'px';addEventListener('pointermove',moveTo);addEventListener('pointerup',up);});
 window.shelfEditor={open,close,flush,load,editShortcut:openKeyPop,refreshKeys(){drawCatalog();renderKeyPop();},change:fn=>mutate(()=>fn(shelves)),addAction:(action,side=activeSide)=>applyDrop({action,side}),undo,redo,state:()=>({shelves,shelfVisible:visible,shelfLabels:labels,leftClassic:classic}),get isOpen(){return !win.hidden;}};
 return {load};
}
