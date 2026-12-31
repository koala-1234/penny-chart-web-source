import {t as l10n} from "./i18n.mjs";
import {allTags,createTag,renameTag,deleteTag,TAG_MODES} from './symbol-tags.mjs';

// The bookmark list's "태그" button: a small drop-down right under it (like the indicator menu).
// Tick tags to list every symbol that has them, bookmarked or not (several at once; 모두/하나라도/제외).
// Double-click a name to rename it, × deletes it from every symbol, the box at the bottom makes a new one.
// Putting a tag on a symbol is the row's right-click menu. Bookmark groups are handled in the bookmark list itself.
export function initTagMenu({filter,onFilter}){
 let menu=document.getElementById('tagMenu');if(menu)return menu.__api;
 menu=document.createElement('div');menu.id='tagMenu';menu.className='tag-menu';menu.hidden=true;menu.setAttribute('role','dialog');menu.setAttribute('aria-label',l10n('watch.tagView'));
 menu.innerHTML=`<div class="tm-head"><select class="tm-mode" aria-label="${l10n("ui.12fc61b75c09")}">${TAG_MODES.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select><button type="button" class="tm-clear">${l10n("ui.bf3e2aa4ca68")}</button></div>`+
  `<div class="tm-list"></div><div class="tm-new"><input maxlength="20" placeholder="${l10n("ui.62f801df8dae")}" aria-label="${l10n("ui.62f801df8dae")}"><button type="button">+</button></div><p class="tm-message" role="status"></p>`;
 document.body.append(menu);
 const q=s=>menu.querySelector(s),report=(text='')=>{q('.tm-message').textContent=text;};
 function draw(){
  const list=q('.tm-list');list.replaceChildren();
  for(const t of [...filter.chosen])if(!allTags().some(x=>x.name===t))filter.chosen.delete(t);
  for(const item of allTags()){
   const row=document.createElement('div');row.className='tm-row'+(filter.chosen.has(item.name)?' on':'');
   const tick=document.createElement('input');tick.type='checkbox';tick.checked=filter.chosen.has(item.name);tick.setAttribute('aria-label',item.name);
   tick.onchange=()=>{tick.checked?filter.chosen.add(item.name):filter.chosen.delete(item.name);onFilter();draw();};
   const name=document.createElement('span');name.className='tm-name';name.textContent=item.name;name.title=l10n('watch.tagRename');name.onclick=()=>tick.click();
   name.ondblclick=e=>{e.preventDefault();const input=document.createElement('input');input.className='tm-edit';input.value=item.name;input.maxLength=20;name.replaceWith(input);input.focus();input.select();
    const done=ok=>{const next=input.value.trim();if(ok&&next&&next!==item.name){try{renameTag(item.name,next);if(filter.chosen.delete(item.name))filter.chosen.add(next);onFilter();}catch(err){report(err.message);}}draw();};
    input.onkeydown=k=>{if(k.key==='Enter'){k.preventDefault();done(true);}if(k.key==='Escape'){k.preventDefault();k.stopPropagation();done(false);}};input.onblur=()=>done(true);};
   const remove=document.createElement('button');remove.type='button';remove.className='tm-del';remove.textContent='×';remove.title=item.name+l10n("menus.1f5eb64443c8");
   remove.onclick=()=>{if(!confirm('‘'+item.name+l10n("menus.410bdda53926")))return;deleteTag(item.name);filter.chosen.delete(item.name);onFilter();draw();};
   row.append(tick,name,remove);list.append(row);
  }
  if(!list.children.length){const p=document.createElement('p');p.className='tm-empty';p.textContent=l10n("ui.cea3fde8fee3");list.append(p);}
  q('.tm-mode').value=filter.mode;q('.tm-clear').disabled=!filter.chosen.size;
 }
 q('.tm-mode').onchange=e=>{filter.mode=e.target.value;onFilter();};
 q('.tm-clear').onclick=()=>{filter.chosen.clear();onFilter();draw();};
 const add=()=>{const input=q('.tm-new input');try{createTag(input.value);input.value='';report();draw();}catch(e){report(e.message);}input.focus();};
 q('.tm-new button').onclick=add;q('.tm-new input').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add();}};
 let anchor=null;
 const close=()=>{menu.hidden=true;anchor=null;removeEventListener('pointerdown',outside,true);removeEventListener('keydown',escape,true);};
 const outside=e=>{if(!menu.contains(e.target)&&!anchor?.contains(e.target))close();};
 const escape=e=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();close();}};
 const place=()=>{const r=anchor.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight;menu.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';menu.style.top=(r.bottom+4+h>innerHeight-8?Math.max(8,r.top-4-h):r.bottom+4)+'px';};
 window.addEventListener('symbol-tags',()=>{if(!menu.hidden&&!menu.contains(document.activeElement))draw();});
 const api={
  open(at){if(!menu.hidden&&anchor===at){close();return;}anchor=at;report();draw();menu.hidden=false;place();addEventListener('pointerdown',outside,true);addEventListener('keydown',escape,true);},
  close,
  refresh(){if(!menu.hidden&&!menu.contains(document.activeElement))draw();},
 };
 menu.__api=api;return api;
}
