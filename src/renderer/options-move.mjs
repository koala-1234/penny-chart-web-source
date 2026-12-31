import {t as l10n} from "./i18n.mjs";
export function initOptionsMove(dialog){
 const head=dialog.querySelector('.hd-head');if(!head||head.dataset.movable)return;head.dataset.movable='true';head.title=l10n("ui.4d156f62fbfa");
 const grip=document.createElement('span');grip.className='options-move-grip';grip.textContent='⠿';grip.setAttribute('aria-hidden','true');head.prepend(grip);
 let drag=null;
 function place(left,top){if(dialog.__pop||dialog.hasAttribute('data-popout'))return;const r=dialog.getBoundingClientRect();Object.assign(dialog.style,{position:'fixed',margin:'0',right:'auto',bottom:'auto',left:Math.max(0,Math.min(Math.max(0,innerWidth-r.width),left))+'px',top:Math.max(0,Math.min(Math.max(0,innerHeight-r.height),top))+'px'});}
 head.addEventListener('pointerdown',e=>{if(dialog.__pop||e.button!==0||e.target.closest('button,input,select,a'))return;e.preventDefault();e.stopPropagation();const r=dialog.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top};place(r.left,r.top);head.setPointerCapture(e.pointerId);head.classList.add('moving');});
 head.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId)place(drag.left+e.clientX-drag.x,drag.top+e.clientY-drag.y);});
 const end=e=>{if(!drag||e.pointerId!==drag.id)return;drag=null;head.classList.remove('moving');if(head.hasPointerCapture(e.pointerId))head.releasePointerCapture(e.pointerId);};
 head.addEventListener('pointerup',end);head.addEventListener('pointercancel',end);head.addEventListener('lostpointercapture',()=>{drag=null;head.classList.remove('moving');});
 addEventListener('resize',()=>{if(dialog.open){const r=dialog.getBoundingClientRect();place(r.left,r.top);}});
 new MutationObserver(()=>{if(dialog.open){requestAnimationFrame(()=>{const r=dialog.getBoundingClientRect();place(r.left,r.top);});}}).observe(dialog,{attributes:true,attributeFilter:['open']});
}
