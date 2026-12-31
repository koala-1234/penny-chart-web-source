import {t as l10n} from "./i18n.mjs";
import {mergeSavedScripts} from './settings-extras-model.mjs';
// PNIX is the execution format; legacy JavaScript is converted without executing it.
// Script indicator window: import JavaScript (script-js.mjs, runs in a sandbox) or Penny Script (script-engine.mjs), save it,
// and add validated PNIX to the chart. Existing saved sources are preserved.
// The button sits in the second toolbar row on the right (next to the record / AI / score buttons).
// The AI can do the same with the add_script_indicator tool (renderer/agent-bridge.mjs).
import { registerScript, checkScript, scriptIndicatorId, EXAMPLES, HELP, ScriptError } from './script-engine.mjs';
import { JS_EXAMPLES, JS_HELP, JS_SPEC, checkJs, registerJs } from './script-js.mjs';
import {convertScript, detectScriptLanguage} from './script-converter.mjs';
import {compilePine} from './pine/index.mjs';
import {beginScriptTask,onScriptProgress,yieldScriptPaint} from './script-progress.mjs';
import {readScriptFile} from './script-file.mjs';
import {retainDroppedPine} from './local-script-import.mjs';
import {needsOverlayNote} from './pine/warnings.mjs';
const PINE_EXAMPLES=[{name:'Pine MACD',code:'//@version=6\nindicator("MACD")\n[m,s,h] = ta.macd(close,12,26,9)\nplot(m, "MACD", color.blue)\nplot(s, "Signal", color.orange)\nplot(h, "Hist", color.green, style=plot.style_histogram)\n'},{name:l10n("ui.7e8718e8f0a2"),code:l10n("ui.9ba752fccbcc")}];
// What the AI reads (get_script_spec): two languages. JavaScript (lang "js") can keep state and draw boxes / markers / labels / candle colours;
// PNIX (lang "pnix") is the small line-only language. Both run without network, files or app access.
export const PNIX_SPEC=[l10n("menus.2e6f7c5a44a9"),
 l10n("menus.7ea43e17b3d7"),JS_SPEC,
 l10n("menus.da6b9f990f30"),l10n("menus.c838a9c71300"),...HELP,l10n("menus.116aedd5b514"),l10n("menus.4967272ae749"),...EXAMPLES.map(e=>e.code)].join('\n');

const KEY = 'desktop.scripts.v1';
const MAX_OWN = 40, MAX_ALL = 240;   // scripts you wrote / all saved scripts including the ones taken from the sample library
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14"/></svg>';

const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter(s => s && typeof s.id === 'string' && typeof s.code === 'string') : []; } catch { return []; } };
const save = list => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage may be blocked */ } };
const slug = s => (String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'script').slice(0, 20);
const newId = name => slug(name) + '-' + Math.random().toString(36).slice(2, 6);

// register every saved script at start-up so charts that contain them can restore
const langOf = s => s?.lang === 'js' ? 'js' : s?.lang === 'pine' ? 'pine' : 'pnix';
const sandboxed = s => (s?.lang === 'js' || s?.lang === 'pine') && s.meta?.plots?.length;
const register = s => {
  if (s?.lang === 'pine' && s.meta?.plots?.length) { const c = compilePine(s.code); if (!c.ok) throw Error(c.diagnostics.map(d => d.line + l10n("menus.1122714e6a56") + d.message).join('\n')); return registerJs({ id: s.id, name: s.name, pine: c.js, meta: {...s.meta,volumeIndependent:c.meta.volumeIndependent} }, scriptIndicatorId(s.id)); }
  if(sandboxed(s))return registerJs({id:s.id,name:s.name,code:s.code,meta:s.meta},scriptIndicatorId(s.id));const result=convertScript(s.code,langOf(s));if(!result.ok)throw Error(result.diagnostics.map(d=>d.line+l10n("menus.1122714e6a56")+d.message).join('\n'));return registerScript({...s,code:result.code});};
export const exportSavedScripts=()=>structuredClone(load());
export function importSavedScripts(incoming,mode){
  const previous=load(),next=mergeSavedScripts(previous,incoming,mode);
  try{for(const s of next)register(s);localStorage.setItem(KEY,JSON.stringify(next));}
  catch(error){for(const s of previous)try{register(s);}catch{}throw error;}
  return next;
}
export function registerSavedScripts() {
  for (const s of load()) { try { register(s); } catch { /* a broken script is shown in the window */ } }
}

