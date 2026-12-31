import {savedName,t as l10n} from "./i18n.mjs";
import {bindReorderPreview,reorderKeys} from './reorder-preview.mjs';
// Tags shared by the screener and the bookmark list (관심종목).
// A symbol's tags are the tags typed on it, saved on this PC (localStorage, every window of the app sees them).
// Bookmark groups are kept apart (bookmarkTagsOf): they no longer count as tags, so a tag stays when a symbol leaves a group.
// Filter modes: 모두 포함 (every chosen tag) · 하나라도 (any) · 제외 (none of them).
const KEY = 'desktop.symbolTags.v1';
const CATALOG_KEY='desktop.symbolTagCatalog.v1';
const readCatalog=()=>{try{return new Set(JSON.parse(globalThis.localStorage?.getItem(CATALOG_KEY)||'[]').filter(t=>typeof t==='string').map(savedName));}catch{return new Set();}};
let catalog=readCatalog();
function saveCatalog(){globalThis.localStorage?.setItem(CATALOG_KEY,JSON.stringify([...catalog]));}
const MAX_TAG = 20;
const ORDER_KEY='desktop.symbolTagOrder.v1';
const readOrder=()=>{try{const a=JSON.parse(globalThis.localStorage?.getItem(ORDER_KEY)||'[]');return Array.isArray(a)?[...new Set(a.filter(t=>typeof t==='string').map(savedName))]:[];}catch{return [];}};
let tagOrder=readOrder();
export function reorderTags(from,to,after=false){const order=allTags().map(t=>t.name),next=reorderKeys(order,from,to,after);if(next===order)return false;try{globalThis.localStorage?.setItem(ORDER_KEY,JSON.stringify(next));tagOrder=next;changed();return true;}catch(e){if(hasWindow)alert(l10n("ui.6bf22980d914")+e.message);return false;}}

export const TAG_MODES = [['and', l10n("ui.6d63ac9bf688")], ['or', l10n("ui.61054d295b17")], ['not', l10n("menus.a0c196ee9ff9")]];
const hasWindow = typeof window !== 'undefined';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function load() {
  try { const v = JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}'); if (!v || typeof v !== 'object') return {};
  // tags copied from default group names in the other language read in this one (i18n savedName)
  for (const k of Object.keys(v)) if (Array.isArray(v[k])) v[k] = [...new Set(v[k].map(savedName))];
  return v; } catch { return {}; }
}
let typed = load();
let bookmarks = new Map(); // symbol → Set of group names
let bookmarkSignature = '';

function changed() { if (hasWindow) window.dispatchEvent(new Event('symbol-tags')); }
function save() { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(typed)); } catch(e) { typed=load();if(hasWindow)alert(l10n("ui.7f3d221d1852")+e.message); } changed(); }
if (hasWindow) addEventListener('storage', e => { if (e.key === KEY) { typed = load(); changed(); } if(e.key===ORDER_KEY){tagOrder=readOrder();changed();} if(e.key===CATALOG_KEY){catalog=readCatalog();changed();} });

// Called by whichever window holds the bookmark list. Emits only when the groups really changed (no feedback loop).
export function setBookmarkTags(items, names = {}) {
  const next = new Map();
  for (const item of items || []) {
    const name = savedName(String(names?.[item.color] || item.color || '').trim());
    if (!item.symbol || !name) continue;
    if (!next.has(item.symbol)) next.set(item.symbol, new Set());
    next.get(item.symbol).add(name);
  }
  const signature = JSON.stringify([...next].map(([s, set]) => [s, [...set].sort()]).sort());
  if (signature === bookmarkSignature) return;
  bookmarkSignature = signature;
  bookmarks = next;
  changed();
}

export const typedTagsOf = s => typed[s] || [];
export const bookmarkTagsOf = s => [...(bookmarks.get(s) || [])];
// tags are the user's own labels, separate from bookmark groups: a symbol keeps its tags whether or not it is bookmarked
export function tagsOf(s) { return [...typedTagsOf(s)]; }
export const taggedSymbols = () => Object.keys(typed);
export const tagSortKey = s => tagsOf(s).slice().sort((a, b) => a.localeCompare(b, 'ko')).join(', ') || '￿'; // untagged last

// [{name, count, bookmark}] most used first
export function allTags() {
  const counts = new Map();
  for(const name of catalog)counts.set(name,0);
  for (const s of taggedSymbols()) for (const t of tagsOf(s)) counts.set(t, (counts.get(t) || 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count, bookmark: false }))
    .sort((a,b)=>{const ai=tagOrder.indexOf(a.name),bi=tagOrder.indexOf(b.name);return (ai<0?Infinity:ai)-(bi<0?Infinity:bi)||b.count-a.count||a.name.localeCompare(b.name,'ko');});
}

