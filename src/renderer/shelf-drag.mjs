// Drag & drop with a live, semi-transparent "ghost" that shows where the icon will land (items make room as you move).
export const MIME='application/x-penny-shelf';
const state={info:null,ghost:null,host:null};
export const dragInfo=()=>state.info;
export function beginDrag(e,info,dragged){
 state.info=info;e.dataTransfer.setData(MIME,JSON.stringify({uid:info.uid,action:info.action,tab:info.tab}));e.dataTransfer.setData('text/plain',info.uid||info.action);e.dataTransfer.effectAllowed='copyMove';
 if(dragged)setTimeout(()=>dragged.classList.add('is-dragging'),0);
}
export function endDrag(){state.info=null;clearGhost();for(const el of document.querySelectorAll('.drop-denied'))el.classList.remove('drop-denied');for(const el of document.querySelectorAll('.is-dragging'))el.classList.remove('is-dragging');}
export function clearGhost(){state.ghost?.remove();state.ghost=null;state.host=null;}
export const isShelfDrag=e=>[...e.dataTransfer?.types||[]].includes(MIME);
// Place (or move) the ghost inside host for the current pointer. vertical: toolbar is a column.
export function showGhost(host,e,itemSel,{vertical=false}={}){
 const info=state.info;if(!info)return;
 if(!state.ghost){const g=document.createElement('button');g.type='button';g.className='shelf-ghost';g.tabIndex=-1;g.setAttribute('aria-hidden','true');g.innerHTML=info.html||'';state.ghost=g;}
 const g=state.ghost,items=[...host.querySelectorAll(itemSel)].filter(el=>el!==g&&!el.classList.contains('is-dragging'));
 let before=null;
 for(const el of items){
  const r=el.getBoundingClientRect();
  if(vertical){if(e.clientY<r.top+r.height/2){before=el;break;}}
  else if(e.clientY<r.top){before=el;break;}
  else if(e.clientY<=r.bottom&&e.clientX<r.left+r.width/2){before=el;break;}
 }
 // keep the host's own trailing controls (gear button, empty hint) after the ghost
 const tail=before||host.querySelector('.shelf-edit,.hint');
 if(g.parentElement!==host||g.nextElementSibling!==tail)host.insertBefore(g,tail||null);
 state.host=host;
}
// uid of the item the ghost sits in front of (undefined = end), then remove the ghost.
export function takeGhostBefore(itemSel,attr){
 const g=state.ghost;let next=g?.nextElementSibling;while(next&&!next.matches(itemSel))next=next.nextElementSibling;
 const uid=next?.getAttribute(attr)||undefined;clearGhost();return uid;
}
document.addEventListener('dragend',endDrag,true);document.addEventListener('drop',()=>setTimeout(endDrag,0),true);