// 3.2.85: adding a script whose name another saved script already has asks first (덮어쓰기 / 이름 바꿔 추가 / 취소)
export const nameClash=(name,exceptId)=>{const n=String(name||'').trim().slice(0,30);return n?load().find(s=>s.name===n&&s.id!==exceptId)||null:null;};
export function freeName(name){const names=new Set(load().map(s=>s.name)),base=String(name).trim().replace(/\s*\(\d+\)$/,'').slice(0,24);for(let i=2;i<1000;i++){const c=base+' ('+i+')';if(!names.has(c))return c;}return base;}
// resolves {action:'overwrite', id} | {action:'rename', name} | null (취소)
export function askNameClash(name,exceptId,doc=document){const clash=nameClash(name,exceptId);if(!clash)return Promise.resolve({action:'new'});
 return new Promise(done=>{const back=doc.createElement('div');back.className='sc-clash-back';back.style.cssText='position:fixed;inset:0;z-index:2147483200;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center';
  back.innerHTML='<div class="sc-clash" role="alertdialog" aria-modal="true" style="width:min(420px,92vw);background:#1e1e1e;border:1px solid #474747;border-radius:10px;box-shadow:0 12px 36px rgba(0,0,0,.6);padding:16px 18px;color:#d6d6d6;font:13px/1.5 system-ui,sans-serif">'
   +'<h3 style="margin:0 0 6px;font-size:15px;color:#fff"></h3><p class="b" style="margin:0 0 4px"></p><p class="h" style="margin:0 0 12px;font-size:11.5px;color:#9a9a9a"></p>'
   +'<label style="display:block;font-size:11.5px;color:#aaa">'+esc(l10n('scriptClash.newName'))+'<input class="n" maxlength="30" spellcheck="false" style="display:block;width:100%;box-sizing:border-box;margin-top:3px;padding:6px 8px;background:#121212;border:1px solid #444;border-radius:6px;color:#eee;font:13px system-ui,sans-serif"></label>'
   +'<p class="e" style="min-height:16px;margin:4px 0 8px;font-size:11.5px;color:#ef6b6b"></p>'
   +'<div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="c" style="padding:6px 12px;border:1px solid #444;border-radius:6px;background:transparent;color:#ccc;cursor:pointer"></button><button type="button" class="o" style="padding:6px 12px;border:1px solid #8a5a2b;border-radius:6px;background:#3a2a17;color:#ffd9a8;cursor:pointer"></button><button type="button" class="r" style="padding:6px 12px;border:1px solid #2f6f62;border-radius:6px;background:#173a33;color:#bff3e6;cursor:pointer"></button></div></div>';
  const q=s=>back.querySelector(s);q('h3').textContent=l10n('scriptClash.title');q('.b').textContent=l10n('scriptClash.body',{name:clash.name});q('.h').textContent=l10n('scriptClash.hint');
  q('.c').textContent=l10n('scriptClash.cancel');q('.o').textContent=l10n('scriptClash.overwrite');q('.r').textContent=l10n('scriptClash.rename');const input=q('.n');input.value=freeName(clash.name);
  const end=v=>{back.remove();doc.removeEventListener('keydown',key,true);done(v);};
  const rename=()=>{const n=input.value.trim().slice(0,30);if(!n){q('.e').textContent=l10n('scriptClash.empty');return;}if(nameClash(n,exceptId)){q('.e').textContent=l10n('scriptClash.taken');return;}end({action:'rename',name:n});};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();end(null);}else if(e.key==='Enter'&&e.target===input){e.preventDefault();rename();}};
  q('.c').onclick=()=>end(null);q('.o').onclick=()=>end({action:'overwrite',id:clash.id});q('.r').onclick=rename;input.oninput=()=>{q('.e').textContent='';};
  doc.addEventListener('keydown',key,true);back.addEventListener('pointerdown',e=>{if(e.target===back)end(null);});doc.body.append(back);setTimeout(()=>{input.focus();input.select();},0);});}

