// A real layout placeholder: neighbours make room and the browser's drag image stays translucent.
export function reorderKeys(order,from,to,after=false){
 if(from===to||!order.includes(from)||!order.includes(to))return order;
 const next=order.filter(x=>x!==from);next.splice(next.indexOf(to)+(after?1:0),0,from);return next;
}
export function bindReorderPreview(host,{selector,mime,key}){
 if(host.dataset.reorderPreview)return;host.dataset.reorderPreview='1';
 let source=null,ghost=null,target=null,after=false;
 const clear=()=>{ghost?.remove();source?.classList.remove('reorder-source');ghost=source=target=null;};
 host.addEventListener('dragstart',e=>{const item=e.target.closest(selector);if(!item||!item.draggable)return;clear();source=item;});
 host.addEventListener('dragover',e=>{
  if(!source||![...e.dataTransfer.types].includes(mime))return;
  const item=e.target.closest(selector);if(!item||item===source||item===ghost)return;
  e.preventDefault();const box=item.getBoundingClientRect();
  const next=e.clientX>box.left+box.width/2;
  if(target===item&&after===next&&ghost?.isConnected)return;
  if(!ghost){ghost=source.cloneNode(true);ghost.removeAttribute('id');ghost.removeAttribute(key);ghost.draggable=false;ghost.tabIndex=-1;ghost.classList.add('reorder-ghost');ghost.setAttribute('aria-hidden','true');ghost.style.pointerEvents='none';source.classList.add('reorder-source');}
  target=item;after=next;host.insertBefore(ghost,after?item.nextSibling:item);
 },true);
 host.addEventListener('drop',e=>{if(target&&e.target.closest(selector)===target)e.pennyDropAfter=after;setTimeout(clear,0);},true);
 host.addEventListener('dragleave',e=>{if(!host.contains(e.relatedTarget)){ghost?.remove();ghost=null;target=null;}});
 host.ownerDocument.addEventListener('dragend',clear,true);
 host.ownerDocument.addEventListener('drop',()=>setTimeout(clear,0),true);
}
