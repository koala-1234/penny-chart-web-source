import {t as l10n} from "./i18n.mjs";
// Screener side of the tags. The store, filter row and tag dialog are in symbol-tags.mjs (shared with the bookmark list).
// Here: the "태그로 고르기" scope, its filter row, the tag chips shown on each result, and the bookmark groups as tags.
import {tagsOf,taggedSymbols,matchTags,setBookmarkTags,paintTagFilter,openTagDialog,bookmarkTagsOf} from './symbol-tags.mjs';
export {tagsOf,openTagDialog};
export const TAGS_ENABLED=true;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const filter={chosen:new Set(),mode:'and',count:null};
// symbols for the "태그로 고르기" scope: every tagged symbol, narrowed by the chosen tags
export const tagSymbols=()=>matchTags(taggedSymbols(),[...filter.chosen],filter.mode);
// bookmark groups count as tags too, so the screener reads the bookmark list (main window) through the same IPC the bookmarks use
export async function refreshBookmarks(){
 try{const r=await window.tossDesk.getWatchlist();if(!r?.ok)return;const w=r.data,items=Array.isArray(w)?w:w?.items||[];setBookmarkTags(items,Array.isArray(w)?{}:w?.names||{});}catch{/* offline or first run: typed tags still work */}
}
function paint(){const host=$('tagFilter');if(!host)return;filter.count=tagSymbols().length;paintTagFilter(host,filter,onFilterChange);}
// picking tags while the 태그로 고르기 scope is on re-runs the screener right away; no need to press 검색 실행 again
function onFilterChange(){paint();if($('scope')?.value==='tags')window.screener?.scan?.();}
// chips next to result names
export function decorate(){for(const el of document.querySelectorAll('#results [data-symbol]')){const tags=tagsOf(el.dataset.symbol),place=el.querySelector('.sym')||el.querySelector('h3');if(!place)continue;
 let box=place.querySelector('.tag-chips');if(!tags.length){box?.remove();continue;}if(!box){box=document.createElement('span');box.className='tag-chips';place.append(box);}const groups=new Set(bookmarkTagsOf(el.dataset.symbol));box.innerHTML=tags.map(t=>groups.has(t)?`<i class="bm" title="${l10n("ui.c2f09640105c")}">`+esc(t)+'</i>':'<i>'+esc(t)+'</i>').join('');}}
export function initScreenerTags(){
 if(!TAGS_ENABLED)return;
 const scope=$('scope');if(scope&&![...scope.options].some(o=>o.value==='tags'))scope.add(new Option(l10n("ui.7489a1bf93d0"),'tags'));
 const host=document.createElement('div');host.id='tagFilter';host.className='tag-filter';host.hidden=true;$('customSymbols')?.after(host);
 const sync=()=>{host.hidden=scope?.value!=='tags';if(!host.hidden)paint();};scope?.addEventListener('change',sync);sync();
 window.addEventListener('symbol-tags',()=>{paint();decorate();});
 addEventListener('focus',()=>void refreshBookmarks());
 void refreshBookmarks();
 window.screenerTags={tagsOf,tagSymbols,decorate,openTagDialog,sync,refreshBookmarks};
}