// used by the window and by the AI tool: validate, store (same name = update), register.
// lang: 'js' | 'penny'; without it the code decides (JavaScript nearly always has const/let/=>/;/ta.).
export async function storeScript({ name, code, id, lang, lib }) {
  lang = ['js','pine','penny','pnix'].includes(lang) ? lang : detectScriptLanguage(code);
  if (lang === 'js') return storeSandboxed({ name, code, id, lib });
  let converted=convertScript(code,lang);
  if(!converted.ok&&lang==='pine'){const pr=compilePine(code);if(pr.ok)return storeSandboxed({ name, code, id, pine: pr, lib });const e=new ScriptError(pr.diagnostics.map(d=>d.line+l10n("menus.1122714e6a56")+d.message).join('\n'));e.line=pr.diagnostics[0]?.line;throw e;}
  if(!converted.ok){const e=new ScriptError(converted.diagnostics.map(d=>d.line+l10n("menus.1122714e6a56")+d.message).join('\n'));e.line=converted.diagnostics[0]?.line;throw e;}
  code=converted.code;lang='pnix';const info=converted.info;
  const list = load(), title = String(name || info.name || l10n("ui.5f46bb977069")).slice(0, 30);
  let item = id ? list.find(s => s.id === id) : list.find(s => s.name === title && (!s.lib||(s.lib.startsWith('user-')&&s.code===code)));
  if (!item) { item = { id: newId(title), name: title, code }; list.push(item); }
  item.name = title; item.code = code; item.lang = lang;
  delete item.meta;
  if (list.filter(s => !s.lib).length > MAX_OWN) throw new Error(l10n("menus.c4073c2f980d") + MAX_OWN + l10n("menus.802ed6718f0c"));
  register(item); save(list);
  return { item, info, warnings:converted.warnings, indicatorId: scriptIndicatorId(item.id) };
}

