import {t as l10n} from "./i18n.mjs";
import {COMMANDS} from './ai-commands.mjs';
// AI quick requests ("프리셋"): the buttons above the AI panel's input.
// 2.0.57: the list is free - add, delete and re-order them in Options > AI 프리셋 (편집), let the AI do it (ai-edit-tools.mjs),
// or import a settings bundle. A fresh install starts with the 8 detailed slash recipes; the other 16 ready-made requests stay
// available under "기본 제공에서 추가".
const KEY='desktop.ai.presets.v5',OLD_KEY='desktop.ai.presets.v4';
export const MAX_PRESETS=40,MAX_NAME=24,MAX_PROMPT=3000;
// The slash ones expand into the detailed analysis recipes of ai-commands.mjs; the others are plain requests -
// typing the same words by hand works just as well.
const FIRST=['차트분석','자리판정','매물대','눌림목','돌파준비','시나리오','미너비니','추세추종'];
const PLAIN=[
 [l10n("menus.8c89cfbc3d61"),l10n("menus.38a61d7bdd52")],
 [l10n("menus.2cddc567228e"),l10n("menus.f0eea47c8e38")],
 [l10n("menus.75b98b986946"),l10n("menus.07bdf68b2b5e")],
 [l10n("menus.95f45012e18d"),l10n("menus.321730bd2250")],
 [l10n("menus.16f797637ffc"),l10n("menus.c6623e27f07b")],
 [l10n("menus.18eb4b8fcc2f"),l10n("menus.ec29c330f858")],
 [l10n("menus.92d8fb13273b"),l10n("menus.a785a29cabc0")],
 [l10n("menus.1eb8fbfc6ed5"),l10n("menus.876f011c099f")],
 [l10n("menus.e69056c21acb"),l10n("menus.4f2b60c5f0d9")],
 [l10n("menus.2e2467ff0585"),l10n("menus.b43fbcf246af")],
 [l10n("menus.7d81c849ad05"),l10n("menus.7d7aa94727d5")],
 [l10n("menus.d1a202c941df"),l10n("menus.e9d5b844ffde")],
 [l10n("ui.175b9028ef07"),l10n("menus.881c69b2abe0")],
 [l10n("menus.223b2aa3bd22"),l10n("menus.0b48407d1ee4")],
 [l10n("menus.cec1a9e493f1"),l10n("menus.73e1d6a22a8e")],
 [l10n("menus.807fdd4d6798"),l10n("menus.ebeb5671cd75")]
];
// All 24 ready-made requests (the library); a fresh install shows the first 8.
export const BUILTIN=[...FIRST.map(n=>[COMMANDS[n].label,'/'+n]),...PLAIN];
export const DEFAULTS=BUILTIN.slice(0,8);
const OLD_DEFAULT_COUNT=24;
export const cleanPresets=list=>(Array.isArray(list)?list:[]).map(x=>Array.isArray(x)?[String(x[0]??'').trim().slice(0,MAX_NAME),String(x[1]??'').trim().slice(0,MAX_PROMPT)]:null).filter(x=>x&&x[0]&&x[1]).slice(0,MAX_PRESETS);
export function readPresets(){
 try{
  const raw=localStorage.getItem(KEY);
  if(raw!==null){const p=JSON.parse(raw);if(Array.isArray(p))return cleanPresets(p);}
  // 2.0.56 and older kept exactly 24 buttons under the v4 key: keep the first 8 (what was shown first); the rest is still under "기본 제공에서 추가".
  const old=JSON.parse(localStorage.getItem(OLD_KEY)||'null');
  if(Array.isArray(old)&&old.length===OLD_DEFAULT_COUNT)return cleanPresets(old.slice(0,8));
 }catch{}
 return DEFAULTS.map(x=>[...x]);
}
export function writePresets(list){const clean=cleanPresets(list);try{localStorage.setItem(KEY,JSON.stringify(clean));}catch{}window.dispatchEvent(new Event('ai:presets'));return clean;}
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const button=(cls,text,title)=>{const b=el('button',cls,text);b.type='button';if(title)b.title=title;return b;};
export function initPresetEditor(panel){
 const title=el('h3');panel.append(title);
 const hint=el('p','hint',l10n("ui.c3fb7295bddd"));panel.append(hint);
 // ---- the working copy: nothing is stored until "프리셋 저장"
 let draft=[],editing=false,dirty=false;
 const fresh=([name,prompt])=>({id:crypto.randomUUID(),name,prompt,picked:false});
 const load=()=>{draft=readPresets().map(fresh);dirty=false;};
 // ---- toolbar (the only direct-child button of the panel stays the save button)
 const bar=el('div','preset-bar');
 const editBtn=button('pe-edit',l10n("ui.d482e14b4039"),l10n("menus.ebfa62d2ad23"));editBtn.setAttribute('aria-pressed','false');
 const tools=el('div','pe-tools');tools.hidden=true;
 const pickAll=button('pe-all',l10n("ui.0aa04a7002e3")),del=button('pe-del',l10n("menus.23d54f508f9f")),up=button('pe-up',l10n("menus.e694537df79f")),down=button('pe-down',l10n("menus.7832f0f9274a")),add=button('pe-add',l10n("ui.206bc94aaa0c")),reset=button('pe-reset',l10n("menus.816fc46d41de"),  l10n("menus.df5b3dd71bf7")),discard=button('pe-discard',l10n("menus.5c5ee5e4db5e"),l10n("menus.32c3bd454a4b"));
 const lib=el('select','pe-lib');lib.setAttribute('aria-label',l10n("menus.c729713a8716"));const libAdd=button('pe-lib-add',l10n("menus.be46366c102d"));
 tools.append(pickAll,del,up,down,add,lib,libAdd,reset,discard);bar.append(editBtn,tools);panel.append(bar);
 const list=el('div','preset-list');panel.append(list);
 const save=button(null,l10n("ui.8d59f8c07ef0"));save.removeAttribute('class');const status=el('span');status.role='status';panel.append(save,status);
 const picked=()=>draft.filter(d=>d.picked);
 const markDirty=()=>{if(!dirty){dirty=true;count();}};
 function count(){title.textContent=l10n("ui.e73bba6540b2")+draft.length+l10n("ui.11600c9ada77")+(dirty?l10n("menus.89b706e195ea"):'');}
 function refreshTools(){
  const n=picked().length;del.textContent=l10n("menus.23d54f508f9f")+(n?' ('+n+')':'');del.disabled=!n;up.disabled=!n;down.disabled=!n;
  pickAll.textContent=draft.length&&n===draft.length?l10n("menus.8562a24ae01a"):l10n("ui.0aa04a7002e3");pickAll.disabled=!draft.length;
  add.disabled=draft.length>=MAX_PRESETS;
  lib.replaceChildren();const missing=BUILTIN.filter(b=>!draft.some(d=>d.name.trim()===b[0]));
  for(const b of missing){const o=new Option(b[0],b[0]);o.title=b[1].slice(0,120);lib.add(o);}
  lib.disabled=libAdd.disabled=!missing.length||draft.length>=MAX_PRESETS;if(!missing.length)lib.add(new Option(l10n("menus.b8656dcafbbd"),''));
 }
 function draw(){
  list.replaceChildren();list.classList.toggle('editing',editing);
  draft.forEach((d,i)=>{
   const row=el('div','preset-editor-row');row.dataset.id=d.id;
   if(editing){const pick=el('input','pe-pick');pick.type='checkbox';pick.checked=d.picked;pick.setAttribute('aria-label',`${i+1}${l10n("menus.f67d6c229959")}`);pick.onchange=()=>{d.picked=pick.checked;refreshTools();};row.append(pick);}
   const name=el('input');name.value=d.name;name.maxLength=MAX_NAME;name.setAttribute('aria-label',`${i+1}${l10n("menus.6142d12da3ce")}`);name.oninput=()=>{d.name=name.value;markDirty();};
   const text=el('textarea');text.value=d.prompt;text.maxLength=MAX_PROMPT;text.rows=2;text.setAttribute('aria-label',`${i+1}${l10n("menus.3b8bfc466848")}`);text.oninput=()=>{d.prompt=text.value;markDirty();};
   row.append(name,text);list.append(row);
  });
  if(!draft.length)list.append(el('p','hint',l10n("menus.ee53c38868c1")));
  refreshTools();count();
 }
 // ---- edit mode
 editBtn.onclick=()=>{editing=!editing;editBtn.setAttribute('aria-pressed',String(editing));editBtn.textContent=editing?l10n("menus.f2419689cd50"):l10n("ui.d482e14b4039");tools.hidden=!editing;if(!editing)for(const d of draft)d.picked=false;draw();};
 pickAll.onclick=()=>{const all=draft.length&&picked().length===draft.length;for(const d of draft)d.picked=!all;draw();};
 del.onclick=()=>{const n=picked().length;if(!n)return;draft=draft.filter(d=>!d.picked);markDirty();status.textContent=n+l10n("menus.fcacaeda01c8");draw();};
 const shift=dir=>{if(dir<0){for(let i=1;i<draft.length;i++)if(draft[i].picked&&!draft[i-1].picked)[draft[i-1],draft[i]]=[draft[i],draft[i-1]];}else{for(let i=draft.length-2;i>=0;i--)if(draft[i].picked&&!draft[i+1].picked)[draft[i+1],draft[i]]=[draft[i],draft[i+1]];}markDirty();draw();};
 up.onclick=()=>shift(-1);down.onclick=()=>shift(1);
 add.onclick=()=>{if(draft.length>=MAX_PRESETS){status.textContent=l10n("menus.99a653db836e")+MAX_PRESETS+l10n("menus.802ed6718f0c");return;}draft.push(fresh([l10n("menus.48d0d614935d"),'']));markDirty();draw();const last=list.querySelector('.preset-editor-row:last-child input:not(.pe-pick)');last?.focus();last?.select();};
 libAdd.onclick=()=>{const b=BUILTIN.find(x=>x[0]===lib.value);if(!b||draft.length>=MAX_PRESETS)return;draft.push(fresh(b));markDirty();status.textContent='「'+b[0]+l10n("menus.64073ac81006");draw();};
 reset.onclick=()=>{draft=DEFAULTS.map(fresh);markDirty();status.textContent=l10n("ui.3b7a49010a15");draw();};
 discard.onclick=()=>{load();status.textContent=l10n("ui.942b0a6d4ec4");draw();};
 save.onclick=()=>{
  for(const row of list.querySelectorAll('.preset-editor-row')){const d=draft.find(x=>x.id===row.dataset.id);if(d){d.name=row.querySelector('input:not(.pe-pick)').value;d.prompt=row.querySelector('textarea').value;}}
  const bad=draft.findIndex(d=>!d.name.trim()||!d.prompt.trim());
  if(bad>=0){status.textContent=(bad+1)+l10n("menus.902d7cb19d7a");list.querySelectorAll('.preset-editor-row')[bad]?.querySelector('input:not(.pe-pick)')?.focus();return;}
  const saved=writePresets(draft.map(d=>[d.name,d.prompt]));dirty=false;count();status.textContent=l10n("menus.1aae4c16da44")+saved.length+l10n("ui.11600c9ada77");
 };
 // presets changed elsewhere (AI, settings import): follow unless there are unsaved edits here
 window.addEventListener('ai:presets',()=>{if(dirty)return;load();draw();});
 load();draw();
}

