import {t as l10n} from "./i18n.mjs";
// Small shared popup menu (same look as the toolbar menus). items: {label, run, check?, danger?, icon?} or {sep:true}
// or {label, sub:[{label, icon, style?, on?, run}], grid?} — a flyout that opens beside the item (grid: icon tiles only, the label is the tooltip)
import {applyStyle} from './shelf-style.mjs';
let open,flyout,flyoutOwner,hoverTimer=0;
function closeFlyout(){clearTimeout(hoverTimer);flyout?.remove();flyout=null;flyoutOwner?.setAttribute('aria-expanded','false');flyoutOwner?.classList.remove('is-open');flyoutOwner=null;}
export function closePopupMenu(){closeFlyout();open?.remove();open=null;}
const keys=(menu,e)=>{const bs=[...menu.querySelectorAll('button:not(:disabled)')],i=bs.indexOf(document.activeElement),grid=menu.classList.contains('popup-grid'),step={ArrowDown:1,ArrowUp:-1,...(grid?{ArrowRight:1}:{})}[e.key];if(step===undefined&&!['Home','End'].includes(e.key))return false;e.preventDefault();e.stopPropagation();bs[e.key==='Home'?0:e.key==='End'?bs.length-1:(i+step+bs.length)%bs.length]?.focus();return true;};
function openFlyout(owner,item,focus){
 clearTimeout(hoverTimer);if(flyoutOwner===owner){if(focus)flyout.querySelector('button')?.focus();return;}
 closeFlyout();const menu=document.createElement('div');menu.className='shelf-menu popup-menu popup-sub'+(item.grid?' popup-grid':'');menu.setAttribute('role','menu');menu.setAttribute('aria-label',item.label);if(item.grid)menu.style.gridTemplateColumns='repeat('+Math.min(4,item.sub.length)+',38px)';
 for(const s of item.sub){const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.innerHTML=s.icon||'';if(item.grid){b.title=s.label;b.setAttribute('aria-label',s.label);applyStyle(b,s.style);}else{const t=document.createElement('span');t.textContent=s.label;b.append(t);}if(s.on)b.classList.add('selected');b.onclick=()=>{closePopupMenu();s.run?.();};menu.append(b);}
 document.body.append(menu);flyout=menu;flyoutOwner=owner;owner.setAttribute('aria-expanded','true');owner.classList.add('is-open');
 const p=open.getBoundingClientRect(),r=owner.getBoundingClientRect(),m=menu.getBoundingClientRect();let left=p.right+3;if(left+m.width>innerWidth-5)left=Math.max(5,p.left-m.width-3);
 menu.style.left=left+'px';menu.style.top=Math.max(5,Math.min(innerHeight-m.height-5,r.top-5))+'px';
 menu.onmouseenter=()=>clearTimeout(hoverTimer);
 menu.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='Escape'){e.preventDefault();e.stopPropagation();const o=flyoutOwner;closeFlyout();o?.focus();return;}keys(menu,e);};
 if(focus)menu.querySelector('button')?.focus();
}
export function popupMenu(anchor,items,{label=l10n("ui.076925c57174"),at,above=false}={}){
 closePopupMenu();const menu=document.createElement('div');menu.className='shelf-menu popup-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label',label);
 for(const item of items){
  if(item.sep){const hr=document.createElement('hr');menu.append(hr);continue;}
  const b=document.createElement('button');b.type='button';b.setAttribute('role',item.check===undefined?'menuitem':'menuitemcheckbox');if(item.check!==undefined)b.setAttribute('aria-checked',String(!!item.check));
  if(item.icon)b.innerHTML=item.icon;const t=document.createElement('span');t.textContent=item.label;b.append(t);if(item.check)b.classList.add('selected');if(item.danger)b.classList.add('danger');if(item.disabled)b.disabled=true;
  if(item.sub){b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded','false');const arrow=document.createElement('i');arrow.className='popup-arrow';arrow.textContent='›';b.append(arrow);b.onclick=()=>openFlyout(b,item,true);b.onmouseenter=()=>{clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>openFlyout(b,item,false),100);};b.onkeydown=e=>{if(e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();openFlyout(b,item,true);}};}
  else{b.onclick=()=>{closePopupMenu();item.run?.();};b.onmouseenter=()=>{clearTimeout(hoverTimer);if(flyout)hoverTimer=setTimeout(closeFlyout,200);};}
  menu.append(b);
 }
 document.body.append(menu);open=menu;
 const r=at?{left:at.x,bottom:at.y,top:at.y}:anchor.getBoundingClientRect(),m=menu.getBoundingClientRect();
 menu.style.left=Math.max(5,Math.min(innerWidth-m.width-5,r.left))+'px';menu.style.top=Math.max(5,Math.min(innerHeight-m.height-5,at?at.y:above&&r.top-m.height-4>=5?r.top-m.height-4:r.bottom+4))+'px';   // above: opens over its button (buttons at the chart's bottom edge)
 menu.querySelector('button:not(:disabled)')?.focus();
 menu.onkeydown=e=>{if(keys(menu,e))return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePopupMenu();anchor?.focus?.();}};
 return menu;
}
document.addEventListener('pointerdown',e=>{if(open&&!open.contains(e.target)&&!flyout?.contains(e.target))closePopupMenu();},true);
window.addEventListener('resize',closePopupMenu);window.addEventListener('blur',closePopupMenu);