// JavaScript indicator: run once on sample bars inside the sandbox (syntax, plots, inputs), keep the original source and the result description, register it.
const PINE_OBJECT_CALLS = /\b(box|line|label|table)\.new\b|\b(plotshape|plotchar|plotarrow|barcolor|bgcolor|fill|strategy)\s*\(/;
// Pine input kinds -> the editable kinds of the indicator settings dialog (free text and sources stay at their defaults)
const pineInputs = list => (list || []).map(i => {
  const base = { key: i.key, label: i.title || i.key, default: i.default, group: i.group, min: i.min, max: i.max, step: i.step };
  if (i.type === 'bool') return { ...base, type: 'boolean' };
  if (i.type === 'color') return { ...base, type: 'color' };
  if (i.type === 'int' || i.type === 'float') return { ...base, type: 'number', ...(i.type === 'int' ? { int: true } : {}) };
  if (i.type === 'string' && Array.isArray(i.options) && i.options.length) return { ...base, type: 'select', options: i.options };
  return null;
}).filter(Boolean);
const sandboxMeta = ({ name, code, pine, info }) => ({ name, placement: pine ? (pine.meta.overlay ? 'onchart' : 'pane') : info.placement, plots: info.plots, inputs: pine ? pineInputs(pine.meta.inputs) : info.inputs, usesObjects: info.usesObjects || (!!pine && PINE_OBJECT_CALLS.test(code)), kind: pine ? pine.meta.kind : undefined, forceOverlay: !!(pine && pine.meta.forceOverlay), scaleNone: !!(pine && pine.meta.scaleNone) });
// add-ons (addons.mjs): the same test run and description, nothing is saved or registered
export async function describeSandboxed({ name, code, lang }) {
  const pine = lang === 'pine' ? compilePine(code) : null;
  if (pine && !pine.ok) throw Error(pine.diagnostics.map(d => d.line + l10n("menus.1122714e6a56") + d.message).slice(0, 3).join('\n'));
  const info = await checkJs(pine ? undefined : code, pine ? { pine: pine.js } : {});
  return { info, meta: sandboxMeta({ name, code, pine, info }) };
}
async function storeSandboxed({ name, code, id, pine, lib }) {
  let info;
  try { info = await checkJs(pine ? undefined : code, pine ? { pine: pine.js } : {}); } catch (e) { const err = new ScriptError(e.message); err.line = e.line || 0; throw err; }
  const list = load(), title = String(name || info.name || l10n("ui.5f46bb977069")).slice(0, 30);
  let item = id ? list.find(s => s.id === id) : list.find(s => s.name === title && (!s.lib||(s.lib.startsWith('user-')&&s.code===code)));
  if (!item) { item = { id: id && /^lib-/.test(id) ? id : newId(title), name: title, code }; list.push(item); }
  if (lib) item.lib = lib;
  item.name = title; item.code = code; item.lang = pine ? 'pine' : 'js';
  item.meta = sandboxMeta({ name: item.displayName || (pine && pine.meta.name) || info.name || title, code, pine, info });
  const usesObjects = item.meta.usesObjects;
  if (list.filter(s => !s.lib).length > MAX_OWN || list.length > MAX_ALL) throw new Error(l10n("menus.eaeb03109837") + MAX_OWN + l10n("menus.6dff2e06255f") + MAX_ALL + l10n("menus.8f9b2c243060"));
  const warnings = [...(pine ? pine.meta.warnings || [] : [])];
  // notices the script itself produced (runtime.error() conditions, notice(...)); shown here and on the chart (script-objects.mjs)
  const notices = info.notices || [];
  for (const n of notices) { if (n.level === 'error') { if (!item.lib) warnings.push(l10n("menus.4d8ee7588f65") + n.text); } else warnings.push(n.text); }
  // "nothing drawn" is judged by the worker on the real output (plot values, objects, fills ...); a script that stopped with a notice already explained itself
  if (info.empty && !notices.length && !item.lib) warnings.push(l10n("menus.096668518c94"));
  if (pine ? needsOverlayNote({ source: code, placement: item.meta.placement, forceOverlay: item.meta.forceOverlay, objects: info.objects }) : (usesObjects && item.meta.placement !== 'onchart')) warnings.push(l10n("menus.82d2a1119a5c"));
  registerJs({ id: item.id, name: item.name, code: pine ? undefined : item.code, pine: pine ? pine.js : undefined, meta: {...item.meta,volumeIndependent:pine?.meta?.volumeIndependent} }, scriptIndicatorId(item.id));
  save(list);
  return { item, info: { name: item.meta.name, plots: info.plots, placement: item.meta.placement, objects: info.objects }, warnings, notices, indicatorId: scriptIndicatorId(item.id) };
}

export function initScriptUI() {
  let dialog = null, current = null, editorBusy=false;

  const btn = document.createElement('button');
  btn.id = 'openScript'; btn.type = 'button'; btn.className = 'fixed-btn';
  btn.title = l10n("ui.2d344180be37"); btn.setAttribute('aria-label', l10n("ui.99e294d39622"));
  btn.innerHTML = ICON; btn.onclick = () => open();
  const dock = () => {
    // 3.2.17: the 매매 표시 button docks right before #fixedAi, so this one goes before it (both aiming at #fixedAi swapped places forever)
    const anchor = $('#fixedRecord') || $('#fixedTradeMarks') || $('#fixedAi');
    if (!anchor || btn.nextElementSibling === anchor) return;
    anchor.parentElement.insertBefore(btn, anchor);
  };
  setInterval(dock, 500); dock();
  const panelButton = document.createElement('button');
  panelButton.id = 'openPanelScript'; panelButton.type = 'button';
  panelButton.title = btn.title; panelButton.setAttribute('aria-label', l10n("menus.4dec684a6d0e"));
  panelButton.innerHTML = ICON; panelButton.onclick = () => open();
  document.querySelector('#closeDesk')?.insertAdjacentElement('afterend', panelButton);

  const msg = (text, ok) => { const m = dialog.querySelector('.sc-msg'); m.textContent = text || ''; m.className = 'sc-msg' + (ok ? ' ok' : text ? ' bad' : ''); };
  const editor = () => dialog.querySelector('.sc-code');
  function drawList() {
    const box = dialog.querySelector('.sc-list');if(!box)return;const list=load();
    box.innerHTML = list.length ? list.map(s => '<button type="button" class="sc-item' + (current === s.id ? ' on' : '') + '" data-id="' + esc(s.id) + '">' + esc(s.name) + '</button>').join('') : `<p class="sc-empty">${l10n("ui.4418a5ff97e2")}</p>`;
  }
  // the language is read from the code itself (Pine / JavaScript / PNIX); nothing to choose
  const autoLang = () => { const w = detectScriptLanguage(editor().value || ''); const sel = dialog.querySelector('.sc-lang'); if (sel.value !== w) { sel.value = w; paintLang(); } return w; };
  const lang = () => dialog.querySelector('.sc-lang').value;
  const ALL_EXAMPLES = () => [...PINE_EXAMPLES.map(e => ({ ...e, lang: 'pine', label: 'Pine · ' + e.name })), ...JS_EXAMPLES.map(e => ({ ...e, lang: 'js', label: 'JavaScript · ' + e.name })), ...EXAMPLES.map(e => ({ ...e, lang: 'pnix', label: 'PNIX · ' + e.name }))];
  // examples, help and placeholder follow the chosen language
  function paintLang() {
    const js = lang() === 'js', pine=lang()==='pine';
    dialog.querySelector('.sc-ex select').innerHTML = `<option value="">${l10n("ui.e932806def15")}</option>` + ALL_EXAMPLES().map((e, i) => '<option value="' + i + '">' + esc(e.label) + '</option>').join('');
    dialog.querySelector('.sc-help summary').textContent = l10n("menus.2063e4e898f6") + (js ? 'JavaScript' : pine ? 'Pine Script' : 'PNIX') + ')';
    const help=js?JS_HELP:pine?[l10n("menus.a03934c9c49c"),l10n("menus.81a63d492979"),l10n("menus.eaac6beb81aa")]:HELP;
    dialog.querySelector('.sc-help ul').innerHTML = [...help,js?l10n("menus.8993d7a75f5a"):l10n("menus.9ceba6ab6d41")].map(h => '<li>' + esc(h) + '</li>').join('');
    editor().placeholder = l10n("ui.c59ea6811d89");
    dialog.querySelector('.sc-spec').hidden = false;
    const convertButton = dialog.querySelector('.sc-convert');
    convertButton.textContent = l10n("ui.e33483956418");
    convertButton.title = pine ? l10n("menus.98696a15bf8b") : js ? l10n("menus.79883312777c") : l10n("menus.e8847ecf8ece");
  }
  function select(id) {
    const s = load().find(x => x.id === id);
    current = s ? s.id : null;
    dialog.querySelector('.sc-name').value = s ? s.name : '';
    dialog.querySelector('.sc-lang').value = s ? langOf(s) : 'pnix';
    editor().value = s ? s.code : '';
    paintLang(); msg(''); drawList();
  }
  function focusLine(line) {
    if (!line) return;
    const ta = editor(), lines = ta.value.split('\n');
    let from = 0; for (let i = 0; i < line - 1 && i < lines.length; i++) from += lines[i].length + 1;
    ta.focus(); ta.setSelectionRange(from, from + (lines[line - 1] || '').length);
  }
  async function commit(addToChart,{pane,retain=false}={}) {
    if(editorBusy)return;editorBusy=true;const finish=beginScriptTask(addToChart?l10n("ui.f268acb16e76"):l10n("menus.6be86f59db70"));await yieldScriptPaint();autoLang();
    const name = dialog.querySelector('.sc-name').value.trim(), code = editor().value;
    const buttons = [...dialog.querySelectorAll('.sc-save,.sc-add')];
    buttons.forEach(b => { b.disabled = true; });
    msg(l10n("ui.33c1f78f448b"));
    try {
      let useId=current,useName=name;
      // 3.2.85: another saved script already has this name: ask before replacing it
      if(useName){const pick=await askNameClash(useName,current,dialog.ownerDocument);if(!pick){msg(l10n('scriptClash.cancelled'));return;}
       if(pick.action==='overwrite')useId=pick.id;else if(pick.action==='rename'){useName=pick.name;useId=null;dialog.querySelector('.sc-name').value=useName;}}
      const r = await storeScript({ name: useName, code, id: useId, lang: lang() });
      if(retain)await retainDroppedPine({name:r.item.name,code,scriptId:r.item.id});
      current = r.item.id; drawList();
      dialog.querySelector('.sc-name').value = r.item.name;
      dialog.querySelector('.sc-lang').value=['js','pine'].includes(r.item.lang)?r.item.lang:'pnix';editor().value=r.item.code;paintLang();
      if (addToChart) {
        try {
          const x = window.desktopWindow?.panelOnly==='script'?await window.tossDesk.panelAction({action:'script-add',id:r.item.id,item:r.item}):await window.agentBridge.run('add_indicator', { indicatorId: r.indicatorId, ...(pane?{pane}:{}), allowDuplicate: false });
          if(x.ok===false)throw Error(x.error.message);
          msg(x.alreadyPresent ? l10n("menus.02e193c7d600") : l10n("menus.9f037a738c68") + r.item.name, true);
        } catch (e) { msg(e.message); }
        return;
      }
      msg([l10n("menus.e8913b99dd1c") + r.info.plots.length + l10n("ui.11600c9ada77") + (r.info.objects && (r.info.objects.boxes + r.info.objects.markers + r.info.objects.lines + r.info.objects.labels) ? l10n("menus.90cb0a0247ea") + r.info.objects.boxes + l10n("menus.f2759c32e147") + r.info.objects.markers + l10n("menus.e3110e23a80d") + r.info.objects.lines + l10n("menus.b643d9331058") + r.info.objects.labels : '') + ' · ' + (r.info.placement === 'onchart' ? l10n("ui.9ed9078a8d6b") : l10n("ui.e446c9cfdd07")),...r.warnings].join('\n'), true);
    } catch (e) { msg(e.message); if (e instanceof ScriptError) focusLine(e.line); }
    finally { editorBusy=false;finish();buttons.forEach(b => { b.disabled = false; }); }
  }
  function build() {
    const el = document.createElement('section');
    el.id = 'scriptDialog';
    el.innerHTML =
      
      '<div class="sc-body">' +
        `<section class="sc-main"><div class="sc-top"><input class="sc-name" maxlength="30" placeholder="${l10n("ui.bf1016b2bfc4")}" spellcheck="false">` +
          `<select class="sc-lang" hidden style="display:none" aria-label="${l10n("ui.0b3f0ef6069d")}" title="${l10n("ui.30313d466d0b")}"><option value="pnix">PNIX</option><option value="pine">Pine Script → PNIX</option><option value="js">${l10n("ui.72749bb8ebf3")}</option></select></div>` +
          '<div class="sc-progress" role="status" aria-live="polite" hidden><span class="sc-spinner" aria-hidden="true"></span><span class="sc-progress-label"></span></div>' +
          '<textarea class="sc-code" spellcheck="false" wrap="off"></textarea>' +
          '<div class="sc-msg"></div>' +
          `<div class="sc-actions"><button type="button" class="sc-del">${l10n("ui.fc81e222b97c")}</button><button type="button" class="sc-save">${l10n("ui.1f1712acff27")}</button><button type="button" class="sc-add primary">${l10n("ui.2536e0dc0958")}</button><button type="button" class="sc-spec" title="${l10n("ui.de08b2f66eea")}">${l10n("ui.91aff89ea0d4")}</button></div>` +
          `<details class="sc-more"><summary>${l10n("ui.dcd42d6cce94")}</summary><div class="sc-actions2"><button type="button" class="sc-import">${l10n("ui.61f72602027a")}</button><button type="button" class="sc-convert">${l10n("ui.e33483956418")}</button><button type="button" class="sc-ai">${l10n("ui.572004e0ba9a")}</button><button type="button" class="sc-export">${l10n("ui.d40d6077e724")}</button></div><label class="sc-ex">${l10n("ui.56ce317b0321")}<select></select></label></details>` +
        '</section>' +
      '</div>' +
      '<details class="sc-help"><summary></summary><ul></ul></details>';
    el.close=()=>window.dockWorkspace?.close('script');el.setAttribute('aria-label',l10n("menus.a10aee2867cf"));
    el.querySelector('.sc-ex select').onchange = e => {
      const ex = ALL_EXAMPLES()[Number(e.target.value)];
      if (ex) { current = null; el.querySelector('.sc-name').value = ex.name; editor().value = ex.code; el.querySelector('.sc-lang').value = ex.lang; paintLang(); msg(''); drawList(); }
      e.target.value = '';
    };
    el.querySelector('.sc-lang').onchange = () => { paintLang(); msg(''); };
    let langTimer = 0;
    el.querySelector('.sc-code').addEventListener('input', () => { clearTimeout(langTimer); langTimer = setTimeout(() => { if (dialog) autoLang(); }, 400); });
    // pasting code from another AI: switch the language to match it
    el.querySelector('.sc-code').addEventListener('paste', () => setTimeout(() => {
      const want = detectScriptLanguage(editor().value);
      if (lang() !== want) { el.querySelector('.sc-lang').value = want; paintLang(); }
    }, 0));
    el.querySelector('.sc-spec').onclick = async () => {
      const nl = String.fromCharCode(10);
      const text = [JS_SPEC, '', l10n("menus.1ea94b8fb46b"), ...JS_EXAMPLES.map(e => '// ' + e.name + nl + e.code),
        l10n("menus.f936898718b9"),
        l10n("menus.7cafec43c3ee")].join(nl);
      let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch { /* fall back below */ }
      if (!ok) { try { const doc = dialog.ownerDocument, ta = doc.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; doc.body.append(ta); ta.select(); ok = doc.execCommand('copy'); ta.remove(); } catch { /* blocked */ } }
      msg(ok ? l10n("menus.385fbeb8edf3") : l10n("menus.9195a5b8b305"), ok);
    };
    el.querySelector('.sc-save').onclick = () => void commit(false);
    const converted=()=>{const r=convertScript(editor().value,lang());if(!r.ok){msg(r.diagnostics.map(d=>d.line+l10n("menus.1122714e6a56")+d.message).join('\n'));focusLine(r.diagnostics[0]?.line);return null;}return r;};
    el.querySelector('.sc-convert').onclick=async()=>{if(lang()==='js'){msg(l10n("menus.3586f9575d63"));try{const info=await checkJs(editor().value);msg([l10n("menus.3a39a318a4dc")+info.plots.length+l10n("ui.11600c9ada77")+(info.usesObjects?l10n("menus.90cb0a0247ea")+info.objects.boxes+l10n("menus.f2759c32e147")+info.objects.markers+l10n("menus.e3110e23a80d")+info.objects.lines+l10n("menus.b643d9331058")+info.objects.labels:'')+' · '+(info.placement==='onchart'?l10n("ui.9ed9078a8d6b"):l10n("ui.e446c9cfdd07")),...(info.inputs.length?[l10n("menus.ebfca838dd7d")+info.inputs.map(i=>i.label).join(', ')]:[])].join('\n'),true);}catch(e){msg(e.message);focusLine(e.line);}return;}if(lang()==='pine'){const t=convertScript(editor().value,'pine');if(!t.ok){const pr=compilePine(editor().value);if(pr.ok){msg([l10n("menus.a506cebaf556"),l10n("menus.f05cab709b1e")+pr.meta.inputs.length+l10n("ui.11600c9ada77"),...(pr.meta.warnings||[])].join('\n'),true);}else{msg(pr.diagnostics.map(d=>d.line+l10n("menus.1122714e6a56")+d.message).join('\n'));focusLine(pr.diagnostics[0]?.line);}return;}}
      const r=converted();if(!r)return;editor().value=r.code;el.querySelector('.sc-lang').value='pnix';if(!el.querySelector('.sc-name').value)el.querySelector('.sc-name').value=r.info.name;paintLang();msg([l10n("menus.0e1948cd9d65"),...r.warnings].join('\n'),true);};
    el.querySelector('.sc-export').onclick=()=>{const r=converted();if(!r)return;const blob=new Blob([r.code],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(el.querySelector('.sc-name').value||r.info.name||'indicator').replace(/[^A-Za-z0-9가-힣_-]/g,'_').slice(0,40)+'.pnix';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);msg(l10n("menus.e2114f7d3764"),true);};
    async function importFile(f,runPine=false){
      let autoRun=false;const targetPane=window.grid?.active?.()?.id;
      if(editorBusy){msg(l10n("menus.ad7edca63a64"));return;}
      editorBusy=true;const finish=beginScriptTask(l10n("menus.ac2fa3030ac7"));
      try{await yieldScriptPaint();const loaded=await readScriptFile(f);current=null;editor().value=loaded.code;el.querySelector('.sc-name').value=loaded.name;el.querySelector('.sc-lang').value=loaded.lang;paintLang();autoRun=runPine&&loaded.lang==='pine';msg(autoRun?l10n("menus.54b56a8c61ec"):l10n("menus.ca8b197fa878"),true);editor().dispatchEvent(new Event('input',{bubbles:true}));}
      catch(error){msg(error.message);}finally{editorBusy=false;finish();}
      if(autoRun)await commit(true,{pane:targetPane,retain:true});
    }
    const file=document.createElement('input');file.type='file';file.accept='.pnix,.pine,.js,.txt';file.hidden=true;el.append(file);el.querySelector('.sc-import').onclick=()=>file.click();file.onchange=async()=>{if(file.files[0])await importFile(file.files[0]);file.value='';};
    const fileDrag=e=>[...(e.dataTransfer?.types||[])].includes('Files');
    el.addEventListener('dragover',e=>{if(!fileDrag(e))return;e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';el.classList.add('script-file-hover');},true);
    el.addEventListener('dragleave',e=>{if(!el.contains(e.relatedTarget))el.classList.remove('script-file-hover');});
    el.addEventListener('drop',e=>{if(!fileDrag(e))return;e.preventDefault();e.stopPropagation();el.classList.remove('script-file-hover');const files=[...e.dataTransfer.files];if(files.length!==1){msg(l10n("menus.fd5d177c5501"));return;}void importFile(files[0],true);},true);
    const inspect=el.querySelector('.sc-convert').onclick;
    el.querySelector('.sc-convert').onclick=async()=>{if(editorBusy)return;editorBusy=true;const finish=beginScriptTask(l10n("ui.a12d9cf4d721"));try{await yieldScriptPaint();autoLang();await inspect();}catch(error){msg(error.message);}finally{editorBusy=false;finish();}};
    onScriptProgress(state=>{el.setAttribute('aria-busy',String(state.active));const status=el.querySelector('.sc-progress');status.hidden=!state.active;el.querySelector('.sc-progress-label').textContent=state.label;for(const b of el.querySelectorAll('.sc-save,.sc-add,.sc-convert,.sc-import,.sc-del'))b.disabled=editorBusy;});
    el.querySelector('.sc-add').onclick = () => void commit(true);
    el.querySelector('.sc-del').onclick = () => {
      if (!current) { msg(l10n("menus.25543266d1df")); return; }
      if (!confirm(l10n("ui.ceee766db2b8"))) return;
      save(load().filter(s => s.id !== current)); select(null); msg(l10n("menus.a1a4a8f710b3"), true);
    };
    el.querySelector('.sc-ai').onclick = () => {
      el.close();
      document.querySelector('[data-tab="ai"]')?.click();
      const input = document.querySelector('#aiInput');
      if (input) {
        input.value = l10n("menus.55b0fa954cca");
        input.dispatchEvent(new Event('input', { bubbles: true })); input.focus(); input.setSelectionRange(input.value.length, input.value.length);
      }
    };
    const ta = el.querySelector('.sc-code');
    ta.addEventListener('keydown', e => {
      if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); }
      else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); void commit(true); }
    });
    return el;
  }
  function open(code) {
    if (!dialog) initialize();
    if(window.desktopWindow?.panelOnly==='script'){dialog.hidden=false;}else window.desk?.selectTab('script');
    if (code) { current = null; dialog.querySelector('.sc-name').value = ''; dialog.querySelector('.sc-lang').value = detectScriptLanguage(code); editor().value = code; paintLang(); }
    drawList();
    editor().focus();
  }
  function initialize(){dialog=build();const section=document.createElement('section');section.id='scriptTab';section.hidden=true;section.append(dialog);document.body.append(section);paintLang();drawList();try{const draft=JSON.parse(localStorage.getItem('desktop.script.draft'));if(draft){current=draft.id||null;dialog.querySelector('.sc-name').value=draft.name||'';dialog.querySelector('.sc-lang').value=['pnix','pine','js'].includes(draft.lang)?draft.lang:'pnix';editor().value=draft.code||'';paintLang();}}catch{}const saveDraft=()=>localStorage.setItem('desktop.script.draft',JSON.stringify({id:current,name:dialog.querySelector('.sc-name').value,lang:lang(),code:editor().value}));dialog.addEventListener('input',saveDraft);dialog.addEventListener('change',saveDraft);dialog.addEventListener('click',()=>setTimeout(saveDraft,0));if(window.desktopWindow?.panelOnly==='script'){document.querySelector('#deskPanel').append(section);section.hidden=false;dialog.hidden=false;}}
  initialize();
  function edit(id) {
    if(!load().some(s=>s.id===id))throw Error(l10n("menus.139f32e8043a"));
    open();select(id);editor().focus();
  }
  window.scriptIndicators = { open, edit, store: storeScript, list: load };
}

registerSavedScripts();

// used by the indicator picker (renderer/indicator-organizer.mjs)
export const savedScripts = () => load().map(s => ({ id: s.id, name: s.name, lib: s.lib || '', indicatorId: scriptIndicatorId(s.id), lang: s.lang }));
export function renameSavedScript(id, name) {
  const list = load(), item = list.find(s => s.id === id), title = String(name || '').trim().slice(0, 30);
  if (!item || !title) return false;
  item.name = title; item.displayName=title; if (item.meta) item.meta.name = title; save(list);
  try { register(item); } catch { /* the script window shows broken scripts */ }
  for(const c of window.grid?.cells?.()||[])for(const ind of c.widget?.chart?.indicators?.()||[])if(ind.indicatorId===scriptIndicatorId(id)){ind.name=title;ind._legend?.setOptions({title});}
  return true;
}
export function deleteSavedScript(id) { const list = load(), next = list.filter(s => s.id !== id); if (next.length === list.length) return false; save(next); return true; }
export function linkSavedScript(id,lib){const list=load(),item=list.find(s=>s.id===id);if(item){item.lib=lib;save(list);}}
