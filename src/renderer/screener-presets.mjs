import {t as l10n,relocalizeName} from "./i18n.mjs";
import {SCREEN_PRESETS,PRESET_CATEGORIES} from './screener-preset-catalog.mjs';
import {QUICK_PRESETS} from './screener-quick-presets.mjs';
// 3.2.100: one dropdown (grouped by category) + description + apply / copy. It lists every built-in preset
// (quick price-volume ones and the earnings / RS catalogue) and the user's saved screens; all of them open in the same screener.
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const CATALOG_LABEL=Object.fromEntries(PRESET_CATEGORIES);
const LIBRARY=[...QUICK_PRESETS,...SCREEN_PRESETS.map(p=>({...p,cat:CATALOG_LABEL[p.group]||p.group}))];
export function initScreenerPresets({getSaved,getExtras=()=>[],applyPreset,duplicate}){
 const anchor=document.getElementById('presetLibrary'),root=el('section','preset-search-panel simple');root.id='presetSearchPanel';root.setAttribute('aria-label',l10n("ui.03c102d3b149"));
 const headRow=el('div','preset-search-head'),title=el('strong','',l10n("ui.03c102d3b149")),wrap=el('div');wrap.append(title);headRow.append(wrap);root.append(headRow);
 document.querySelector('.filters').before(root);
 // 2.6.18: preset (left) and the run controls (right) share one row instead of two stacked boxes
 const row=el('div','scr-toprow'),run=document.querySelector('.runbar');root.before(row);row.append(root);if(run)row.append(run);
 const button=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b;};
 let pickRows=new Map();
 const bar=el('div','preset-dropdown'),sel=document.createElement('select'),info=el('p','preset-dropdown-info','');sel.id='presetSelect';sel.setAttribute('aria-label',l10n("ui.d899acd256a2"));
 const picked=()=>pickRows.get(sel.value);
 const applyBtn=button(l10n("ui.e01dd02f527f"),()=>{const r=picked();if(!r)return;applyPreset({...structuredClone(r.config),presetReadOnly:r.group!=='saved'});root.classList.add('compact');document.getElementById('status').textContent=r.note||r.name+l10n("menus.dd351058dfeb");},'preset-apply');
 const copyBtn=button(l10n("menus.c7397ca51517"),()=>{const r=picked();if(!r)return;duplicate(structuredClone(r.config));root.classList.add('compact');},'preset-copy');
 bar.append(sel,applyBtn,copyBtn);root.append(bar,info);
 const describe=()=>{const r=picked();info.textContent=r?[r.description,r.note].filter(Boolean).join(' · '):'';applyBtn.disabled=copyBtn.disabled=!r;};
 sel.onchange=()=>{describe();root.classList.remove('compact');};
 function paint(){
  const saved=getSaved().map((s,i)=>({id:'saved-'+i,group:'saved',name:relocalizeName(s.screenName),description:l10n("ui.477bfca73938"),config:s})),extras=getExtras().map((x,i)=>({...x,id:'ext-'+i,group:'saved'}));
  const groups=new Map();for(const p of LIBRARY){const g=p.cat||l10n("ui.7f1d8c413d3d");if(!groups.has(g))groups.set(g,[]);groups.get(g).push(p);}
  if(saved.length||extras.length)groups.set(l10n("ui.72f5bef6b41c"),[...saved,...extras]);
  const prev=sel.value;sel.replaceChildren(new Option(l10n("ui.d7e49b58f27c")+[...groups.values()].reduce((n,g)=>n+g.length,0)+l10n("ui.3c593db6dee0"),''));pickRows=new Map();
  for(const [g,rows] of groups){const og=document.createElement('optgroup');og.label=g;for(const r of rows){og.append(new Option(r.name,r.id));pickRows.set(r.id,r);}sel.append(og);}
  sel.value=pickRows.has(prev)?prev:'';describe();
 }
 anchor.textContent=l10n("ui.03c102d3b149");anchor.removeAttribute('aria-haspopup');anchor.removeAttribute('aria-expanded');anchor.onclick=()=>{root.classList.remove('compact');root.scrollIntoView({block:'start',behavior:'smooth'});sel.focus();};
 paint();return {refresh:paint};
}
