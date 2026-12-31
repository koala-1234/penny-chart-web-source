import {t as l10n,language} from "./i18n.mjs";
// Indicator picker, organised: folders (one level) you can create / rename / reorder / delete, indicators you can put in any order inside a folder, labels (tags) with an automatic "etc" bucket for what has none, an organise mode to pick several indicators and move / label them at once, export / import of the whole set-up, colour bookmarks that pull indicators up into a
// "favourites" strip above the folders, drag & drop or a menu to move indicators between folders, and the user's own
// script library as folders of its own. The chart engine's picker (vendor widget) stays the shell: its search box,
// "running studies" list and Done button are kept; only the indicator list is replaced by this view.
import {LIBRARY, LIB_SOURCES, loadLibraryCode, LIB_NEEDS, NEED_LABELS} from './script-library/index.mjs';
import {savedScripts, exportSavedScripts, linkSavedScript, renameSavedScript, deleteSavedScript, storeScript} from './script-ui.mjs';
import {readScriptFile} from './script-file.mjs';
import {retainDroppedPine} from './local-script-import.mjs';
import {popupMenu} from './popup-menu.mjs';
import {openShortcutPop,keyHint} from './shortcut-pop.mjs';

const KEY = 'penny.indicators.org.v1';
const COLORS = [['red', '#ef5350', l10n("ui.013ec9131436")], ['orange', '#ff9800', l10n("ui.adde156cc30b")], ['yellow', '#fdd835', l10n("ui.4e982834d5a3")], ['green', '#26a69a', l10n("ui.0f4913ab685f")], ['blue', '#4f8cff', l10n("ui.5ed07479ecc4")], ['purple', '#a77bff', l10n("ui.47576cd9781e")], ['pink', '#ff6fa8', l10n("ui.b95dce44aeb0")]];
const COLOR_HEX = Object.fromEntries(COLORS.map(c => [c[0], c[1]]));
const COLOR_ORDER = Object.fromEntries(COLORS.map((c, i) => [c[0], i]));
// 3.2.87: 코인 = the coin chart layers (coin-flow-indicator.mjs), first so they are not lost among the 125 built-ins
const COIN_IDS = new Set(['coin-flow','coin-flow-layer']);
// 3.4.3: 선물 포지션 = the CFTC COT pane (cot-indicator.mjs), its own open group so it is found without searching
const MARKET_IDS = new Set(['cftc-cot']);
const SYSTEM = { 'sys:coin': language==='en'?'Coin':'코인', 'sys:market': language==='en'?'Futures positioning':'선물 포지션', 'sys:builtin': l10n("ui.8466e2620dff"), 'sys:scripts': l10n("ui.dc4f58a1e3ab"), 'sys:addons': l10n('options.addons') };
for (const [k, v] of Object.entries(LIB_SOURCES)) SYSTEM['lib:' + k] = v.title;
SYSTEM['lib:user']=l10n("ui.5f46bb977069");
const SYSTEM_ORDER = Object.keys(SYSTEM);
const CHUNK = 120;   // rows drawn per group before "show more"

