// Add-ons (docs/ADDONS.md): indicators and panels that come from one .penny-addon.json file. The files, on / off and the
// permission list are kept by src-tauri/src/mods/addons.rs; this file puts an add-on's parts into the app and takes them out again.
//  - an indicator is registered like a saved script (script-js.mjs): its code runs only in the sandboxed runner
//  - a panel is a sub tab whose section holds a sandboxed page (module-host.mjs mountAddon)
// Turning an add-on off "parks" its indicators (chart tab, chart, settings) so they come back when it is turned on again.
import {t as l10n} from './i18n.mjs';
import {registerJs} from './script-js.mjs';
import {compilePine} from './pine/index.mjs';
import {describeSandboxed} from './script-ui.mjs';

const PARKED='penny.addons.parked.v1',REV='penny.addons.rev',PREFIX='addon-',TAB='custom-adn-';
const call=async(name,arg)=>{const r=await window.tossDesk[name](arg);if(!r?.ok)throw Error(r?.error?.message||l10n('addons.failed'));return r.data;};
export const addonIndicatorId=(id,indicator)=>PREFIX+id+'--'+indicator;
export const addonTabId=(id,panel)=>TAB+id+'--'+panel;
const ownerOf=indicatorId=>indicatorId.slice(PREFIX.length).split('--')[0];
let items=[],app='';
const live=new Map();     // indicator id -> what is registered now ('' after its add-on was turned off)
const failures=new Map(); // add-on id -> last error, shown in the options tab
const listeners=new Set();
/** Usable before initAddons: the options tab is built earlier in the start-up. */
export function onAddonsChange(f){listeners.add(f);return()=>listeners.delete(f);}
const changed=()=>{for(const f of listeners)try{f();}catch(e){console.error(e);}};
const fault=(id,message)=>{const text=String(message||'').slice(0,200);if(failures.get(id)===text)return;failures.set(id,text);changed();};

const parked=()=>{try{const v=JSON.parse(localStorage.getItem(PARKED)||'[]');return Array.isArray(v)?v.filter(p=>p&&typeof p.entry?.indicatorId==='string'):[];}catch{return [];}};
const savePark=list=>{try{localStorage.setItem(PARKED,JSON.stringify(list.slice(-200)));}catch{/* storage blocked */}};
const isAddon=id=>typeof id==='string'&&id.startsWith(PREFIX);
/** false only for an indicator of an add-on that is off, broken or gone */
export const usable=indicatorId=>!isAddon(indicatorId)||live.has(indicatorId);

function registerOne(item,ind){
 const id=addonIndicatorId(item.id,ind.id);
 if(!ind.meta?.plots?.length)throw Error(l10n('addons.err.check'));
 const meta=structuredClone(ind.meta);meta.name=ind.name;
 if(ind.lang==='pine'){const c=compilePine(ind.code);if(!c.ok)throw Error(c.diagnostics[0]?.message||l10n('addons.err.check'));registerJs({id,name:ind.name,pine:c.js,meta:{...meta,volumeIndependent:c.meta.volumeIndependent}},id);}
 else registerJs({id,name:ind.name,code:ind.code,meta},id);
 live.set(id,item.id);
}
function register(item){for(const ind of item.indicators)try{registerOne(item,ind);}catch(e){fault(item.id,ind.name+': '+e.message);}}
const on=item=>item.ok&&item.enabled&&!item.blocked;

const cells=()=>{try{return window.grid?.cells?.()||[];}catch{return [];}};
const tabNow=()=>window.desktopUI?.activeId||'';
function park(id){
 const list=parked(),tab=tabNow();let n=0;
 for(const c of cells()){
  const chart=c.widget?.chart;if(!chart||c.widget.isDestroyed)continue;
  let saved=[];try{saved=chart.getState().indicators||[];}catch{/* chart closing */}
  for(const entry of saved)if(isAddon(entry.indicatorId)&&ownerOf(entry.indicatorId)===id){list.push({tab,pane:c.id,entry:structuredClone(entry)});n++;}
  for(const i of [...chart.indicators()])if(isAddon(i.indicatorId)&&ownerOf(i.indicatorId)===id)chart.removeIndicator(i.id);
 }
 if(n){savePark(list);window.desktopUI?.save?.();}
}
function unpark(id){
 const tab=tabNow(),byPane=new Map(cells().map(c=>[c.id,c.widget])),keep=[];let n=0;
 for(const p of parked()){
  const widget=p.tab===tab&&ownerOf(p.entry.indicatorId)===id&&live.has(p.entry.indicatorId)?byPane.get(p.pane):null;
  if(!widget){keep.push(p);continue;}
  try{widget.chart.addIndicator(p.entry.indicatorId,p.entry.settings||{});n++;}catch(e){fault(id,e.message);}
 }
 if(n){savePark(keep);window.desktopUI?.save?.();}
}
/** A chart tab is about to be drawn: indicators of add-ons that are off are set aside, parked ones that are on again return. */
export function adoptWorkspace(workspace,tab){
 if(!Array.isArray(workspace?.panes))return workspace;
 const list=parked(),ws=structuredClone(workspace),keep=[];let touched=false;
 const paneOf=id=>ws.panes.find(p=>p.id===id);
 for(const p of list){
  const pane=p.tab===tab&&live.has(p.entry.indicatorId)?paneOf(p.pane):null;
  if(!pane?.chart){keep.push(p);continue;}
  (pane.chart.indicators||=[]).push(p.entry);touched=true;
 }
 for(const pane of ws.panes)if(Array.isArray(pane.chart?.indicators))pane.chart.indicators=pane.chart.indicators.filter(entry=>{
  if(usable(entry.indicatorId))return true;
  // of a deleted add-on nothing is kept
  if(items.some(i=>i.id===ownerOf(entry.indicatorId)))keep.push({tab,pane:pane.id,entry});
  touched=true;return false;
 });
 if(!touched)return workspace;
 savePark(keep);return ws;
}

