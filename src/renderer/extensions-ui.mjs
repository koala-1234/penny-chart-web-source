import {t as l10n} from "./i18n.mjs";
// Local JSON authoring and review, under the subtab manager.
import {applyStyle} from './shelf-style.mjs';
const $call=async(name,arg)=>{const r=await window.tossDesk[name](arg);if(!r.ok)throw Error(r.error?.message||l10n("ui.732fe33ab164"));return r.data;};
const tabId=(extId,panelId)=>('custom-ext-'+extId+'-'+panelId).toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/-+/g,'-').slice(0,60).replace(/-$/,'');
const contentOf=panel=>panel.components.map(c=>c.type==='text'?c.text:c.type==='stat'?c.label+': '+c.value:'').filter(Boolean).join('\n');
const newsOf=panel=>{const n=panel.components.find(c=>c.type==='news');return n?{scope:n.scope||'mixed',keywords:(n.keywords||[]).map(k=>k.trim()),limit:n.limit||10,...(n.label?{label:n.label}:{})}:undefined;};
const symbolsOf=panel=>[...new Set(panel.components.filter(c=>c.type==='symbols').flatMap(c=>c.symbols).map(s=>s.toUpperCase()).filter(s=>/^[A-Z0-9.-]{1,20}$/.test(s)))].slice(0,30);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
export function initExtensionsUI(panel){
 const section=el('details','ext-settings subtab-creation');section.id='subtabCreation';section.append(el('summary',null,l10n("ui.770f7c048b40")));
 const bar=el('div','ext-bar'),refresh=el('button',null,l10n("ui.deb94acf38da")),folder=el('button',null,l10n("ui.032bb418adce")),status=el('span','ext-status');refresh.type=folder.type='button';status.setAttribute('role','status');bar.append(refresh,folder,status);
 const inboxHost=el('div','ext-list'),installedHost=el('div','ext-list');section.append(bar,el('p','hint',l10n("ui.4bcfb287eb28")),el('h4',null,l10n("ui.eb5dbc021727")),inboxHost,el('h4',null,l10n("ui.bd338e7c8ea0")),installedHost);panel.append(section);
 const note=t=>status.textContent=t;
 // natural language -> LLM (with the spec below) -> JSON -> paste here -> validated into the inbox -> you confirm the install
 const make=el('div','ext-create');make.append(el('p','hint',l10n("ui.cb2cfb2451c6")));
 const autoRow=el('label','check'),autoCb=el('input');autoCb.type='checkbox';autoCb.checked=(()=>{try{return localStorage.getItem('desk.ext.autoPanels')!=='off';}catch{return true;}})();autoCb.onchange=()=>{try{localStorage.setItem('desk.ext.autoPanels',autoCb.checked?'on':'off');}catch{}};autoRow.append(autoCb,document.createTextNode(l10n("ui.3cb1224237d5")));make.append(autoRow);
 const copySpec=el('button',null,l10n("ui.aca1ab95b0a2"));copySpec.type='button';
 copySpec.onclick=async()=>{try{const spec=await $call('extensionsSpec');await navigator.clipboard.writeText(spec.text+l10n("ui.c02f9bf24391"));note(l10n("menus.cc565c8e1b47"));}catch(e){note(e.message);}};
 const pasteBox=el('details','ext-paste'),pSum=el('summary',null,l10n("ui.84c1115843de"));const ta=el('textarea');ta.rows=7;ta.spellcheck=false;ta.placeholder=l10n("ui.40a9055255a5");ta.setAttribute('aria-label',l10n("menus.e9088ee1d730"));
 const out=el('div','ext-paste-result');const add=el('button',null,l10n("ui.9b37b88c55ac"));add.type='button';
 add.onclick=async()=>{out.replaceChildren();if(!ta.value.trim()){note(l10n("menus.99b77fb71d05"));return;}add.disabled=true;try{const r=await $call('extensionsPropose',{extension:ta.value});
  if(r.valid){let parsed=null;try{parsed=JSON.parse(ta.value);}catch{}if(autoCb.checked&&panelOnly(parsed)){await installByName(r.name);note(r.summary.name+l10n("menus.137680c2e561"));}else note(r.summary.name+l10n("menus.76970b94d735"));ta.value='';await load();}
  else{out.append(el('p','ext-warn',l10n("menus.d1db688695f0")));const ul=el('ul','ext-errors');for(const e of r.errors)ul.append(el('li',null,e.path+' — '+e.message+(e.allowed?l10n("menus.842218cd32cf")+e.allowed.slice(0,10).join(', ')+')':'')));out.append(ul);}}catch(e){note(e.message);}finally{add.disabled=false;}};
 const review=el('button',null,l10n('panels.moduleReview'));review.type='button';review.onclick=()=>window.pennyModules.openReview();
 pasteBox.append(pSum,ta,add,out);make.append(copySpec,pasteBox,el('p','hint',l10n('panels.moduleHelp')),review);section.insertBefore(make,bar);
 function card(item,actions){
  const box=el('article','ext-card'+(item.ok?'':' bad')),s=item.summary||{};
  box.append(el('strong',null,s.name?s.name+' '+s.version:item.name));if(s.author)box.append(el('span','dim',' · '+s.author));
  if(s.description)box.append(el('p','hint',s.description));
  if(!item.ok){const ul=el('ul','ext-errors');for(const e of item.errors||[])ul.append(el('li',null,e.path+' — '+e.message+(e.allowed?l10n("menus.842218cd32cf")+e.allowed.slice(0,12).join(', ')+')':'')));box.append(el('p','ext-warn',l10n("menus.78d004c9181d")),ul);}
  else{
   box.append(el('h5',null,l10n("menus.05393d970252")));const adds=el('ul');for(const a of s.adds.length?s.adds:[l10n("menus.e3d25cd124ab")])adds.append(el('li',null,a));box.append(adds);
   box.append(el('h5',null,l10n("menus.1cc04612f9f5")));const pl=el('ul');for(const p of s.permissions.length?s.permissions:[{label:l10n("ui.d58fa73adc42")}])pl.append(el('li',null,p.label));box.append(pl);
  }
  const row=el('div','ext-actions');for(const a of actions)row.append(a);box.append(row);return box;
 }
 const btn=(text,fn,cls)=>{const b=el('button',cls,text);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){note(e.message);}finally{b.disabled=false;}};return b;};
 async function install(item){
  const s=item.summary,ext=item.extension;await $call('extensionsInstall',{name:item.name});
  for(const p of ext.contributes.panels||[]){const id=tabId(s.id,p.id);await window.customPanels.upsert({id,title:p.title,content:contentOf(p),symbols:symbolsOf(p),news:newsOf(p)});
   if(p.design?.layout?.type==='split'){if(p.design.layout.ratio)try{localStorage.setItem('desk.childRatio',String(p.design.layout.ratio));window.subpanelLayout?.setRatio?.(p.design.layout.ratio);}catch{}await window.tossDesk.presentationSave({split:{enabled:true,orientation:'vertical',child:id}});}}
  paintTabs();note(s.name+l10n("menus.767e2a39d8ff"));await load();
 }
 async function remove(item){
  const s=item.summary,prefix=('custom-ext-'+s.id).toLowerCase().replace(/[^a-z0-9-]/g,'-');await $call('extensionsRemove',{id:s.id});
  for(const t of window.customPanels.list())if(t.id.startsWith(prefix))await window.customPanels.remove(t.id).catch(()=>{});note(s.name+l10n("menus.0f76461c5e08"));await load();
 }
 // accent / weight / size / emphasis from the panel's design tokens, drawn on its tab button
 let installed=[],lastInbox=[];
 function paintTabs(){for(const it of installed)if(it.ok)for(const p of it.extension.contributes.panels||[]){const b=document.querySelector('.desk-tabs [data-tab="'+tabId(it.summary.id,p.id)+'"]');if(b)applyStyle(b,p.design?{color:p.design.accent,weight:p.design.weight,size:p.design.size,emph:p.design.emphasis}:null);}}
 async function load(){
  try{const data=await $call('extensionsList');installed=data.installed;lastInbox=data.inbox;inboxHost.replaceChildren();installedHost.replaceChildren();
   if(!data.inbox.length)inboxHost.append(el('p','hint',l10n("ui.76d66a27d991")));
   for(const it of data.inbox)inboxHost.append(card(it,[...(it.ok?[btn(l10n("ui.d563c2cec55c"),()=>install(it),'primary')]:[]),btn(l10n("ui.6db5f96bd1eb"),async()=>{await $call('extensionsDiscard',{name:it.name});await load();})]));
   if(!data.installed.length)installedHost.append(el('p','hint',l10n("ui.34cd061e92d5")));
   for(const it of data.installed)installedHost.append(card(it,[btn(l10n("ui.fc81e222b97c"),()=>remove(it))]));
   paintTabs();
  }catch(e){note(e.message);}
 }
 refresh.onclick=()=>{note('');void load();};folder.onclick=()=>void $call('extensionsOpenFolder').catch(e=>note(e.message));
 document.addEventListener('options:tab',e=>{if(e.detail==='subtabs')void load();});
 new MutationObserver(()=>paintTabs()).observe(document.querySelector('.desk-tabs'),{childList:true});
 void load();
 // A sub tab is only text / numbers / symbol links (no code, no orders, no accounts), so an extension that contains nothing but panels
 // (permission panel.add only) can be installed without the extra confirmation. Menus, actions and screener conditions still ask first.
 const autoOn=()=>{try{return localStorage.getItem('desk.ext.autoPanels')!=='off';}catch{return true;}};
 const panelOnly=ext=>{const c=ext?.contributes||{},perms=ext?.manifest?.permissions||[];return Object.keys(c).length>0&&Object.keys(c).every(k=>k==='panels')&&perms.length>0&&perms.every(p=>p==='panel.add');};
 async function installByName(name){await load();const it=lastInbox.find(x=>x.name===name&&x.ok);if(!it)throw Error(l10n("menus.f9283de6cd8e"));await install(it);return it.summary;}
 window.extensionsUI={autoOn,panelOnly,installByName};
 return {load,paintTabs,get installed(){return installed;}};
}