export function addTag(symbols, tag) {
  tag = String(tag || '').trim().slice(0, MAX_TAG);
  if (!tag) return;
  for (const s of symbols) typed[s] = [...new Set([...(typed[s] || []), tag])];
  save();
}
export function removeTag(symbols, tag) {
  for (const s of symbols) {
    const list = (typed[s] || []).filter(t => t !== tag);
    if (list.length) typed[s] = list; else delete typed[s];
  }
  save();
}
export function createTag(name){name=String(name||'').trim();if(!name||name.length>MAX_TAG)throw Error(l10n("ui.719d7565648c"));catalog.add(name);saveCatalog();changed();}
export function renameTag(oldName,newName){newName=String(newName||'').trim();if(!newName||newName.length>MAX_TAG)throw Error(l10n("ui.719d7565648c"));if(oldName===newName)return;for(const s of Object.keys(typed))typed[s]=[...new Set(typed[s].map(t=>t===oldName?newName:t))];catalog.delete(oldName);catalog.add(newName);saveCatalog();save();}
export function deleteTag(tag) {catalog.delete(tag);saveCatalog();removeTag(Object.keys(typed), tag);}
if(hasWindow)addEventListener('storage',e=>{if(e.key===CATALOG_KEY){try{catalog=new Set(JSON.parse(e.newValue||'[]'));changed();}catch{}}});

// Symbols that satisfy the chosen tags. No tag chosen = no filter.
export function matchTags(symbols, chosen, mode = 'and') {
  if (!chosen.length) return symbols;
  return symbols.filter(s => {
    const has = new Set(tagsOf(s));
    if (mode === 'or') return chosen.some(t => has.has(t));
    if (mode === 'not') return !chosen.some(t => has.has(t));
    return chosen.every(t => has.has(t));
  });
}

// One chip row, used by both the screener and the bookmark list. state = {chosen: Set<string>, mode, count?, hideWhenEmpty?}.
// The search box keeps focus while chips change; only the chips are redrawn.
export function paintTagFilter(host, state, onChange) {
  if (!host) return;
  if (!host.dataset.ready) {
    host.dataset.ready = '1';
    host.innerHTML = `<details class="tf-picker"><summary>${l10n("ui.8e8272e92be3")}</summary><div class="tf-menu"><input class="tf-search" type="search" placeholder="${l10n("ui.17d51796eee9")}" aria-label="${l10n("ui.17d51796eee9")}"><div class="tf-options"></div><span class="tf-empty"></span></div></details><span class="tf-chips tf-selected"></span>` +
      `<select class="tf-mode" aria-label="${l10n("ui.12fc61b75c09")}">` + TAG_MODES.map(([v, l]) => '<option value="' + v + '">' + l + '</option>').join('') + '</select>' +
      `<button type="button" class="tf-clear">${l10n("ui.bf3e2aa4ca68")}</button><span class="tf-count"></span>`;
    document.addEventListener('pointerdown',e=>{const picker=host.querySelector('.tf-picker');if(picker?.open&&!host.contains(e.target))picker.open=false;});
    host.addEventListener('keydown',e=>{if(e.key==='Escape'){host.querySelector('.tf-picker').open=false;host.querySelector('summary').focus();}});
    host.querySelector('.tf-search')?.addEventListener('input', () => drawChips());
    host.querySelector('.tf-mode').addEventListener('change', e => { state.mode = e.target.value; onChange(); });
    host.querySelector('.tf-clear').addEventListener('click', () => { state.chosen.clear(); onChange(); });
    const chips=host.querySelector('.tf-chips');
    bindReorderPreview(chips,{selector:'.tf-chip',mime:'application/x-penny-tag',key:'data-tag'});
    chips.addEventListener('dragstart',e=>{const b=e.target.closest('.tf-chip');if(!b)return;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-penny-tag',b.dataset.tag);});
    chips.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('application/x-penny-tag'))e.preventDefault();});
    chips.addEventListener('drop',e=>{const b=e.target.closest('.tf-chip');if(!b)return;const from=e.dataTransfer.getData('application/x-penny-tag');if(!from)return;e.preventDefault();e.stopPropagation();reorderTags(from,b.dataset.tag,!!e.pennyDropAfter);onChange();});
    chips.addEventListener('contextmenu',async e=>{
      const b=e.target.closest('.tf-chip');if(!b)return;e.preventDefault();e.stopPropagation();
      const name=b.dataset.tag,items=[],hasTyped=Object.values(typed).some(tags=>tags.includes(name));
      if(hasTyped)items.push({label:l10n("ui.ef9931f27251"),danger:true,run:()=>{if(confirm('"'+name+l10n("ui.f999446b17d6"))){deleteTag(name);state.chosen.delete(name);onChange();}}});
      if(b.classList.contains('bm'))items.push(...(state.bookmarkActions?.(name)||[{label:l10n("ui.06f0661b64f4"),disabled:true}]));
      const {popupMenu}=await import('./popup-menu.mjs');
      if(b.isConnected)popupMenu(b,items,{label:l10n("ui.16b48cb66813"),at:{x:e.clientX,y:e.clientY}});
    });
    host.addEventListener('click', e => {
      const b = e.target.closest('.tf-chip'); if (!b) return;
      const t = b.dataset.tag; state.chosen.has(t) ? state.chosen.delete(t) : state.chosen.add(t); onChange();
    });
  }
  host.querySelector('.tf-mode').value = state.mode;
  drawChips();
  function drawChips() {
    const tags = allTags();
    for (const t of [...state.chosen]) if (!tags.some(x => x.name === t)) state.chosen.delete(t);
    const q = (host.querySelector('.tf-search')?.value || '').trim().toLowerCase();
    const shown = tags.filter(t => !q || t.name.toLowerCase().includes(q) || state.chosen.has(t.name));
    host.querySelector('.tf-options').innerHTML = shown.map(t =>
      '<button type="button" class="tf-chip' + (state.chosen.has(t.name) ? ' on' : '') + (t.bookmark ? ' bm' : '') + '" aria-pressed="'+state.chosen.has(t.name)+'" data-tag="' + esc(t.name) + '" title="' + (t.bookmark ? l10n("ui.c2f09640105c") : l10n("ui.d35a25ccb409")) + '">' + (state.chosen.has(t.name)?'✓ ':'')+esc(t.name) + ' <small>' + t.count + '</small></button>').join('');
    host.querySelector('.tf-chips').innerHTML=[...state.chosen].map(t=>'<button type="button" class="tf-chip on" data-tag="'+esc(t)+'" aria-label="'+esc(t)+l10n("ui.2c9c3b2c4e29")+esc(t)+' ×</button>').join('');
    const empty = !tags.length, filtering = state.chosen.size > 0;
    const message = empty ? l10n("ui.451ad32c6008") : shown.length ? '' : l10n("ui.e41cc734300f");
    host.querySelector('.tf-empty').textContent = message;
    host.querySelector('.tf-count').textContent = filtering && state.count != null ? state.count + l10n("ui.dfa8d7c91e2b") : '';
    if (host.querySelector('.tf-search')) host.querySelector('.tf-search').hidden = empty;
    host.hidden = false;
    host.querySelector('.tf-mode').hidden = !filtering;
    host.querySelector('.tf-clear').hidden = !filtering;
  }
}