const ETC = l10n("ui.44650a9694ba");   // the bucket of indicators that have no label
const blank = () => ({ folders: [], folderNames:{}, indicatorNames:{}, assign: {}, colors: {}, open: {}, hidden: {}, filter: '', order: {}, tags: {}, tagFilter: '' });
let state = blank();
try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v === 'object') state = { ...blank(), ...v }; } catch { /* storage blocked */ }
for (const k of ['folderNames','indicatorNames','assign', 'colors', 'open', 'hidden', 'order', 'tags']) if (!state[k] || typeof state[k] !== 'object' || Array.isArray(state[k])) state[k] = {};
if (!Array.isArray(state.folders)) state.folders = [];
for (const fo of state.folders) delete fo.parent;   // folders are one level: a sub folder from an earlier build is a folder of its own again
const views=new Set();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked */ } for(const view of views)view(); };
const refreshSharedState=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&typeof v==='object'&&!Array.isArray(v)){state={...blank(),...v};for(const k of ['folderNames','indicatorNames','assign','colors','open','hidden','order','tags'])if(!state[k]||typeof state[k]!=='object'||Array.isArray(state[k]))state[k]={};if(!Array.isArray(state.folders))state.folders=[];for(const view of views)view();}}catch{}};
window.addEventListener('storage',e=>{if(e.key===KEY)refreshSharedState();});
window.addEventListener('focus',refreshSharedState);
export function pinImportedIndicator(id){delete state.assign['l:'+id];state.filter='';state.open.fav=true;persist();}
// 3.2.45: an indicator's own shortcut (ind_<row key>) switches it on / off on the active chart, like a click on its row
export async function toggleIndicatorByKey(key){
  const chart=widgetFor()?.chart,status=document.querySelector('#status'),say=t=>{if(status)status.textContent=t;};
  if(!chart){say(l10n("ui.a21194b2b733"));return false;}
  let id='',name=state.indicatorNames[key]||'';
  if(key.startsWith('b:'))id=key.slice(2);
  else if(key.startsWith('l:')){
    const lib=LIBRARY.find(l=>l.id===key.slice(2));if(!lib)return false;name||=lib.name;
    const saved=exportSavedScripts().find(s=>s.lib===lib.id);
    if(saved)id='script-'+saved.id;
    else{const r=await storeScript({name,code:await loadLibraryCode(lib.id),id:'lib-'+lib.id,lang:'pine',lib:lib.id});chart.addIndicator(r.indicatorId);say(l10n("ui.d2c876515416")+name);window.desktopUI?.save?.();return true;}
  }else return false;
  const on=(chart.indicators?.()||[]).filter(i=>i.indicatorId===id);name||=on[0]?.name||savedScripts().find(s=>s.indicatorId===id)?.name||id;
  if(on.length){for(const i of on)chart.removeIndicator(i.id);say(l10n("ui.229482a8b155")+name);}else{chart.addIndicator(id);say(l10n("ui.d2c876515416")+name);}
  window.desktopUI?.save?.();return true;
}
const newFolderId = () => 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const folderName = id => state.folderNames[id] || SYSTEM[id] || state.folders.find(f => f.id === id)?.name || '';
const isFolder = id => id==='root' || !!SYSTEM[id] || state.folders.some(f => f.id === id);
const userFolder = id => state.folders.find(f => f.id === id) || null;
const GROUPED = id => id === 'sys:builtin' || id === 'lib:lux';   // folders drawn with the engine's categories / the Lux families as headings
// labels: the ones you attach, plus the engine's category of a built-in indicator as an automatic one; no label at all = "기타"
const userTags = key => (Array.isArray(state.tags[key]) ? state.tags[key] : []);
const autoTag = it => (it.group && it.group !== 'Other' ? it.group : '');
const tagsOf = it => { const t = [...userTags(it.key)], a = autoTag(it); if (a && !t.includes(a)) t.push(a); return t; };
const hasTag = (it, t) => (t === ETC ? tagsOf(it).length === 0 : tagsOf(it).includes(t));
const tagHue = t => { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const rankOf = folder => { const o = state.order[folder]; if (!Array.isArray(o)) return null; const m = new Map(); o.forEach((k, i) => m.set(k, i)); return m; };
// your own order first (what you dragged / moved up and down), everything else by name after it
const sortRows = (rows, folder) => { const m = rankOf(folder), at = x => (m && m.has(x.key) ? m.get(x.key) : 1e9); return rows.sort((a, b) => at(a) - at(b) || a.name.localeCompare(b.name)); };
const EXPORT_APP = 'penny-indicator-org';

const css = `
.oac-pick__list.org-on>:not(.org){display:none!important}
.oac-pick__list.org-hide{display:none!important}
.org{display:flex;flex-direction:column;gap:2px;font-size:13px;user-select:none;width:100%;min-width:0;max-width:100%;box-sizing:border-box}
.org>*{min-width:0;max-width:100%;box-sizing:border-box}
.oac-pick__list.org-on{overflow-x:hidden}
.org-row .name{min-width:0}
.org-row{padding-right:12px}
.org button{font:inherit;color:inherit}
.org-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:2px 2px 6px}
.org-chip{width:16px;height:16px;border-radius:5px;border:1px solid rgba(127,127,127,.45);cursor:pointer;padding:0;background:transparent;position:relative}
.org-chip.on{outline:2px solid currentColor;outline-offset:1px}
.org-chip.all{width:auto;padding:0 7px;font-size:11px;opacity:.85}
.org-btn{border:1px solid rgba(127,127,127,.35);background:transparent;border-radius:6px;padding:2px 8px;font-size:12px;cursor:pointer;opacity:.9}
.org-btn:hover{background:rgba(127,127,127,.18)}
.org-grow{flex:1}
.org-target{font-size:11.5px;line-height:1.4;color:#a0a0a0;padding:0 4px 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.org-findrow{display:flex;align-items:stretch;gap:8px;flex-shrink:0}.org-findrow .oac-pick__find{flex:1 1 auto;min-width:0;width:auto!important;margin:0}
.org-lab{flex:none;margin-left:0;padding:0 14px;border-radius:6px;border:1px solid #3a3a3a;background:#232323;color:#e6e6e6;font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}.org-lab:hover{background:#2e2e2e;border-color:#4a4a4a}
.org-msg{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);max-width:calc(100% - 32px);z-index:100001;box-sizing:border-box;font-size:12px;line-height:1.4;padding:7px 14px;border-radius:9px;color:#a6e9c6;background:#12281d;border:1px solid #2f6e50;box-shadow:0 6px 20px rgba(0,0,0,.45);pointer-events:none;opacity:0;transition:opacity .15s}
.org-msg:not(:empty){opacity:1}
.org-msg.bad{color:#ffb9b9;background:#2b1618;border-color:#80343b}
.org-fold{display:flex;align-items:center;gap:6px;padding:7px 6px;margin-top:6px;border-radius:7px;cursor:pointer;font-weight:600;background:rgba(127,127,127,.12)}
.org-fold:hover{background:rgba(127,127,127,.2)}
.org-fold.drop{outline:2px dashed #4f8cff}
.org-fold .arrow{display:inline-block;width:12px;opacity:.7;font-size:11px}
.org-fold .count{font-weight:400;opacity:.6;font-size:12px}
.org-fold .grow{flex:1}
.org-fold .note{font-size:11px;font-weight:400;opacity:.6;color:#ffd23f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.org-fold .more,.org-row .more{flex:0 0 24px;opacity:.6;border:0;border-radius:4px;background:transparent;cursor:pointer;padding:2px 4px;font-size:18px;line-height:20px}
.org-fold:hover .more,.org-row:hover .more,.org-fold .more:focus,.org-row .more:focus{opacity:.85}
.org-sub{display:flex;align-items:center;gap:6px;padding:5px 8px 3px 20px;font-size:11px;text-transform:uppercase;letter-spacing:.04em;opacity:.65;cursor:pointer}
.org-row{display:flex;align-items:center;gap:8px;padding:6px 8px 6px 14px;border-radius:7px;cursor:pointer}
.org-row:hover,.org-row.is-hot,.org-row.is-active{background:rgba(127,127,127,.2)}
.org-row.is-busy .org-sw{opacity:.5}
.org-row .name{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.org-row .tag{font-size:11px;opacity:.55;white-space:nowrap}
.org-row .tag.need{opacity:.9;color:#ffd23f;border:1px solid rgba(255,210,63,.45);border-radius:3px;padding:0 4px;margin-left:4px}
.org-row .on{font-size:11px;color:#6aa5ff;white-space:nowrap}
.org-row.is-on .name{color:#8fbaff;font-weight:600}
.org-sw{flex:0 0 auto;position:relative;width:30px;height:16px;border-radius:9px;background:rgba(127,127,127,.4);font-size:9px;line-height:16px;text-align:right;padding-right:5px;box-sizing:border-box;color:#fff;transition:background .12s}
.org-sw::after{content:'';position:absolute;left:2px;top:2px;width:12px;height:12px;border-radius:50%;background:#fff;transition:left .12s}
.org-sw.is-on{background:#3b82f6;text-align:left;padding-left:5px;padding-right:0}
.org-sw.is-on::after{left:16px}
.org-dot{width:12px;height:12px;border-radius:4px;border:1px solid rgba(127,127,127,.5);background:transparent;padding:0;flex:none;cursor:pointer}
.org-row:not(.starred) .org-dot{opacity:.35}
.org-row:hover .org-dot{opacity:1}
.org-row.starred .org-dot{border-color:transparent}
.org-empty{padding:8px 14px;opacity:.55;font-size:12px}
.org-more{margin:4px 14px;align-self:flex-start}
.org-pop{position:fixed;z-index:100000;min-width:170px;max-width:260px;padding:5px;border-radius:9px;background:#1f1f1f;color:#e8e8e8;border:1px solid rgba(127,127,127,.4);box-shadow:0 8px 28px rgba(0,0,0,.45);font-size:13px}
.org-pop button{display:flex;width:100%;align-items:center;gap:8px;text-align:left;border:0;background:transparent;padding:6px 9px;border-radius:6px;cursor:pointer;color:inherit}
.org-pop button:hover{background:rgba(127,127,127,.25)}
.org-pop button:disabled{opacity:.4;cursor:default;background:transparent}
.org-pop .sep{height:1px;background:rgba(127,127,127,.3);margin:4px 2px}
.org-pop .title{padding:4px 9px;font-size:11px;opacity:.6}
.org-pop .sw{display:flex;gap:6px;padding:6px 8px}
.org-pop .sw i{width:18px;height:18px;border-radius:5px;cursor:pointer;border:1px solid rgba(127,127,127,.4)}
.org-pop input{width:100%;box-sizing:border-box;background:#141414;color:inherit;border:1px solid rgba(127,127,127,.45);border-radius:6px;padding:5px 8px;font:inherit}
.org-fold input{flex:1;background:#141414;color:inherit;border:1px solid rgba(127,127,127,.5);border-radius:6px;padding:2px 6px;font:inherit}
.org-fold[draggable=true]{cursor:grab}
.org-chk{flex:none;width:15px;height:15px;box-sizing:border-box;border:1px solid rgba(127,127,127,.65);border-radius:4px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1}
.org-row.is-sel{background:rgba(79,140,255,.24)}
.org-row.is-sel .org-chk{background:#3b82f6;border-color:#3b82f6;color:#fff}
.org-btn.on{background:rgba(79,140,255,.28);border-color:#4f8cff}
.org-info{font-size:12px;opacity:.85;padding:0 4px}
.org-pop{max-height:62vh;overflow:auto}
.org-pop textarea{width:100%;box-sizing:border-box;min-height:120px;background:#141414;color:inherit;border:1px solid rgba(127,127,127,.45);border-radius:6px;padding:6px 8px;font:12px/1.4 monospace}
.org-row.drop-before{box-shadow:inset 0 2px 0 #4f8cff}
.org-row.drop-after{box-shadow:inset 0 -2px 0 #4f8cff}
.oac-pick.org-popup .oac-dialog__head{display:none}
.oac-pick.org-popup .oac-dialog__body{padding-top:10px}
`;
const ensureStyle = () => { if (!document.getElementById('org-style')) { const s = document.createElement('style'); s.id = 'org-style'; s.textContent = css; document.head.append(s); } };

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

// ---------- the chart the picker belongs to ----------
const widgetFor = () => window.grid?.active?.()?.widget || null;

// ---------- popovers ----------
let pop = null;
const closePop = () => { if (pop) { clearTimeout(pop.timer); pop.el.remove(); for (const [t, fn] of pop.listeners) pop.doc.removeEventListener(t, fn, true); pop = null; } };
// In the attached dropdown, Escape closes the little menu before the engine's picker.
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&pop?.doc===document){e.preventDefault();e.stopPropagation();closePop();}},true);
function openPop(anchor, build, opts = {}) {
  closePop();
  const doc = anchor.ownerDocument || document, win = doc.defaultView || window;
  if (!doc.getElementById('org-style')) { const st = doc.createElement('style'); st.id = 'org-style'; st.textContent = css; doc.head.append(st); }
  const box = el('div', 'org-pop'); build(box);
  doc.body.append(box);
  const r = anchor.getBoundingClientRect(), pw = box.offsetWidth, ph = box.offsetHeight;
  box.style.left = Math.max(6, Math.min(win.innerWidth - pw - 6, opts.right ? r.right - pw : r.left)) + 'px';
  box.style.top = Math.max(6, Math.min(win.innerHeight - ph - 6, r.bottom + 4)) + 'px';
  const state = { el: box, doc, timer: 0, listeners: [] };
  const on = (t, fn) => { doc.addEventListener(t, fn, true); state.listeners.push([t, fn]); };
  on('pointerdown', e => { if (!box.contains(e.target)) closePop(); });
  on('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); closePop(); } });
  // hover-away: a menu stays where it was opened and goes away shortly after the pointer leaves both it and its anchor
  if (opts.hoverClose !== false && !box.querySelector('input,textarea,select')) {
    const near = t => !!t && typeof t.nodeType === 'number' && (box.contains(t) || anchor.contains(t));
    const arm = () => { if (!state.timer) state.timer = setTimeout(() => { state.timer = 0; if (pop === state) closePop(); }, 450); };
    const disarm = () => { clearTimeout(state.timer); state.timer = 0; };
    on('pointermove', e => { if (near(e.target)) disarm(); else arm(); });
  }
  pop = state;
  return box;
}
const item = (box, label, fn, extra) => { const b = el('button', extra || '', label); b.type = 'button'; b.onclick = e => { e.stopPropagation(); closePop(); fn(); }; box.append(b); return b; };
const sep = box => box.append(el('div', 'sep'));
function askName(anchor, title, value, done) {
  openPop(anchor, box => {
    box.append(el('div', 'title', title));
    const inp = el('input'); inp.value = value || ''; inp.maxLength = 40; inp.spellcheck = false; box.append(inp);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const v = inp.value.trim(); closePop(); if (v) done(v); } e.stopPropagation(); });
    setTimeout(() => { inp.focus(); inp.select(); }, 0);
  });
}