async function tabs(change){
 const state=await call('presentationGet'),before=state.customTabs||[],next=change([...before]);
 const ids=new Set(next.map(t=>t.id)),gone=new Set(before.filter(t=>!ids.has(t.id)).map(t=>t.id)),fresh=next.filter(t=>!before.some(b=>b.id===t.id)).map(t=>t.id);
 if(next.length>12)throw Error(l10n('addons.err.tabs'));
 const list=key=>[...new Set([...(state[key]||[]).filter(id=>!gone.has(id)),...fresh])];
 await call('presentationSave',{customTabs:next,panels:list('panels'),panelOrder:list('panelOrder'),...(state.panelAddable?{panelAddable:list('panelAddable')}:{})});
 window.customPanels?.sync?.();
 return fresh;
}
const isTabOf=(tab,id)=>tab.id.startsWith(TAB+id+'--');
const showPanels=item=>tabs(list=>[...list.filter(t=>!isTabOf(t,item.id)||item.panels.some(p=>addonTabId(item.id,p.id)===t.id)).map(t=>{const p=isTabOf(t,item.id)&&item.panels.find(p=>addonTabId(item.id,p.id)===t.id);return p?{...t,title:p.title}:t;}),
 ...item.panels.filter(p=>!list.some(t=>t.id===addonTabId(item.id,p.id))).map(p=>({id:addonTabId(item.id,p.id),title:p.title,content:'',symbols:[],addon:item.id+'.'+p.id}))]);
const hidePanels=id=>tabs(list=>list.filter(t=>!isTabOf(t,id)));

async function load(){const r=await call('addonsList');items=r.items;app=r.app;window.pennyModules?.setAddons?.(items);return items;}
function drop(id){for(const [key,owner]of [...live])if(owner===id)live.delete(key);}
// another window of the app changed the list: take over what changed (that window already handled the sub tabs)
async function follow(){
 const before=new Map(items.map(i=>[i.id,on(i)?i.version+JSON.stringify(i.indicators):'']));await load();
 for(const id of new Set([...before.keys(),...items.map(i=>i.id)])){
  const item=items.find(i=>i.id===id),now=item&&on(item)?item.version+JSON.stringify(item.indicators):'';
  if(now===(before.get(id)||''))continue;
  park(id);drop(id);if(now){register(item);unpark(id);}
 }
 window.pennyModules?.reloadAddon?.(null);changed();
}
const tell=()=>{try{localStorage.setItem(REV,String(Date.now()));}catch{/* storage blocked */}};

/** Runs every indicator once on sample bars in the sandbox: what the app needs to know about its lines and settings. */
async function describe(indicators){
 const meta={};
 for(const i of indicators)try{meta[i.id]=(await describeSandboxed({name:i.name,code:i.code,lang:i.lang})).meta;}catch(e){throw Error(i.name+': '+e.message);}
 return meta;
}
async function turnOn(item){register(item);unpark(item.id);await showPanels(item);window.pennyModules?.reloadAddon?.(item.id);}
let queue=Promise.resolve();
const oneAtATime=fn=>(...args)=>{const p=queue.then(()=>fn(...args));queue=p.catch(()=>{});return p;};

const api={
 get app(){return app;},
 items:()=>structuredClone(items),
 failure:id=>failures.get(id)||'',
 fault,usable,adopt:adoptWorkspace,
 refresh:async()=>{await load();changed();return api.items();},
 inspect:text=>call('addonsInspect',{text}),
 install:oneAtATime(async text=>{
  const r=await call('addonsInspect',{text});if(!r.valid)throw Error(r.errors[0]?.message||l10n('addons.failed'));
  const meta=await describe(r.addon.indicators),id=r.addon.id;   // a broken indicator stops here: nothing is stored yet
  const slots=(await call('presentationGet')).customTabs.filter(t=>!isTabOf(t,id)).length+r.addon.panels.length;
  if(slots>12)throw Error(l10n('addons.err.tabs'));
  await call('addonsInstall',{text,meta});
  failures.delete(id);park(id);drop(id);await load();
  try{await turnOn(items.find(i=>i.id===id));}finally{tell();changed();}
  return id;
 }),
 enable:oneAtATime(async(id,want)=>{
  const item=items.find(i=>i.id===id);if(!item)throw Error(l10n('addons.failed'));
  if(want){
   const meta=await describe(item.indicators);await call('addonsEnable',{id,on:true,meta});failures.delete(id);await load();
   try{await turnOn(items.find(i=>i.id===id));}catch(e){await call('addonsEnable',{id,on:false});park(id);drop(id);await load();throw e;}finally{tell();changed();}
  }else{
   await call('addonsEnable',{id,on:false});park(id);drop(id);failures.delete(id);await load();
   try{await hidePanels(id);}finally{tell();changed();}
  }
 }),
 remove:oneAtATime(async id=>{
  await call('addonsRemove',{id});park(id);drop(id);savePark(parked().filter(p=>ownerOf(p.entry.indicatorId)!==id));failures.delete(id);await load();
  try{await hidePanels(id);}finally{tell();changed();}
 })
};

/** Before the first chart is drawn. Never throws and never holds the start up for more than 4 seconds. */
export async function initAddons(){
 window.pennyAddons=api;
 addEventListener('storage',e=>{if(e.key===REV)void queue.then(follow).catch(console.error);});
 try{
  await Promise.race([load(),new Promise((_r,no)=>setTimeout(()=>no(Error('add-on list timeout')),4000))]);
  for(const item of items)if(on(item))register(item);
 }catch(e){console.error('add-ons:',e);}
 changed();
}