// Small dialog: tick tags for the given symbols, or type a new one. Bookmark groups are shown but come from the bookmark list.
let dlg = null;
export function openTagDialog(symbols, x, y) {
  if (!hasWindow || !symbols.length) return;
  if(dlg){dlg.close();dlg.remove();}
  dlg = document.createElement('dialog');
  dlg.className = 'tag-dialog';
  dlg.setAttribute('role', 'dialog');
  const draw = () => {
    const tags = allTags();
    const rows = tags.map(({ name }) => {
      const covered = symbols.filter(s => tagsOf(s).includes(name)).length;
      const onlyBookmark = symbols.every(s => !typedTagsOf(s).includes(name) && bookmarkTagsOf(s).includes(name));
      const checked = covered === symbols.length;
      const note = onlyBookmark ? ` <small>${l10n("ui.c2f09640105c")}</small>` : covered && covered < symbols.length ? ' <small>' + covered + '/' + symbols.length + '</small>' : '';
      return '<div class="td-row"><label><input type="checkbox" data-tag="' + esc(name) + '"' + (checked ? ' checked' : '') + (onlyBookmark ? ' disabled' : '') + '>' + esc(name) + note + '</label><button type="button" class="td-del" data-del="' + esc(name) + '" title="' + esc(name) + l10n("menus.1f5eb64443c8") + '">×</button></div>';
    }).join('');
    dlg.innerHTML = `<h2 class="td-head">${l10n("ui.da22a86337ac")} ` + symbols.length + `${l10n("ui.df09d99bf794")}</h2><div class="td-list">` + (rows || `<p class="td-none">${l10n("ui.bba9079d1c82")}</p>`) + '</div>' +
      `<div class="td-new"><input placeholder="${l10n("ui.1bc1b4a87f57")}" maxlength="` + MAX_TAG + `"><button type="button">${l10n("ui.579429953675")}</button></div>` +
      `<button type="button" class="td-close">${l10n("ui.94b7dba15907")}</button>`;
    for (const b of dlg.querySelectorAll('.td-del')) b.onclick = () => { const name = b.dataset.del; if (confirm('‘' + name + l10n("menus.410bdda53926"))) { deleteTag(name); draw(); } };
    for (const c of dlg.querySelectorAll('input[type=checkbox]')) c.onchange = () => { c.checked ? addTag(symbols, c.dataset.tag) : removeTag(symbols, c.dataset.tag); draw(); };
    const input = dlg.querySelector('.td-new input');
    const add = () => { if (input.value.trim()) { addTag(symbols, input.value); draw(); dlg.querySelector('.td-new input').focus(); } };
    dlg.querySelector('.td-new button').onclick = add;
    input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
    dlg.querySelector('.td-close').onclick = () => {const old=dlg;dlg=null;old.close();old.remove();};
  };
  draw();
  document.body.append(dlg);
  dlg.show();
  // at the click point, kept inside the window
  dlg.style.margin='0';dlg.style.left=Math.max(8,Math.min(innerWidth-dlg.offsetWidth-8,x||0))+'px';dlg.style.top=Math.max(8,Math.min(innerHeight-dlg.offsetHeight-8,y||0))+'px';
  dlg.querySelector('.td-new input').focus();
}