// ---------- one dialog ----------
function attach(dialog, options={}) {
  const folderLabel=id=>options.folderNames?.[id]||folderName(id);
  if (dialog.__org) return; dialog.__org = true;dialog.dataset.indicatorOrganizer='true';refreshSharedState();
  ensureStyle();
  if (dialog.ownerDocument !== document) dialog.classList.add('org-popup');   // own window already has a title bar: drop the duplicate heading + close box
  const list = dialog.querySelector('.oac-pick__list'), find = dialog.querySelector('.oac-pick__find');
  if (!list || !find) return;
  const host = el('div', 'org-host');
  { const cs = getComputedStyle(list); for (const k of ['flex', 'overflowX', 'overflowY', 'minHeight', 'maxHeight', 'height', 'padding', 'margin']) host.style[k] = cs[k]; }
  list.before(host); list.classList.add('org-hide');
  let root = null, msgTimer = 0, rendering = false, pending = 0, activeKey = '';
  let editMode = false;   // organise mode: a click selects an indicator instead of switching it on / off
  const sel = new Set();
  const widget = () => widgetFor(), chartOf = () => widget()?.chart;
  const targetText = () => {
    if(options.onSelect)return l10n('org.pickHint');
    try {
      const g = window.grid, a = g?.active?.(), cells = g?.cells?.() || [], w = a?.widget;
      if (!w) return '';
      const n = cells.length > 1 ? l10n("ui.9ce6ed5fa4a9") + (cells.indexOf(a) + 1) + ' · ' : '';
      return l10n("ui.d3c95b09b60f") + n + (typeof w.symbol === 'function' ? w.symbol() : '') + (typeof w.interval === 'function' ? ' ' + w.interval() : '');
    } catch { return ''; }
  };
  let toast = null;
  const getToast = () => { if (!toast || !toast.isConnected) { toast = el('div', 'org-msg'); dialog.append(toast); } return toast; };
  const msg = (t, bad) => { const m = getToast(); m.textContent = t || ''; m.className = 'org-msg' + (bad ? ' bad' : ''); clearTimeout(msgTimer); if (t) msgTimer = setTimeout(() => { if (m.isConnected) m.textContent = ''; }, bad ? 6500 : 2600); };
  dialog.addEventListener('dragover',e=>{if(![...(e.dataTransfer?.types||[])].includes('Files'))return;e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';},true);
  dialog.addEventListener('drop',e=>{const files=[...(e.dataTransfer?.files||[])];if(!files.length)return;e.preventDefault();e.stopPropagation();void(async()=>{for(const file of files){try{msg(l10n("ui.4b07709b0230"));const loaded=await readScriptFile(file);if(loaded.lang!=='pine')throw Error(l10n("ui.ac449ce72a50"));const r=await storeScript(loaded);await retainDroppedPine({name:r.item.name,code:loaded.code,scriptId:r.item.id});msg(l10n("ui.3e22755baf47")+r.item.name);schedule();}catch(error){msg(error.message,true);}}})();},true);

  // what the engine rendered: rows (id, name, category)
  const engineRows = () => {
    const rows = []; let cat = '';
    for (const n of list.children) {
      if (n.classList.contains('org')) continue;
      if (n.classList.contains('oac-head')) { cat = n.textContent.trim(); continue; }
      if (n.classList.contains('oac-pick__row') && n.dataset.id) rows.push({ id: n.dataset.id, name: n.querySelector('.oac-pick__name')?.textContent || n.dataset.id, category: cat });
    }
    return rows;
  };
  let counts = new Map();
  const refreshCounts = () => { counts = new Map(); try { for (const i of chartOf()?.indicators?.() || []) counts.set(i.indicatorId, (counts.get(i.indicatorId) || 0) + 1); } catch { /* chart closing */ } };
  const countOf = id => counts.get(id) || 0;

  function model() {
    refreshCounts();
    const saved = new Map(savedScripts().map(s => [s.indicatorId, s]));
    const libSaved = new Map();   // library id -> indicatorId of its saved copy
    for (const s of saved.values()) if (s.lib) libSaved.set(s.lib, s.indicatorId);
    const items = options.items ? options.items().filter(it=>!state.hidden[it.key]&&!state.hidden[it.id]) : [];
    if(!options.items)for (const r of engineRows()) {
      const s = saved.get(r.id);
      if (window.pennyAddons?.usable(r.id) === false) continue;   // its add-on is off
      if (s?.lib) continue;                       // shown through its library row
      if (state.hidden[r.id]) continue;           // deleted this session
      items.push({ key: 'b:' + r.id, id: r.id, name: s ? s.name : r.name, sub: s ? l10n('organizer.scriptTag') : r.category, group: s || r.id.startsWith('addon-') ? '' : r.category, def: s ? 'root' : r.id.startsWith('addon-') ? 'sys:addons' : COIN_IDS.has(r.id) ? 'sys:coin' : MARKET_IDS.has(r.id) ? 'sys:market' : 'sys:builtin', script: s || null, sid: r.id, count: countOf(r.id) });
    }
    if(!options.items)for (const l of LIBRARY) if(!state.hidden['l:'+l.id])items.push({ key: 'l:' + l.id, id: l.id, name: l.name, sub: l.group, group: l.group, def: l.source==='user'?'root':'lib:' + l.source, lib: l, sid: libSaved.get(l.id) || '', count: libSaved.has(l.id) ? countOf(libSaved.get(l.id)) : 0 });
    for (const it of items) { it.name = state.indicatorNames[it.key] || it.name; const a = state.assign[it.key]; it.folder = a && isFolder(a) ? a : it.def; it.color = state.colors[it.key] || ''; }
    return items;
  }

  // ---------- actions ----------
  async function add(it, rowEl) {
    let busyTimer = 0;
    const chart = chartOf(); if (!chart) { msg(l10n("ui.a21194b2b733"), true); return; }
    try {
      if (it.lib) {
        const saved=savedFor(it);
        if(saved){chart.addIndicator('script-'+saved.id);msg(l10n("ui.d2c876515416")+it.name);window.desktopUI?.save?.();return;}
        busyTimer = setTimeout(() => rowEl?.classList.add('is-busy'), 300); msg('"' + it.name + l10n("ui.5836f2eca66e"));
        const code = await loadLibraryCode(it.lib.id);
        const r = await storeScript({ name: it.name, code, id: 'lib-' + it.lib.id, lang: 'pine', lib: it.lib.id });
        chart.addIndicator(r.indicatorId);
        msg(l10n("ui.d2c876515416") + it.name + (r.warnings?.length ? l10n("ui.bb8e25546275") + r.warnings.length + l10n("ui.3c593db6dee0") : ''));
      } else { chart.addIndicator(it.id); msg(l10n("ui.d2c876515416") + it.name); }
      window.desktopUI?.save?.();
    } catch (e) { msg(l10n("ui.9910f1a6a7ea") + String(e.message || e).split('\n')[0].slice(0, 120), true); }
    finally { clearTimeout(busyTimer); rowEl?.classList.remove('is-busy'); schedule(); }
  }
  // Click on a row switches it on / off: off removes every instance of it from this chart (and from the other visible charts when
  // "apply to all visible charts" is on), instead of piling up another copy.
  function remove(it) {
    const chart = chartOf(); if (!chart) return;
    const widgets = window.indicatorScope?.all?.() ? (window.grid?.cells?.() || []).map(c => c.widget).filter(w => w && !w.isDestroyed) : [];
    const charts = new Set([chart, ...widgets.map(w => w.chart).filter(Boolean)]);
    let n = 0;
    for (const c of charts) { try { for (const i of (c.indicators?.() || []).filter(x => x.indicatorId === it.sid)) { c.removeIndicator(i.id); n++; } } catch { /* chart closing */ } }
    msg(n ? l10n("ui.229482a8b155") + it.name : l10n("ui.58f07b80d997"), !n);
    window.desktopUI?.save?.(); schedule();
  }
  const inflight = new Set();
  const toggle = async (it, rowEl) => {
    if (inflight.has(it.key)) return;   // a slow add (library script) is still running: a second click must not add a second copy
    inflight.add(it.key);
    try { if (it.count && it.sid) remove(it); else await add(it, rowEl); } finally { inflight.delete(it.key); }
  };
  const rowOf = key => [...(root?.querySelectorAll('.org-row') || [])].find(x => x.dataset.key === key) || null;
  const activate = key => { const it=lastItems.find(x=>x.key===key);if(!it)return;if(options.onSelect){activeKey=key;schedule();options.onSelect(it);}else void toggle(it,rowOf(key)); };
  let lx = -1, ly = -1;
  const hot = () => {
    if (lx < 0 || !host.isConnected) return;
    const doc = host.ownerDocument || document, el = doc.elementFromPoint(lx, ly);
    const row = el && typeof el.closest === 'function' ? el.closest('.org-row') : null;
    for (const r of host.querySelectorAll('.org-row.is-hot')) if (r !== row) r.classList.remove('is-hot');
    if (row && host.contains(row)) row.classList.add('is-hot');
  };
  host.addEventListener('pointermove', e => { lx = e.clientX; ly = e.clientY; hot(); }, true);
  host.addEventListener('pointerleave', () => { lx = -1; for (const r of host.querySelectorAll('.org-row.is-hot')) r.classList.remove('is-hot'); });
  let downRow = null;
  host.addEventListener('pointerdown', e => {
    const r = e.target && typeof e.target.closest === 'function' ? e.target.closest('.org-row') : null;
    downRow = r && e.button === 0 && !e.target.closest('button') ? { key: r.dataset.key, sec: r.dataset.sec || '', top: r.getBoundingClientRect().top, x: e.clientX, y: e.clientY } : null;
  }, true);
  host.addEventListener('pointerup', e => {
    const d = downRow; downRow = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
    if (editMode) { if (sel.has(d.key)) sel.delete(d.key); else sel.add(d.key); schedule(); return; }
    anchor = { key: d.key, sec: d.sec, top: d.top, ts: Date.now() };
    activate(d.key);
  }, true);
  host.addEventListener('pointercancel', () => { downRow = null; }, true);
  dialog.__org = { activate, render: () => render(), state: () => ({ downRow, inflight: [...inflight], items: lastItems.length }) };
  const setColor = (it, c) => { if (c) state.colors[it.key] = c; else delete state.colors[it.key]; persist(); schedule(); };
  const moveTo = (it, folder) => { if (folder === it.def) delete state.assign[it.key]; else state.assign[it.key] = folder; persist(); schedule(); };
  const moveMany = (its, folder) => {
    for (const it of its) { if (folder === it.def) delete state.assign[it.key]; else state.assign[it.key] = folder; }
    if (editMode) sel.clear();
    persist(); schedule();
    if (its.length > 1) msg(its.length + l10n("ui.468addb3ed27") + folderLabel(folder) + l10n("ui.d268a2bf5511"));
  };
  const createFolder = (name, then) => { const f = { id: newFolderId(), name: name.slice(0, 40) }; state.folders.push(f); state.open[f.id] = true; persist(); then?.(f.id); schedule(); return f.id; };
  const deleteFolder = id => {
    if (!userFolder(id)) return;
    state.folders = state.folders.filter(x => x.id !== id);
    for (const k of Object.keys(state.assign)) if (state.assign[k] === id) delete state.assign[k];
    delete state.open[id]; delete state.order[id];
    persist(); schedule();
  };
  const shiftFolder = (id, dir) => {
    const a = state.folders, i = a.findIndex(x => x.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]]; persist(); schedule();
  };
  const placeFolder = (id, beforeId) => {   // drag a folder header onto another one: it goes in front of it
    const a = state.folders, fo = userFolder(id);
    if (!fo || id === beforeId) return;
    a.splice(a.indexOf(fo), 1);
    const j = a.findIndex(x => x.id === beforeId);
    if (j < 0) a.push(fo); else a.splice(j, 0, fo);
    persist(); schedule();
  };
  // ---- order of the indicators inside a folder (the whole folder's order is stored once you change it)
  const folderKeys = id => sortRows(lastItems.filter(i => i.folder === id), id).map(i => i.key);
  const shiftItem = (it, where) => {   // -1 up, 1 down, 'top', 'bottom' (among the rows you see: same heading in a grouped folder)
    const fo = it.folder, full = folderKeys(fo);
    const within = full.filter(k => { const x = lastItems.find(i => i.key === k); return x && (!GROUPED(fo) || (x.group || '') === (it.group || '')); });
    const i = within.indexOf(it.key); if (i < 0) return;
    const j = where === 'top' ? 0 : where === 'bottom' ? within.length - 1 : i + where;
    if (j < 0 || j >= within.length || j === i) return;
    const without = full.filter(k => k !== it.key); let pos = without.indexOf(within[j]); if (j > i) pos++;
    without.splice(pos, 0, it.key); state.order[fo] = without; persist(); schedule();
  };
  const placeAt = (its, target, after, rootDrop=false) => {   // drop on a row: the dragged ones go into the row's folder, in front of / behind it
    const fo = rootDrop?'root':target.folder, moving = new Set(its.map(x => x.key));
    if (moving.has(target.key)) return;
    for (const it of its) { if (fo === it.def) delete state.assign[it.key]; else state.assign[it.key] = fo; it.folder = fo; }
    const full = folderKeys(fo).filter(k => !moving.has(k)); let pos = full.indexOf(target.key); if (pos < 0) pos = full.length; else if (after) pos++;
    full.splice(pos, 0, ...its.map(x => x.key)); state.order[fo] = full;
    if (editMode) sel.clear();
    persist(); schedule();
  };
  // ---- export / import of the whole set-up (folders, order, labels, bookmarks): to move it to another PC
  function exportData() {
    const names = {}; for (const it of lastItems) if (it.script) names[it.key] = it.name;   // your own scripts get a new id on every PC: carry their names
    return { app: EXPORT_APP, version: 3, exportedAt: new Date().toISOString(), folders: state.folders.map(x => ({ id: x.id, name: x.name })), assign: state.assign, colors: state.colors, order: state.order, tags: state.tags, names };
  }
  function importData(text) {
    let d; try { d = JSON.parse(String(text || '')); } catch { return { ok: false, text: l10n("ui.607269da79f6") }; }
    if (!d || d.app !== EXPORT_APP || !Array.isArray(d.folders)) return { ok: false, text: l10n("ui.eb5418f00408") };
    const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
    const folders = [], seen = new Set();
    for (const x of d.folders.slice(0, 200)) { const id = str(x && x.id, 40), name = str(x && x.name, 40); if (id && name && !seen.has(id)) { seen.add(id); folders.push({ id, name }); } }
    // own scripts: match them to the scripts this PC has by name
    const keyMap = {};
    if (d.names && typeof d.names === 'object') for (const [k, nm] of Object.entries(d.names)) { const mine = lastItems.find(i => i.script && i.name === nm); if (mine) keyMap[k] = mine.key; }
    const rk = k => keyMap[k] || k;
    const assign = {}, colors = {}, order = {}, tags = {};
    if (d.assign && typeof d.assign === 'object') for (const [k, v] of Object.entries(d.assign)) if (typeof v === 'string' && (seen.has(v) || SYSTEM[v])) assign[rk(k)] = v;
    if (d.colors && typeof d.colors === 'object') for (const [k, v] of Object.entries(d.colors)) if (COLOR_HEX[v]) colors[rk(k)] = v;
    if (d.order && typeof d.order === 'object') for (const [fo, arr] of Object.entries(d.order)) if (Array.isArray(arr) && (seen.has(fo) || SYSTEM[fo])) order[fo] = arr.filter(k => typeof k === 'string').slice(0, 5000).map(rk);
    if (d.tags && typeof d.tags === 'object') for (const [k, arr] of Object.entries(d.tags)) { if (!Array.isArray(arr)) continue; const t = [...new Set(arr.map(x => str(x, 20).trim()).filter(x => x && x !== ETC))].slice(0, 12); if (t.length) tags[rk(k)] = t; }
    if (!confirm(l10n("ui.c419e710ec6f") + folders.length + l10n("ui.b7abf1220bb4") + Object.keys(colors).length + l10n("ui.12e0a930356f") + String.fromCharCode(10) + l10n("ui.e26773a6ff36"))) return { ok: false, text: l10n("ui.a5af559db3b6"), cancelled: true };
    state.folders = folders; state.assign = assign; state.colors = colors; state.order = order; state.tags = tags; state.tagFilter = '';
    for (const fo of folders) if (state.open[fo.id] === undefined) state.open[fo.id] = true;
    persist(); schedule();
    return { ok: true, text: l10n("ui.f08402071758") + folders.length + l10n("ui.b7abf1220bb4") + Object.keys(colors).length + l10n("ui.1e0fd2dd7f5a") };
  }
  dialog.__org.exportData = exportData; dialog.__org.importData = importData;

  function colorMenu(anchor, it) {
    openPop(anchor, box => {
      box.append(el('div', 'title', l10n("ui.f3606ed77c07")));
      const sw = el('div', 'sw');
      for (const [name, hex, label] of COLORS) { const i = el('i'); i.style.background = hex; i.title = label; if (it.color === name) i.style.outline = '2px solid #fff'; i.onclick = e => { e.stopPropagation(); closePop(); setColor(it, name); }; sw.append(i); }
      box.append(sw); if (it.color) item(box, l10n("ui.eab3ae28e53e"), () => setColor(it, ''));
    });
  }
  function moveMenu(anchor, its) {
    openPop(anchor, box => {
      box.append(el('div', 'title', its.length > 1 ? its.length + l10n("ui.a7cf099dc6f4") : l10n("ui.25ef7e23a29a")));
      const here = id => its.every(x => x.folder === id);
      for (const fo of state.folders) item(box, (here(fo.id) ? '✓ ' : '') + fo.name, () => moveMany(its, fo.id));
      if (state.folders.length) sep(box);
      for (const id of SYSTEM_ORDER) item(box, (here(id) ? '✓ ' : '') + SYSTEM[id], () => moveMany(its, id));
      sep(box);
      item(box, l10n("ui.910d6280133b"), () => askName(anchor, l10n("ui.692f2fbe713c"), '', name => createFolder(name, id => moveMany(its, id))));
      if (its.some(x => state.assign[x.key])) item(box, l10n("ui.b6c60b1b370d"), () => { for (const x of its) delete state.assign[x.key]; if (editMode) sel.clear(); persist(); schedule(); });
    }, { right: true });
  }
  function optionsMenu(anchor) {
    openPop(anchor,box=>{
      item(box,l10n("ui.192d0b17006c"),()=>askName(anchor,l10n("ui.692f2fbe713c"),'',name=>createFolder(name)));
      item(box,l10n("ui.b3075abbc2d3"),()=>openPop(anchor,b=>{for(const id of [...state.folders.map(f=>f.id),...SYSTEM_ORDER])item(b,folderLabel(id),()=>askName(anchor,l10n("ui.0f5007a16211"),folderLabel(id),name=>{state.folderNames[id]=name.slice(0,40);persist();schedule();}));},{right:true}));
      if(state.folders.length)item(box,l10n("ui.7ef13fb18219"),()=>openPop(anchor,b=>{for(const f of state.folders)item(b,folderLabel(f.id),()=>{deleteFolder(f.id);});},{right:true}));
    },{right:true});
  }
  function configMenu(anchor) {
    openPop(anchor, box => {
      box.append(el('div', 'title', l10n("ui.49a7db375ca1")));
      item(box, l10n("ui.b7f3ac622c89"), () => {
        const doc = anchor.ownerDocument, win = doc.defaultView, data = JSON.stringify(exportData(), null, 2);
        const url = win.URL.createObjectURL(new win.Blob([data], { type: 'application/json' }));
        const a = doc.createElement('a'); a.href = url; a.download = 'penny-indicator-folders.json'; doc.body.append(a); a.click(); a.remove();
        setTimeout(() => win.URL.revokeObjectURL(url), 5000);
        msg(l10n("ui.210dc83a9e59"));
      });
      item(box, l10n("ui.7e6d69c59de0"), () => {
        const doc = anchor.ownerDocument, data = JSON.stringify(exportData());
        const done = ok => msg(ok ? l10n("ui.d924bdfb4ce8") : l10n("ui.3a9fc0c64c43"), !ok);
        const fb = () => { const t = doc.createElement('textarea'); t.value = data; doc.body.append(t); t.select(); let ok = false; try { ok = doc.execCommand('copy'); } catch { /* blocked */ } t.remove(); done(ok); };
        try { (doc.defaultView.navigator.clipboard.writeText(data)).then(() => done(true), fb); } catch { fb(); }
      });
      sep(box);
      item(box, l10n("ui.9441619f40d9"), () => {
        const doc = anchor.ownerDocument, inp = doc.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.style.display = 'none';
        inp.addEventListener('change', () => { const file = inp.files && inp.files[0]; inp.remove(); if (!file) return; const rd = new doc.defaultView.FileReader(); rd.onload = () => { const r = importData(rd.result); msg(r.text, !r.ok && !r.cancelled); }; rd.readAsText(file); });
        doc.body.append(inp); inp.click();
      });
      item(box, l10n("ui.673a456ba39f"), () => openPop(anchor, b2 => {
        b2.append(el('div', 'title', l10n("ui.b02f27012b52")));
        const ta = el('textarea'); ta.spellcheck = false; b2.append(ta);
        const go = el('button', '', l10n("ui.7cf2b30a552d")); go.type = 'button'; go.onclick = e => { e.stopPropagation(); const t = ta.value; closePop(); const r = importData(t); msg(r.text, !r.ok && !r.cancelled); }; b2.append(go);
        setTimeout(() => ta.focus(), 0);
      }, { right: true }));
    }, { right: true });
  }
  async function deleteIndicator(it){
    if(!confirm('"'+it.name+l10n("ui.d7d7b3169a20")))return;
    try{
      const originals=exportSavedScripts(),saved=originals.find(s=>s.indicatorId===it.sid||('script-'+s.id)===it.sid),r=await window.tossDesk.localIndicatorDelete({...(it.lib?{id:it.lib.id}:saved?.lib?{id:saved.lib}:{}),...(saved?.code?{code:saved.code}:{})});
      if(!r.ok)throw Error(r.error.message);
      const ids=new Set(r.data.ids),scripts=originals.filter(s=>s.id===saved?.id||ids.has(s.lib)),indicatorIds=new Set([it.sid,...scripts.map(s=>'script-'+s.id)].filter(Boolean));
      for(const s of scripts)deleteSavedScript(s.id);
      for(const c of window.grid?.cells?.()||[])for(const i of [...c.widget.chart.indicators()])if(indicatorIds.has(i.indicatorId))c.widget.chart.removeIndicator(i.id);
      for(let i=LIBRARY.length-1;i>=0;i--)if(ids.has(LIBRARY[i].id))LIBRARY.splice(i,1);
      for(const id of indicatorIds)state.hidden[id]=true;
      state.hidden[it.lib?'l:'+it.lib.id:it.id]=true;
      for(const key of [it.key,...scripts.map(s=>'b:script-'+s.id),...[...ids].map(id=>'l:'+id)]){delete state.colors[key];delete state.assign[key];delete state.tags[key];}
      persist();window.desktopUI?.save?.();msg(l10n("ui.fdf1b469e7f2")+it.name);schedule();
    }catch(error){msg(l10n("ui.e305026b7d96")+error.message,true);}
  }
  const savedFor = it => exportSavedScripts().find(s => 'script-'+s.id === it.sid || (it.lib && s.lib === it.lib.id));
  async function editCode(it) {
    try {
      let saved = savedFor(it);
      if (!saved && it.lib) {
        const code = await loadLibraryCode(it.lib.id);
        const result = await storeScript({name:it.name,code,id:'lib-'+it.lib.id,lang:'pine',lib:it.lib.id});
        linkSavedScript(result.item.id,it.lib.id); saved = result.item;
      }
      if (!saved) return;
      dialog.querySelector('.oac-dialog__close,.oac-dialog__head button')?.click();
      // Closing a detached picker restores its old focus/tab first.
      await new Promise(resolve=>setTimeout(resolve,0));
      window.scriptIndicators.edit(saved.id);
    } catch (error) { msg(l10n("ui.d389de194a0a")+error.message,true); }
  }
  function rowMenu(anchor,it,at){
    if(options.onSelect){openPop(anchor,box=>{item(box,l10n('org.pickThis'),()=>activate(it.key));item(box,l10n('ui.25ef7e23a29a'),()=>moveMenu(anchor,[it]));item(box,l10n('org.colorMark'),()=>colorMenu(anchor,it));},{right:true});return;}
    const items=[{label:l10n("ui.d9ce2b7abb91"),run:()=>askName(anchor,l10n("ui.bf1016b2bfc4"),it.name,name=>{const title=name.slice(0,30),saved=savedFor(it);if(saved)renameSavedScript(saved.id,title);state.indicatorNames[it.key]=title;persist();schedule();window.desktopUI?.save?.();})},
      {label:l10n("ui.86ec03beeac4"),disabled:!it.lib&&!it.script,run:()=>void editCode(it)},
      {label:l10n("shortcut.change")+keyHint('ind_'+it.key),run:()=>openShortcutPop('ind_'+it.key,it.name,at||anchor)},
      {sep:true},{label:l10n("ui.f98ef615632f"),danger:true,run:()=>void deleteIndicator(it)}];
    if(anchor.ownerDocument===document){popupMenu(anchor,items,{label:it.name,at});return;}
    openPop(anchor,box=>{for(const i of items){if(i.sep){sep(box);continue;}const b=item(box,i.label,i.run);if(i.disabled)b.disabled=true;}},{right:true});
  }
  function folderMenu(anchor, id) {
    const f = userFolder(id);
    openPop(anchor, box => {
      item(box,l10n("ui.b3075abbc2d3"),()=>askName(anchor,l10n("ui.0f5007a16211"),folderLabel(id),name=>{state.folderNames[id]=name.slice(0,40);persist();schedule();}));
      if (!f) return;
      sep(box);
      item(box, l10n("ui.44f8f6f9e3d5"), () => { if (!confirm('"' + folderLabel(id) + l10n("ui.8db6ca27cba1"))) return; deleteFolder(id); });
    }, { right: true });
  }
  function renameFolder(id) {
    const head = root?.querySelector('.org-fold[data-folder="' + id + '"] .name'); if (!head) return;
    const f = state.folders.find(x => x.id === id); if (!f) return;
    const inp = el('input'); inp.value = f.name; inp.maxLength = 40; head.replaceWith(inp); inp.focus(); inp.select();
    const done = ok => { const v = inp.value.trim(); if (ok && v) { f.name = v; delete state.folderNames[id]; persist(); } schedule(); };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') done(true); else if (e.key === 'Escape') done(false); });
    inp.addEventListener('blur', () => done(true)); inp.addEventListener('click', e => e.stopPropagation());
  }

  // ---------- rendering ----------
  function rowEl(it, sec = '') {
    const r = el('div', 'org-row' + (it.color ? ' starred' : '') + (activeKey === it.key ? ' is-active' : '') + (editMode && sel.has(it.key) ? ' is-sel' : '')); r.dataset.key = it.key; r.dataset.sec = sec; r.draggable = true;
    const dot = el('button', 'org-dot'); dot.type = 'button'; dot.title = l10n("ui.f3606ed77c07"); if (it.color) dot.style.background = COLOR_HEX[it.color];
    dot.onclick = e => { e.stopPropagation(); colorMenu(dot, it); };
    const name = el('span', 'name', it.name); name.title = it.name;
    if (editMode) r.append(el('span', 'org-chk', sel.has(it.key) ? '✓' : ''));
    r.append(dot, name);
    if (!options.onSelect && it.sub && it.folder !== 'sys:builtin' && it.sub !== it.name) r.append(el('span', 'tag', it.sub));
    for (const n of (it.lib && LIB_NEEDS[it.lib.id]) || []) { const t = el('span', 'tag need', NEED_LABELS[n] || n); t.title = l10n("ui.ad759d69d80b") + (NEED_LABELS[n] || n); r.append(t); }
    if(!options.onSelect){const sw = el('span', 'org-sw' + (it.count ? ' is-on' : ''), it.count > 1 ? '×' + it.count : ''); sw.title = it.count ? l10n("ui.071566cb8a20") : l10n("ui.d97d73f24843"); r.append(sw); if (it.count) r.classList.add('is-on');}else {r.setAttribute('role','option');r.setAttribute('aria-selected',String(activeKey===it.key));}
    const more=el('button','more','⋯');more.type='button';more.title=l10n("ui.c3a16b395d86");more.setAttribute('aria-label',it.name+l10n("ui.3dbc084b1896"));
    more.onclick=e=>{e.stopPropagation();rowMenu(more,it);};r.append(more);
    // (activation is handled by the delegated pointer handlers in attach(): it survives the row being rebuilt)
    r.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); rowMenu(r, it, {x:e.clientX,y:e.clientY}); };
    r.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', editMode && sel.has(it.key) && sel.size > 1 ? 'keys:' + [...sel].join(',') : it.key); e.dataTransfer.effectAllowed = 'move'; });
    if (true) {   // drop on a row = put the dragged indicator(s) in front of / behind it (that is how you change the order)
      const edge = e => { const b = r.getBoundingClientRect(); return e.clientY > b.top + b.height / 2; };
      r.addEventListener('dragover', e => { e.preventDefault(); const after = edge(e); r.classList.toggle('drop-before', !after); r.classList.toggle('drop-after', after); });
      r.addEventListener('dragleave', () => r.classList.remove('drop-before', 'drop-after'));
      r.addEventListener('drop', e => {
        e.preventDefault(); e.stopPropagation(); const after = edge(e); r.classList.remove('drop-before', 'drop-after');
        const d = e.dataTransfer.getData('text/plain') || ''; if (d.startsWith('folder:')) return;
        const keys = d.startsWith('keys:') ? d.slice(5).split(',') : [d], its = lastItems.filter(x => keys.includes(x.key));
        if (its.length) placeAt(its, it, after, sec==='top');
      });
    }
    return r;
  }
  function foldEl(id, name, count, open, extra) {
    const h = el('div', 'org-fold'); h.dataset.folder = id;
    const arrow = el('span', 'arrow', open ? '▾' : '▸'), nm = el('span', 'name', name), c = el('span', 'count', String(count)), g = el('span', 'grow');
    h.append(arrow, nm, c);
    if (id.startsWith('lib:')) { const nt = el('span', 'note', l10n('organizer.sampleNote')); nt.title = l10n('organizer.sampleNoteTip'); h.append(nt); }
    h.append(g);
    if (extra !== 'fav') {
      const more=el('button','more','⋯');more.type='button';more.title=l10n("ui.e47826c36096");more.setAttribute('aria-label',name+l10n("ui.9f2272422a5b"));
      more.onclick=e=>{e.stopPropagation();folderMenu(more,id);};h.append(more);
      h.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();folderMenu(more,id);};
      h.addEventListener('dragover', e => { e.preventDefault(); h.classList.add('drop'); }); h.addEventListener('dragleave', () => h.classList.remove('drop'));
      h.addEventListener('drop', e => {
        e.preventDefault(); h.classList.remove('drop');
        const d = e.dataTransfer.getData('text/plain') || '';
        if (d.startsWith('folder:')) { if (userFolder(id)) placeFolder(d.slice(7), id); else msg(l10n("ui.b3f244df8368"), true); return; }
        const keys = d.startsWith('keys:') ? d.slice(5).split(',') : [d], its = lastItems.filter(x => keys.includes(x.key));
        if (its.length) moveMany(its, id);
      });
      if (userFolder(id)) {
        h.draggable = true;
        h.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', 'folder:' + id); e.dataTransfer.effectAllowed = 'move'; });
        h.ondblclick = e => { e.stopPropagation(); renameFolder(id); };
      }
    }
    h.onclick = () => { state.open[id] = !open; persist(); schedule(); };
    return h;
  }

  let lastItems = [], lastStruct = '', lastCounts = '';
  const paintRow = (r, it) => {
    r.classList.toggle('is-on', !!it.count);
    const sw = r.querySelector('.org-sw');
    if (sw) { sw.className = 'org-sw' + (it.count ? ' is-on' : ''); sw.textContent = it.count > 1 ? '×' + it.count : ''; sw.title = it.count ? l10n("ui.071566cb8a20") : l10n("ui.d97d73f24843"); }
  };
  // 3.3.17 (user): only colour-bookmarked indicators sit at the top. Indicators that are on the chart are no longer pulled up
  // (the "사용 중인 지표" box below already lists them), and your own indicators that are in no folder go to "기타" at the bottom.
  const topOf = (its, matchFn) => its.filter(i => i.color && matchFn(i) && (!state.filter || i.color === state.filter))
    .sort((a, b) => ((rankOf('root')?.get(a.key)??1e9)-(rankOf('root')?.get(b.key)??1e9)) || (a.color ? 0 : 1) - (b.color ? 0 : 1) || (a.color && b.color ? COLOR_ORDER[a.color] - COLOR_ORDER[b.color] : 0) || a.name.localeCompare(b.name));
  const topHint = () => el('div', 'org-empty org-top-hint', state.filter ? l10n("ui.7a8e6faad7bd") : l10n("ui.4007ebb78383"));
  // add / remove only the rows that changed in the top list; returns true when the DOM changed
  function syncTop(want) {
    const hdr = root?.querySelector(':scope > .org-fold[data-folder="fav"]'), end = root?.querySelector(':scope > .org-top-end');
    const cnt = hdr?.querySelector('.count'); if (cnt && cnt.textContent !== String(want.length)) cnt.textContent = String(want.length);
    if (!end) return false;   // section is folded
    const rows = [...root.querySelectorAll(':scope > .org-row[data-sec="top"]')], byKey = new Map(rows.map(r => [r.dataset.key, r]));
    const keep = new Set(); let cur = rows[0] || end, changed = false;
    const hint = root.querySelector(':scope > .org-top-hint');
    if (want.length && hint) { hint.remove(); changed = true; }
    for (const it of want) {
      let r = byKey.get(it.key); if (!r) { r = rowEl(it, 'top'); changed = true; }
      keep.add(r);
      if (cur === r) cur = r.nextElementSibling; else { root.insertBefore(r, cur); changed = true; }
    }
    for (const r of rows) if (!keep.has(r)) { r.remove(); changed = true; }
    if (!want.length && !root.querySelector(':scope > .org-top-hint')) { end.before(topHint()); changed = true; }
    return changed;
  }
  // the row you just clicked stays under the pointer when rows appear above it
  let anchor = null;
  function applyAnchor() {
    const a = anchor; if (!a || Date.now() - a.ts > 8000) { anchor = null; return; }
    const r = [...root.querySelectorAll('.org-row')].find(x => x.dataset.key === a.key && (x.dataset.sec || '') === (a.sec || ''));
    if (!r) return;   // it left this section (switched off in the top list): the list just closes the gap
    const sc = scrollParent(host); if (!sc) return;
    const d = r.getBoundingClientRect().top - a.top;
    if (Math.abs(d) > 1) sc.scrollTop += d;
  }
  const scrollParent = n => { for (let e = n; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowY; if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight) return e; } return null; };
  function render() {
    dialog.classList.toggle('org-popup', dialog.ownerDocument !== document);
    const items = model(), term = find.value.trim().toLowerCase(), searching = !!term;
    const searchOk = it => !searching || it.name.toLowerCase().includes(term) || (it.sub || '').toLowerCase().includes(term) || folderLabel(it.folder).toLowerCase().includes(term) || tagsOf(it).some(t => t.toLowerCase().includes(term));
    const matches = searchOk;
    const top = topOf(items, matches);
    const showTop = !searching || top.length > 0;
    const struct = JSON.stringify([items.map(i => [i.key, i.name, i.folder, i.color]), term, state.filter, state.open, state.folders, state.folderNames, activeKey, showTop, editMode, [...sel].sort(), state.order]);
    const counts = JSON.stringify(items.map(i => i.count));
    if (struct === lastStruct && root?.isConnected) {   // same list, maybe other on/off states (or just chart ticks / the engine re-rendering its own list): patch rows in place, no rebuild, no flicker
      lastItems = items;
      { const tl = root.querySelector(':scope > .org-target'), tt = targetText(); if (tl && tl.textContent !== tt) tl.textContent = tt; }
      if (syncTop(top)) { applyAnchor(); hot(); }   // a switched-on indicator joins / leaves the top list: only that row is added / removed
      if (counts !== lastCounts) { lastCounts = counts; const by = new Map(items.map(i => [i.key, i])); for (const r of root.querySelectorAll('.org-row')) { const it = by.get(r.dataset.key); if (it) paintRow(r, it); } }
      return;
    }
    lastStruct = struct; lastCounts = counts; lastItems = items; rendering = true;
    const scroller = scrollParent(host), scroll = host.scrollTop, outer = scroller ? scroller.scrollTop : 0, oldRoot = root;
    const match = matches;
    root = el('div', 'org');
    // toolbar: colour filter chips + new folder + collapse all
    const bar = el('div', 'org-bar');
    const all = el('button', 'org-chip all' + (state.filter ? '' : ' on'), l10n("ui.934dd25ec5f7")); all.type = 'button'; all.onclick = () => { state.filter = ''; persist(); schedule(); }; bar.append(all);
    for (const [name, hex, label] of COLORS) { const c = el('button', 'org-chip' + (state.filter === name ? ' on' : '')); c.type = 'button'; c.style.background = hex; c.style.color = hex; c.title = label + l10n("ui.f6e31dfd7933"); c.onclick = () => { state.filter = state.filter === name ? '' : name; persist(); schedule(); }; bar.append(c); }
    bar.append(el('span', 'org-grow'));
    const opt = el('button', 'org-btn' + (editMode ? ' on' : ''), l10n("ui.f45105e8e02f")); opt.type = 'button'; opt.title = l10n("ui.0485a4efa69f"); opt.onclick = () => optionsMenu(opt); bar.append(opt);
    let bar2 = null;
    if (editMode) {
      bar2 = el('div', 'org-bar org-bar2');
      bar2.append(el('span', 'org-info', l10n("ui.279357a83136") + sel.size + l10n("ui.11600c9ada77")));
      const mv = el('button', 'org-btn', l10n("ui.7fb741988168")); mv.type = 'button'; mv.onclick = () => { const its = lastItems.filter(x => sel.has(x.key)); if (!its.length) { msg(l10n("ui.229f188e2f7e"), true); return; } moveMenu(mv, its); }; bar2.append(mv);
      const allb = el('button', 'org-btn', l10n("ui.5565c0fdeb15")); allb.type = 'button'; allb.onclick = () => { for (const k of visible) sel.add(k); schedule(); }; bar2.append(allb);
      const clr = el('button', 'org-btn', l10n("ui.bf3e2aa4ca68")); clr.type = 'button'; clr.onclick = () => { sel.clear(); schedule(); }; bar2.append(clr);
      const done = el('button', 'org-btn on', l10n("ui.1e575881f029")); done.type = 'button'; done.onclick = () => { editMode = false; sel.clear(); schedule(); }; bar2.append(done);
    }
    root.append(el('div', 'org-target', targetText()), bar); if (bar2) root.append(bar2);
    const visible = [];
    const addRows = (parent, rows, limitKey) => {
      let shown = 0; const open = !!state.open['more:' + limitKey];
      for (const it of rows) { if (!open && shown >= CHUNK && !searching) break; const r = rowEl(it, limitKey === 'fav' ? 'top' : limitKey); parent.append(r); visible.push(it.key); shown++; }
      if (rows.length > shown) { const b = el('button', 'org-btn org-more', '… ' + (rows.length - shown) + l10n("ui.32964ce42cb5")); b.type = 'button'; b.onclick = () => { state.open['more:' + limitKey] = true; schedule(); }; parent.append(b); }
    };
    // favourites
    if (showTop) {
      const open = state.open.fav ?? true;
      { if (top.length) addRows(root, top, 'fav'); else root.append(topHint()); const end = el('div', 'org-top-end'); end.hidden = true; root.append(end); }
    }
    // folders: yours first, then the built-in groups
    const filtering = searching || !!state.filter;
    const okItem = i => match(i) && (!state.filter || i.color === state.filter);
    const inFolder = id => items.filter(i => i.folder === id);
    for (const f of state.folders) {
      const mine = inFolder(f.id), shown = mine.filter(okItem);
      if (filtering && !shown.length) continue;
      const isOpen = (state.open[f.id] ?? true) || filtering;
      root.append(foldEl(f.id, folderLabel(f.id), filtering ? shown.length : mine.length, isOpen));
      if (!isOpen) continue;
      if (!shown.length) { root.append(el('div', 'org-empty', l10n("ui.21e466c22127"))); continue; }
      addRows(root, sortRows(shown, f.id), f.id);
    }
    for (const id of SYSTEM_ORDER) {
      const mine = inFolder(id), shown = mine.filter(okItem);
      if (!mine.length) continue;
      if (filtering && !shown.length) continue;
      const isOpen = (state.open[id] ?? (id === 'sys:coin' || id === 'sys:market')) || filtering;
      root.append(foldEl(id, folderLabel(id), filtering ? shown.length : mine.length, isOpen));
      if (!isOpen) continue;
      if (!shown.length) { root.append(el('div', 'org-empty', l10n("ui.d58fa73adc42"))); continue; }
      // sub-groups (the engine's categories / the Lux families) inside the built-in groups
      if (!GROUPED(id)) { addRows(root, sortRows(shown, id), id); continue; }
      const groups = new Map(); for (const it of shown) { const g = it.group || ETC; (groups.get(g) || groups.set(g, []).get(g)).push(it); }
      for (const [g, rows] of [...groups].sort((a, b) => a[0].localeCompare(b[0]))) {
        const gk = id + '/' + g, gopen = state.open[gk] ?? false;
        const gh = el('div', 'org-sub', (gopen || filtering ? '▾ ' : '▸ ') + g + '  ' + rows.length); gh.onclick = () => { state.open[gk] = !(gopen); persist(); schedule(); }; root.append(gh);
        if (gopen || filtering) addRows(root, sortRows(rows, id), gk);
      }
    }
    // 3.3.17: unfiled indicators you made ("기타"), last. Bookmarked ones also show at the top, like the other folders.
    {
      const mine = inFolder('root'), shown = mine.filter(okItem);
      if (mine.length && !(filtering && !shown.length)) {
        const isOpen = (state.open.root ?? true) || filtering;
        root.append(foldEl('root', state.folderNames.root || ETC, filtering ? shown.length : mine.length, isOpen));
        if (isOpen) addRows(root, sortRows(shown, 'root'), 'root');
      }
    }
    if(searching&&!items.some(okItem))root.append(el('div','org-empty',l10n('org.noMatch')));
    if (oldRoot?.isConnected) oldRoot.replaceWith(root); else host.append(root);
    list.classList.add('org-on');
    host.scrollTop = scroll; if (scroller) scroller.scrollTop = outer; restoreSoon(); hot();
    rendering = false;
  }
  // selecting another chart in a split layout (or changing its indicators elsewhere) must update the on/off marks and the top list
  let offActive = null;
  try { offActive = window.grid?.on?.('active', () => schedule()); } catch { /* older grid */ }
  let lastWatch = '';
  const watchTimer = setInterval(() => {
    if (!dialog.isConnected) { views.delete(schedule);clearInterval(watchTimer); if (typeof offActive === 'function') try { offActive(); } catch { /* ignore */ } return; }
    try {
      const a = window.grid?.active?.(), ch = a?.widget?.chart;
      const sig = (a?.id ?? '') + '|' + (ch?.indicators?.() || []).map(i => i.id).join(',');
      if (sig !== lastWatch) { lastWatch = sig; schedule(); }
    } catch { /* chart closing */ }
  }, 300);
  function schedule() { if (pending) return; pending = requestAnimationFrame(() => { pending = 0; if (!dialog.isConnected) { mo.disconnect(); closePop(); return; } render(); }); }

  let userTs = 0, keep = { el: null, top: 0 };
  for (const t of ['wheel', 'pointerdown', 'keydown', 'touchmove']) dialog.addEventListener(t, () => { userTs = Date.now(); }, true);
  dialog.addEventListener('scroll', e => { const t = e.target; if (t && t.nodeType === 1 && Date.now() - userTs < 500 && t.scrollHeight > t.clientHeight) keep = { el: t, top: t.scrollTop }; }, true);
  const restoreScroll = () => { const k = keep; if (k.el && k.el.isConnected && k.top > 0 && k.el.scrollTop === 0 && Date.now() - userTs > 150) k.el.scrollTop = k.top; };
  const restoreSoon = () => { restoreScroll(); requestAnimationFrame(restoreScroll); setTimeout(restoreScroll, 120); setTimeout(restoreScroll, 400); };
  const mo = new MutationObserver(muts => {
    if (rendering) return;
    // the engine empties its list on every re-render: put the same view back right away (before anything is painted), rebuild only if it changed
    if (!host.isConnected) list.before(host);   // (defensive: the engine never touches our box)
    if (root && !root.isConnected) host.append(root);
    restoreSoon();
    schedule();
  });
  mo.observe(list, { childList: true });
  views.add(schedule);
  find.addEventListener('input', () => schedule());
  // keyboard: arrows move through the visible rows, Enter adds the highlighted one (or the first)
  find.addEventListener('keydown', e => {
    if (!list.classList.contains('org-on') || !root) return;
    const rows = [...root.querySelectorAll('.org-row')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); e.stopImmediatePropagation();
      const i = rows.findIndex(r => r.dataset.key === activeKey), n = Math.max(0, Math.min(rows.length - 1, (i < 0 ? (e.key === 'ArrowDown' ? 0 : rows.length - 1) : i + (e.key === 'ArrowDown' ? 1 : -1))));
      activeKey = rows[n]?.dataset.key || ''; rows.forEach(r => r.classList.toggle('is-active', r.dataset.key === activeKey)); rows[n]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault(); e.stopImmediatePropagation();
      const r = rows.find(x => x.dataset.key === activeKey) || rows[0]; if (r) activate(r.dataset.key);
    }
  }, true);
  render();
  return {destroy(){views.delete(schedule);clearInterval(watchTimer);cancelAnimationFrame(pending);mo.disconnect();closePop();if(typeof offActive==='function')offActive();}};
}


export function initIndicatorOrganizer() {
  void(async()=>{for(const s of exportSavedScripts().filter(s=>!s.lib&&s.lang==='pine')){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s.code)),id='user-'+[...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');if(LIBRARY.some(i=>i.id===id))linkSavedScript(s.id,id);}document.dispatchEvent(new Event('penny:local-indicators'));})().catch(()=>{});
  document.addEventListener('penny:local-indicators',()=>{for(const d of document.querySelectorAll('.oac-pick'))d.__org?.render?.();});
  const seen = n => { if (n.nodeType !== 1) return; const d = n.matches?.('.oac-pick') ? n : n.querySelector?.('.oac-pick'); if (d) attach(d); };
  new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) seen(n); }).observe(document.body, { childList: true, subtree: true });
  for (const d of document.querySelectorAll('.oac-pick')) attach(d);
  window.indicatorOrganizer = { state: () => JSON.parse(JSON.stringify(state)), reset: () => { state = blank(); persist(); } };
}
