import {t as l10n} from "./i18n.mjs";
import {collectExtras,applyExtras} from './settings-extras.mjs';
import {exportSavedScripts,importSavedScripts} from './script-ui.mjs';
import {collectMore,applyMore} from './bundle-more.mjs';
// One JSON for all user settings ("more" carries whatever the named sections do not). Prices, financial caches and keys are excluded.
import {FORMAT,SETTINGS_IDS,settingsOnly,MODES,validateBundle,hasSecretKeys,describeBundle,mergeShortcuts,mergeNamed,mergeIndicatorTemplate,mergeSetupConfig,mergeSubtabs} from './bundle-merge.mjs';
import {validateBindings,stripReserved} from './shortcut-model.mjs';
import {captureTemplate,savedTemplate,applyTemplate} from './indicator-template.mjs';
import {load as loadSetup,save as saveSetup,sanitize as sanitizeSetup,newExtraId} from './setup-config.mjs';

const SCREENER_SAVED='desktop.screener.saved.v1',SCREENER_PREFS='desktop.screener.v1',TEMPLATE='desktop.indicatorTemplate.v1';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const jget=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??d;}catch{return d;}};
const jset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
const api=async(name,arg)=>{const r=await window.tossDesk[name](arg);if(!r.ok)throw Error(r.error?.message||l10n("ui.732fe33ab164"));return r.data;};
// ---------- collect ----------
export async function collect(ids=SETTINGS_IDS){
 const s={},want=new Set(ids.filter(id=>SETTINGS_IDS.includes(id)));
 if(want.has('shortcuts'))s.shortcuts={bindings:structuredClone(window.appPreferences?.shortcuts||{})};
 if(want.has('layouts')){
  await window.desktopUI?.save?.();
  const lay=await api('layoutGet'),pres=await api('presentationGet');
  s.layouts={current:window.desktopUI?.getState?.()||lay.current,named:(lay.named||[]).map(({name,state})=>({name,state})),chrome:structuredClone(pres.chrome),panels:{panels:pres.panels,panelOrder:pres.panelOrder,split:pres.split}};
 }
 if(want.has('subtabs')){
  const pres=await api('presentationGet'),ext=await api('extensionsList');
  // tabs created by an installed extension are rebuilt from the extension itself, so only hand-made tabs are listed separately
  s.subtabs={customTabs:(pres.customTabs||[]).filter(t=>!/^custom-(ext|adn)-/.test(t.id)),extensions:(ext.installed||[]).filter(x=>x.ok&&x.extension).map(x=>x.extension)};
 }
 if(want.has('indicators')){const w=window.grid?.active?.()?.widget;s.indicators={template:(w&&captureTemplate(w))||savedTemplate()||{indicators:[]},scripts:exportSavedScripts(),organizer:jget('penny.indicators.org.v1',null)};}
 if(want.has('strategies'))s.strategies={screener:{saved:jget(SCREENER_SAVED,[]),prefs:jget(SCREENER_PREFS,null)},setup:loadSetup()};
 await collectExtras(want,s);
 if(want.has('more'))s.more=await collectMore();
 const bundle={format:FORMAT,app:'Penny Chart',createdAt:new Date().toISOString(),sections:s};
 if(hasSecretKeys(bundle))throw Error(l10n("ui.7b4910d54170"));
 return bundle;
}
// ---------- apply ----------
// choices: {shortcuts:'replace'|'merge'|undefined, ...}  (undefined = leave alone). Returns report lines.
export async function apply(bundle,choices){
 const v=validateBundle(bundle);if(!v.ok)throw Error(v.reason);
 bundle=settingsOnly(bundle);choices=Object.fromEntries(Object.entries(choices).filter(([id])=>SETTINGS_IDS.includes(id)));
 const s=bundle.sections,report=await applyExtras(bundle.sections,choices);
 if(choices.shortcuts&&s.shortcuts){
  const cur=window.appPreferences.shortcuts,inc=stripReserved(s.shortcuts.bindings||{});
  let next,note;
  if(choices.shortcuts==='replace'){next={...cur,...Object.fromEntries(Object.keys(cur).map(k=>[k,[]])),...Object.fromEntries(Object.entries(inc).filter(([k])=>k in cur))};note=l10n("ui.571b34ec800c");}
  else{const m=mergeShortcuts(cur,inc);next=m.value;note=l10n("menus.738d79ec44c4")+m.added.length+l10n("ui.81cf76cd1de0")+(m.skipped.length?l10n("ui.ef3df7c40e6a")+m.skipped.length+l10n("ui.3a9b2310e1e2"):'')+'.';}
  const checked=validateBindings(next);const r=await window.tossDesk.saveAppPreferences({shortcuts:checked});if(!r.ok)throw Error(r.error.message);window.appPreferences=r.data;window.shortcutsUI?.refreshHints?.();report.push(note);
 }
 const BUILTIN=['watch','order','macro','ai','news','account','flow','alerts','objects','data','screener','layers','verdict','coinflow','social','insight','breadth'];
 if(choices.subtabs&&s.subtabs){
  const S=s.subtabs,pres=await api('presentationGet'),mine=(pres.customTabs||[]).filter(t=>!/^custom-(ext|adn)-/.test(t.id)),fromExt=(pres.customTabs||[]).filter(t=>/^custom-(ext|adn)-/.test(t.id));
  let tabs,added;
  if(choices.subtabs==='replace'){tabs=(S.customTabs||[]).slice(0,12-fromExt.length);added=tabs.length;}
  else{const m=mergeSubtabs(mine,S.customTabs||[],{max:12-fromExt.length});tabs=[...mine,...m.add];added=m.add.length;}
  const ids=tabs.map(t=>t.id),keep=new Set([...BUILTIN,...fromExt.map(t=>t.id),...ids]);
  const patch={customTabs:[...tabs,...fromExt],panels:[...new Set([...(pres.panels||[]).filter(id=>keep.has(id)),...ids])],panelOrder:[...new Set([...(pres.panelOrder||[]).filter(id=>keep.has(id)),...ids])]};
  await api('presentationSave',patch);
  let installedExt=0,waiting=0;
  for(const e of S.extensions||[]){
   const have=(await api('extensionsList')).installed.some(x=>x.summary?.id===e.manifest?.id);if(have&&choices.subtabs==='merge')continue;
   const r=await api('extensionsPropose',{extension:e});if(!r.valid)continue;
   if(window.extensionsUI?.panelOnly(e)){await window.extensionsUI.installByName(r.name);installedExt++;}else waiting++;
  }
  report.push(l10n("ui.73d85d558b87")+added+l10n("ui.11600c9ada77")+(choices.subtabs==='replace'?l10n("ui.88694ddf3417"):l10n("ui.e18e5f04af0d"))+l10n("ui.97ef6e51b7f7")+installedExt+l10n("ui.98f31cc95b62")+(waiting?l10n("ui.d00721e7c1e4")+waiting+l10n("ui.fa4dbda597cd"):'')+'.');
 }
 if(choices.layouts&&s.layouts){
  const L=s.layouts;
  if(choices.layouts==='replace'){
   const cur=await api('layoutGet');for(const n of cur.named||[])await api('layoutRemove',{id:n.id});for(const n of L.named||[])await api('layoutPut',{name:n.name,state:n.state});
   const pres=await api('presentationGet'),patch={};
   if(L.chrome)patch.chrome={...pres.chrome,...L.chrome};
   if(L.panels){const known=new Set([...BUILTIN,...(pres.customTabs||[]).map(t=>t.id)]);patch.panels=(L.panels.panels||[]).filter(id=>known.has(id));patch.panelOrder=(L.panels.panelOrder||[]).filter(id=>known.has(id));if(L.panels.split&&known.has(L.panels.split.child))patch.split=L.panels.split;}
   await api('presentationSave',patch);if(L.current){await api('layoutSave',{state:L.current});await window.desktopUI?.applyState?.(L.current);}report.push(l10n("ui.6087988f2058")+(L.named||[]).length+l10n("ui.3e8c9f738221"));
  }else{
   const cur=await api('layoutGet'),m=mergeNamed(cur.named||[],L.named||[],{max:30});for(const n of m.add)await api('layoutPut',{name:n.name,state:n.state});
   report.push(l10n("ui.2d5c63859c25")+m.add.length+l10n("ui.81cf76cd1de0")+(m.dropped?l10n("ui.b4eff7fb9885")+m.dropped+l10n("ui.8d17680976e9"):'')+l10n("ui.3a6d848d7606"));
  }
 }
 if(choices.indicators&&s.indicators){
  if(s.indicators.scripts){const scripts=importSavedScripts(s.indicators.scripts,choices.indicators);report.push(l10n("ui.5d28ff5c0cf0")+scripts.length+l10n("ui.e0bbcd6b00c9"));}
  if(s.indicators.organizer&&choices.indicators==='replace')jset('penny.indicators.org.v1',s.indicators.organizer);
  const inc=s.indicators.template,cur=savedTemplate();let value;
  if(choices.indicators==='replace'){value=inc;report.push(l10n("ui.b0f6def9b1fe")+(inc.indicators||[]).length+l10n("ui.022472d72707"));}
  else{const m=mergeIndicatorTemplate(cur,inc);value=m.value;report.push(l10n("menus.1e3e49832005")+m.added+l10n("ui.bc0156fd082c"));}
  try{localStorage.setItem(TEMPLATE,JSON.stringify(value));}catch{}
  const w=window.grid?.active?.()?.widget;if(w&&!w.isDestroyed)try{applyTemplate(w,value);report.push(l10n("ui.6464e5a3fc2b"));}catch{}
 }
 if(choices.strategies&&s.strategies){
  const T=s.strategies;
  if(T.screener){
   if(choices.strategies==='replace'){jset(SCREENER_SAVED,T.screener.saved||[]);if(T.screener.prefs)jset(SCREENER_PREFS,T.screener.prefs);report.push(l10n("ui.b80a2a2e4ee2")+(T.screener.saved||[]).length+l10n("ui.559193d856b0"));}
   else{const cur=jget(SCREENER_SAVED,[]),m=mergeNamed(cur,T.screener.saved||[],{max:50});jset(SCREENER_SAVED,[...cur,...m.add]);report.push(l10n("ui.72ab4ac78df1")+m.add.length+l10n("ui.bc0156fd082c"));}
  }
  if(T.setup){
   if(choices.strategies==='replace'){saveSetup(sanitizeSetup(T.setup));report.push(l10n("ui.4715aaac872e"));}
   else{const m=mergeSetupConfig(loadSetup(),sanitizeSetup(T.setup),()=>newExtraId(loadSetup()));saveSetup(m.value);report.push(l10n("ui.cc1742394cc5")+m.added+l10n("ui.b958863eb042"));}
  }
  report.push(l10n("ui.d47f8365757a"));
 }
 // last: it stages storage / files for the next start and pauses layout saving until then
 if(choices.more&&s.more)report.push(await applyMore(s.more,choices.more,choices.layouts==='replace'?s.layouts?.current:null));
 return report;
}
// ---------- one settings file, one import mode ----------
export function initBundleUI(panel){
 const section=el('section','op-sec bundle-settings data-section');section.append(el('h3',null,l10n("ui.c14a567ea996")),el('p','hint',l10n("ui.8471a98f68bc")));
 const status=el('p','transfer-result');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 let busy=false;const buttons=[];
 const mk=(text,fn)=>{const b=el('button',null,text);b.type='button';buttons.push(b);b.onclick=async()=>{if(busy)return;busy=true;buttons.forEach(x=>x.disabled=true);try{await fn();}catch(e){status.textContent=e.message;}finally{busy=false;buttons.forEach(x=>x.disabled=false);}};return b;};
 const columns=el('div','transfer-columns'),exp=el('div','transfer-card'),imp=el('div','transfer-card file-drop-zone');
 exp.append(el('h4',null,l10n("ui.c3a6ac356a63")),el('p','hint',l10n("ui.ef733c3b8402")));
 exp.append(mk(l10n("ui.c3a6ac356a63"),async()=>{const bundle=await collect();const r=await api('bundleSave',{text:JSON.stringify(bundle,null,1),name:'Penny-settings'});status.textContent=r.canceled?l10n("ui.72a564eab4ea"):l10n("ui.fde58b051e09")+r.saved;document.dispatchEvent(new Event('data:export-folder'));}));
 imp.tabIndex=0;imp.setAttribute('aria-label',l10n("menus.1844b09bb752"));imp.append(el('h4',null,l10n("ui.7cf2b30a552d")),el('p','hint',l10n("ui.1907e84fba72")));
 const preview=el('div','bundle-preview');preview.hidden=true;let loaded=null;
 const mode=el('select');mode.id='settingsImportMode';mode.setAttribute('aria-label',l10n("ui.47ef8d94ee64"));for(const [id,label]of Object.entries(MODES))mode.add(new Option(label,id));mode.value='merge';
 const restart=mk(l10n("ui.e2184bdfd4c0"),()=>window.tossDesk.restartApp());restart.className='bundle-restart';restart.hidden=true;
 function show(text){
  loaded=null;preview.hidden=true;preview.replaceChildren();let b;try{b=JSON.parse(text);}catch{throw Error(l10n("ui.b9375aa349dd"));}
  const v=validateBundle(b);if(!v.ok)throw Error(v.reason);loaded=settingsOnly(b);const list=describeBundle(loaded);if(!list.length){loaded=null;throw Error(l10n("ui.5347026d6aa9"));}
  preview.append(el('p','hint',list.map(d=>d.label).join(' · ')));
  const row=el('div','row settings-import-actions');row.append(mode,mk(l10n("ui.61de7f00d97f"),async()=>{
   if(!loaded)throw Error(l10n("ui.a55fcc71e188"));
   if(mode.value==='replace'&&!confirm(l10n("ui.e2e206c10b3d")))return;
   const choices=Object.fromEntries(Object.keys(loaded.sections).map(id=>[id,mode.value]));const report=await apply(loaded,choices);status.textContent=report.join(' ');preview.hidden=true;restart.hidden=false;
  }));preview.append(row);preview.hidden=false;
 }
 const actions=el('div','row');actions.append(mk(l10n("ui.7cf2b30a552d"),async()=>{const r=await api('bundleOpen');if(r.canceled)return;show(r.text);status.textContent=r.name+l10n("ui.54f7b6636234");}),restart);imp.append(actions,preview);
 imp.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy';imp.classList.add('drop-active');}});
 imp.addEventListener('dragleave',e=>{if(!imp.contains(e.relatedTarget))imp.classList.remove('drop-active');});
 imp.addEventListener('drop',async e=>{e.preventDefault();e.stopPropagation();imp.classList.remove('drop-active');if(busy)return;try{if(e.dataTransfer.files.length!==1)throw Error(l10n("ui.14baeda5e7ba"));const file=e.dataTransfer.files[0];if(!/\.json$/i.test(file.name)||file.size>64*1024*1024)throw Error(l10n("ui.54ef8be37549"));show(await file.text());status.textContent=file.name+l10n("ui.54f7b6636234");}catch(err){status.textContent=err.message;}});
 columns.append(exp,imp);section.append(columns,status);panel.append(section);window.settingsBundle={collect,apply,validate:validateBundle};return section;
}
