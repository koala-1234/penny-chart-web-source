import {t as l10n} from './i18n.mjs';
// Edit tools the AI may use (declared in mcp-server.cjs): the toolbars and the AI quick-request presets.
// Every call is checked here and applied all-or-nothing (one bad operation changes nothing), announced with a small notice that
// has a 되돌리기 button, and can be undone with undo_toolbar_edit / undo_ai_presets_edit. Toolbar changes are validated a second
// time by the main process (shelf-schema.cjs) when they are saved.
import {SHELF_ACTIONS} from './shelf-model.mjs';
import {defaultShelves} from './shelf-defaults.mjs';
import {defaultCell} from './text-cells.mjs';
import {radialSettings,saveRadialSettings,resetRadialSettings,validTrigger,triggerName,DIRS,DEFAULT_SLOTS,DEFAULT_TRIGGER,triggerConflict,conflictText} from './radial-menu.mjs';
import {readPresets,writePresets,BUILTIN,DEFAULTS,MAX_PRESETS,MAX_NAME,MAX_PROMPT} from './ai-presets.mjs';

const clone=v=>structuredClone(v);
const fail=m=>{throw Error(m);};
const text=(v,max)=>String(v??'').trim().slice(0,max);

// ---- small notice with an undo button
let toastEl=null;
function toast(message,undo){
 if(!toastEl){toastEl=document.createElement('div');toastEl.id='aiEditToast';toastEl.setAttribute('role','status');document.body.append(toastEl);}
 toastEl.replaceChildren();const span=document.createElement('span');span.textContent=message;toastEl.append(span);
 if(undo){const b=document.createElement('button');b.type='button';b.textContent=l10n("ui.8bd9b45e7ac9");b.onclick=async()=>{toastEl.classList.remove('on');try{await undo();}catch(e){toast(e.message);}};toastEl.append(b);}
 toastEl.classList.add('on');clearTimeout(toastEl._h);toastEl._h=setTimeout(()=>toastEl.classList.remove('on'),undo?10000:4500);
 const status=document.querySelector('#status');if(status)status.textContent=message;
}
const headline=(reason,log,what)=>text(reason,80)||(l10n("ui.1d91ecc9f543")+what+l10n("ui.e0faa356c2f9")+log.slice(0,3).join(' · ')+(log.length>3?l10n("ui.64d6995722b3")+(log.length-3)+l10n("menus.d202b4d78c60"):''));

// =============================================================================== toolbars
const SIDES=['top','left','right','head','bottom'];
const SIDE_NAME={top:l10n("ui.5f23f60a0d78"),left:l10n("ui.2df94c8444e2"),right:l10n("ui.16f66ac24b86"),head:l10n("ui.b0619c8ea360"),bottom:l10n("ui.9c8e9a69ea4a")};
const SIDE_HELP={top:l10n("ui.660b904dc8bd"),left:l10n("ui.bfd2d0ca67af"),right:l10n("ui.afdb444f3b4b"),head:l10n("ui.055d6a63f8fb"),bottom:l10n("ui.67708d5ca3c5")};
const ACTIONS=new Map(SHELF_ACTIONS.map(a=>[a.id,a]));
const REPEAT=new Set(['textCell','separator','folder']),CELL_SIDES=new Set(['head','bottom','top']);
const MAX_ENTRIES=64,MAX_BOTTOM_CELLS=3,PALETTE=['blue','red','green','yellow','orange','purple','cyan','pink','white'],WEIGHTS=['normal','bold'],SIZES=['s','m','l'];
const nameOf=id=>ACTIONS.get(id)?.label||id;
const sideOf=s=>SIDES.includes(s)?s:fail(l10n("ui.21e466571e0e")+SIDES.join(' · ')+l10n("ui.3673764d951f")+s);
const INTERVAL_ALIAS={D:'1d',d:'1d','1D':'1d','일봉':'1d',W:'1W',w:'1W','1w':'1W','1W':'1W','주봉':'1W',M:'1mo','1M':'1mo',mo:'1mo','1mo':'1mo','월봉':'1mo','1분':'1m','3분':'3m','5분':'5m','15분':'15m','30분':'30m','1시간':'1h','4시간':'4h'};
// accepts the exact id, or shorthand for the bar-interval buttons (1h, D, W, M, 월봉 ...)
function canon(action){
 const a=String(action??'').trim();
 if(ACTIONS.has(a))return a;
 const key=a.replace(/\s+/g,''),iv=INTERVAL_ALIAS[key]||key;
 if(ACTIONS.has('interval_'+iv))return 'interval_'+iv;
 const low=a.toLowerCase(),near=[...ACTIONS.values()].filter(x=>low&&(x.id.toLowerCase().includes(low)||String(x.label).toLowerCase().includes(low))).slice(0,6).map(x=>x.id);
 return fail(l10n("ui.130761005837")+a+'"'+(near.length?l10n("ui.e558afd4afa5")+near.join(', '):'')+l10n("ui.380b2d63b7e8"));
}
const keyOf=s=>JSON.stringify([s.shelves,s.visible]);
const describe=e=>({uid:e.uid,action:e.action,name:nameOf(e.action),...(e.label?{label:true}:{}),...(e.style?{style:e.style}:{}),...(e.cell?{cell:e.cell}:{}),...(e.folder?{folder:e.folder}:{})});
const describeAll=shelves=>Object.fromEntries(SIDES.map(s=>[s,(shelves[s]||[]).map(describe)]));

async function readToolbars(){
 if(window.shelfEditor?.isOpen)await window.shelfEditor.flush();
 const r=await window.tossDesk.presentationGet();
 if(!r?.ok)fail(r?.error?.message||l10n("ui.c23a59d6aeb6"));
 const c=r.data.chrome;
 return {shelves:clone(c.shelves),visible:{top:true,left:true,right:true,head:true,bottom:true,...c.shelfVisible}};
}
async function persist(shelves,visible){
 const latest=await window.tossDesk.presentationGet();
 if(!latest?.ok)fail(latest?.error?.message||l10n("ui.c23a59d6aeb6"));
 const w=await window.tossDesk.presentationSave({chrome:{...latest.data.chrome,shelves:clone(shelves),shelfVisible:{...visible}}});
 if(!w?.ok)fail(w?.error?.message||l10n("ui.bd6c201e851c"));
 if(window.shelfEditor?.isOpen)await window.shelfEditor.load();
 window.chromeUI?.apply?.();
}

function makeEntry(side,raw,cell){
 const id=canon(raw);let real=id,c=cell;
 if(id==='textCellNote'){real='textCell';c=c||defaultCell('text');}
 else if(id==='textCellNews'){real='textCell';c=c||defaultCell('news');}
 else if(id==='textCell')c=c||defaultCell(side==='bottom'?'news':'info');
 else if(c!==undefined)fail(l10n("ui.534daa960cdf"));
 if(real==='textCell'){if(!CELL_SIDES.has(side))fail(l10n("ui.ada213e2e19e"));if(!c||typeof c!=='object'||Array.isArray(c))fail(l10n("ui.1329f9bad529"));}
 const e={uid:crypto.randomUUID(),action:real,icon:'auto'};
 if(real==='textCell')e.cell=clone(c);
 if(real==='folder'){e.label=true;e.folder={name:'',items:[]};}
 return e;
}
function checkSide(side,list){
 if(list.length>MAX_ENTRIES)fail(SIDE_NAME[side]+l10n("ui.019a80df2b05")+MAX_ENTRIES+l10n("ui.1c770e69d68a"));
 const seen=new Set();
 for(const e of list){
  if(!REPEAT.has(e.action)){if(seen.has(e.action))fail(SIDE_NAME[side]+l10n("ui.01c88d1d7e24")+nameOf(e.action));seen.add(e.action);}
  if(e.action==='textCell'&&!CELL_SIDES.has(side))fail(l10n("ui.ada213e2e19e"));
 }
 if(side==='bottom'&&list.filter(e=>e.action==='textCell').length>MAX_BOTTOM_CELLS)fail(l10n("ui.19e4f5030030")+MAX_BOTTOM_CELLS+l10n("ui.1c770e69d68a"));
}
function insert(work,side,entry,at){
 const list=work.shelves[side];
 list.splice(Number.isInteger(at)?Math.max(0,Math.min(list.length,at)):list.length,0,entry);
 checkSide(side,list);
}
// find one entry: by uid, by (side + index), or by function id (optionally limited to a side)
function locate(work,{uid,side,index,action}){
 if(side!==undefined)sideOf(side);
 if(uid){for(const s of SIDES){const i=work.shelves[s].findIndex(e=>e.uid===uid);if(i>=0)return {side:s,i};}return null;}
 if(Number.isInteger(index)){if(!side)fail(l10n("ui.c4a82ca0418f"));const list=work.shelves[side];return index>=0&&index<list.length?{side,i:index}:null;}
 if(action===undefined)fail(l10n("ui.83aaf6b7623a"));
 const id=canon(action),real=['textCellNote','textCellNews'].includes(id)?'textCell':id,hits=[];
 for(const s of side?[side]:SIDES)work.shelves[s].forEach((e,i)=>{if(e.action===real)hits.push({side:s,i});});
 if(hits.length>1)fail(l10n("ui.085ec227c2ad")+hits.map(h=>SIDE_NAME[h.side]+' '+(h.i+1)+l10n("ui.038b2ca1c886")).join(', ')+l10n("ui.a3d3031db327"));
 return hits[0]||null;
}
const OPS={
 add(work,o,log){
  const side=sideOf(o.side),entry=makeEntry(side,o.action,o.cell),list=work.shelves[side],at=list.findIndex(e=>e.action===entry.action);
  if(!REPEAT.has(entry.action)&&at>=0){
   if(Number.isInteger(o.at)&&o.at!==at){const [e]=list.splice(at,1);list.splice(Math.max(0,Math.min(list.length,o.at)),0,e);log.push(SIDE_NAME[side]+': '+nameOf(entry.action)+l10n("ui.7214eaee9925"));}
   else log.push(SIDE_NAME[side]+': '+nameOf(entry.action)+l10n("ui.5b7cb3329962"));
   return;
  }
  insert(work,side,entry,o.at);log.push(SIDE_NAME[side]+': '+nameOf(entry.action)+l10n("ui.1c4a77417fe7"));
 },
 remove(work,o,log){
  const hit=locate(work,o);
  if(!hit){log.push(l10n("ui.d4560614b0c2")+(o.action||o.uid||'#'+o.index));return;}
  const [e]=work.shelves[hit.side].splice(hit.i,1);log.push(SIDE_NAME[hit.side]+': '+nameOf(e.action)+l10n("menus.221e6b710677"));
 },
 move(work,o,log){
  const to=sideOf(o.to),hit=locate(work,{uid:o.uid,action:o.action,side:o.from});
  if(!hit)fail(l10n("ui.34f8334efdb6")+(o.action||o.uid));
  const [e]=work.shelves[hit.side].splice(hit.i,1);
  if(hit.side!==to&&!REPEAT.has(e.action)&&work.shelves[to].some(x=>x.action===e.action))fail(SIDE_NAME[to]+l10n("ui.99155ca006fd")+nameOf(e.action));
  insert(work,to,e,o.at);log.push((hit.side===to?SIDE_NAME[to]+l10n("ui.e11b99a059d9"):SIDE_NAME[hit.side]+' → '+SIDE_NAME[to]+': ')+nameOf(e.action)+l10n("menus.50ada5132862"));
 },
 set(work,o,log){
  const side=sideOf(o.side);if(!Array.isArray(o.actions))fail(l10n("ui.72057f955734"));
  const old=work.shelves[side],used=new Set(),next=[];
  for(const item of o.actions){
   const spec=typeof item==='string'?{action:item}:(item&&typeof item==='object'?item:fail(l10n("ui.161717ab8f0b")));
   const entry=makeEntry(side,spec.action,spec.cell),hit=old.find(e=>!used.has(e.uid)&&e.action===entry.action&&!(entry.action==='textCell'&&spec.cell));
   if(hit){used.add(hit.uid);next.push(hit);}else next.push(entry);
  }
  checkSide(side,next);work.shelves[side]=next;log.push(SIDE_NAME[side]+l10n("ui.3f6a1d1c8506")+next.length+l10n("ui.d6add1504e94"));
 },
 clear(work,o,log){const side=sideOf(o.side);work.shelves[side]=[];log.push(SIDE_NAME[side]+l10n("ui.bf5a32f4d0a6"));},
 reset(work,o,log){
  const d=defaultShelves();
  for(const s of o.side?[sideOf(o.side)]:SIDES){work.shelves[s]=clone(d[s]);work.visible[s]=true;}
  log.push((o.side?SIDE_NAME[o.side]:l10n("ui.19c1b4336041"))+l10n("ui.fbedb5462ff9"));
 },
 show(work,o,log){const side=sideOf(o.side);work.visible[side]=o.on!==false;log.push(SIDE_NAME[side]+l10n("menus.d1dc34c330cc")+(work.visible[side]?l10n("menus.a57a2d9af9cc"):l10n("menus.991911ab6d7f")));},
 style(work,o,log){
  const hit=locate(work,o);if(!hit)fail(l10n("ui.f8fcda1d8e22"));
  const e=work.shelves[hit.side][hit.i];
  if(o.clear===true){delete e.style;log.push(SIDE_NAME[hit.side]+': '+nameOf(e.action)+l10n("ui.67713b8b38f8"));return;}
  const patch={};
  if(o.color!==undefined){if(!PALETTE.includes(o.color))fail(l10n("ui.5e6cabf833e8")+PALETTE.join(' · ')+l10n("ui.02ff0a3ffa99"));patch.color=o.color;}
  if(o.weight!==undefined){if(!WEIGHTS.includes(o.weight))fail(l10n("ui.7f8caebff281"));patch.weight=o.weight;}
  if(o.size!==undefined){if(!SIZES.includes(o.size))fail(l10n("ui.fc432216938a"));patch.size=o.size;}
  if(o.emph!==undefined){if(typeof o.emph!=='boolean')fail(l10n("ui.bacf849cfdf1"));patch.emph=o.emph;}
  if(!Object.keys(patch).length)fail(l10n("ui.1b7393c14752"));
  e.style={...(e.style||{}),...patch};log.push(SIDE_NAME[hit.side]+': '+nameOf(e.action)+l10n("ui.0ff9b1240d60"));
 },
 label(work,o,log){
  const hit=locate(work,o);if(!hit)fail(l10n("ui.d38e7ca2c499"));
  const e=work.shelves[hit.side][hit.i];if(REPEAT.has(e.action))fail(l10n("ui.d418dacbb005"));
  if(o.on===false)delete e.label;else e.label=true;log.push(SIDE_NAME[hit.side]+': '+nameOf(e.action)+(e.label?l10n("ui.cc97b10e2bdf"):l10n("ui.de3a359f1ada")));
 }
};
const toolbarHistory=[];
export async function getToolbars({query}={}){
 const cur=await readToolbars(),q=text(query,60).toLowerCase();
 const available=[...ACTIONS.values()].filter(a=>!q||(a.id+' '+a.label+' '+(a.group||'')).toLowerCase().includes(q)).map(a=>({id:a.id,name:a.label,group:a.group||''}));
 return {toolbars:describeAll(cur.shelves),visible:cur.visible,sides:SIDE_HELP,available:available.slice(0,300),availableCount:available.length,
  limits:{perToolbar:MAX_ENTRIES,sameFunctionOncePerToolbar:true,textCellsOn:[...CELL_SIDES],bottomTextCellsMax:MAX_BOTTOM_CELLS,colors:PALETTE},
  tips:[l10n("ui.32aa636cffbf"),l10n("ui.ea8588b380e4")]};
}
export async function editToolbar({operations,reason}={}){
 if(!Array.isArray(operations)||!operations.length)fail(l10n("ui.78991237cdba"));
 if(operations.length>60)fail(l10n("ui.c051b0f1a0e2"));
 const base=await readToolbars(),work={shelves:clone(base.shelves),visible:{...base.visible}},log=[];
 operations.forEach((o,i)=>{
  try{const fn=OPS[String(o?.op||'')];if(!fn)fail(l10n("ui.1338b9afa539")+(o?.op??l10n("ui.04917bcf89f4"))+' — '+Object.keys(OPS).join(' · '));fn(work,o,log);}
  catch(e){throw Error('operations['+i+'] '+(o?.op||'?')+': '+e.message+l10n("ui.3ac080951ea3"));}
 });
 for(const s of SIDES)checkSide(s,work.shelves[s]);
 if(keyOf(base)===keyOf(work))return {changed:false,log,toolbars:describeAll(work.shelves),visible:work.visible};
 await persist(work.shelves,work.visible);
 const saved=await readToolbars();
 toolbarHistory.push({before:base,afterKey:keyOf(saved)});if(toolbarHistory.length>10)toolbarHistory.shift();
 toast(headline(reason,log,l10n("ui.34c92e48db29")),undoToolbarEdit);
 return {changed:true,log,toolbars:describeAll(saved.shelves),visible:saved.visible};
}
export async function undoToolbarEdit(){
 const h=toolbarHistory.at(-1);if(!h)fail(l10n("ui.2612b024983c"));
 const now=await readToolbars();
 if(keyOf(now)!==h.afterKey)fail(l10n("ui.83041f70f185"));
 await persist(h.before.shelves,h.before.visible);toolbarHistory.pop();
 toast(l10n("ui.af9bcadc461c"));
 return {undone:true,toolbars:describeAll(h.before.shelves)};
}

// =============================================================================== AI quick-request presets
const view=list=>list.map(([name,prompt],i)=>({no:i+1,name,prompt}));
const presetKey=list=>JSON.stringify(list);
function checkPreset(name,prompt){
 const n=String(name??'').trim(),p=String(prompt??'').trim();
 if(!n||!p)fail(l10n("ui.3ea27fbdd1a0"));
 if([...n].length>MAX_NAME)fail(l10n("ui.956374c6c2bc")+MAX_NAME+l10n("ui.d5910821b478")+n);
 if(p.length>MAX_PROMPT)fail(l10n("ui.46e16e0f8418")+MAX_PROMPT+l10n("ui.2a3e271049ee"));
 return [n,p];
}
function findPreset(list,o,must=true){
 if(Number.isInteger(o.no)){if(o.no<1||o.no>list.length){if(must)fail(o.no+l10n("ui.7e57e6ce90c3")+list.length+').');return -1;}return o.no-1;}
 if(o.name!==undefined){const hits=list.map((p,i)=>p[0]===String(o.name).trim()?i:-1).filter(i=>i>=0);if(hits.length>1)fail(l10n("ui.5b1de76c8d4e")+o.name);if(!hits.length){if(must)fail(l10n("ui.9223848e6fd9")+o.name);return -1;}return hits[0];}
 return fail(l10n("ui.a90ae7777a89"));
}
const PRESET_OPS={
 add(list,o,log){
  if(list.length>=MAX_PRESETS)fail(l10n("menus.99a653db836e")+MAX_PRESETS+l10n("menus.802ed6718f0c"));
  const p=checkPreset(o.name,o.prompt),at=Number.isInteger(o.at)?Math.max(0,Math.min(list.length,o.at-1)):list.length;
  list.splice(at,0,p);log.push('「'+p[0]+l10n("ui.ae1051b0ad48"));
 },
 add_builtin(list,o,log){
  const names=Array.isArray(o.names)?o.names:[o.name];
  for(const n of names){
   const b=BUILTIN.find(x=>x[0]===String(n??'').trim())||fail(l10n("ui.f9d9a5f7879a")+n+l10n("ui.c490620d1506"));
   if(list.some(p=>p[0]===b[0])){log.push('「'+b[0]+l10n("ui.3eb6b3034d03"));continue;}
   if(list.length>=MAX_PRESETS)fail(l10n("menus.99a653db836e")+MAX_PRESETS+l10n("menus.802ed6718f0c"));
   list.push([...b]);log.push('「'+b[0]+l10n("ui.556e509b0beb"));
  }
 },
 update(list,o,log){
  const i=findPreset(list,o),cur=list[i],next=checkPreset(o.newName??cur[0],o.prompt??cur[1]);
  if(o.newName===undefined&&o.prompt===undefined)fail(l10n("ui.d8e6a1fcd50a"));
  list[i]=next;log.push((i+1)+l10n("ui.0d5860992af3")+cur[0]+l10n("ui.6e39f2199d26"));
 },
 remove(list,o,log){
  const targets=[];
  if(Array.isArray(o.nos))for(const n of o.nos)targets.push(findPreset(list,{no:n},false));
  else if(Array.isArray(o.names))for(const n of o.names)targets.push(findPreset(list,{name:n},false));
  else targets.push(findPreset(list,o,false));
  const idx=[...new Set(targets.filter(i=>i>=0))].sort((a,b)=>b-a);
  if(!idx.length){log.push(l10n("ui.a7819332930c"));return;}
  for(const i of idx){const [p]=list.splice(i,1);log.push('「'+p[0]+l10n("ui.9248490084e3"));}
 },
 move(list,o,log){
  const i=findPreset(list,o),to=o.to;
  if(!Number.isInteger(to)||to<1||to>list.length)fail(l10n("ui.06b965ce6863")+list.length+l10n("ui.0b2144e4ec43"));
  const [p]=list.splice(i,1);list.splice(to-1,0,p);log.push('「'+p[0]+'」 '+to+l10n("ui.9dec608429f5"));
 },
 set(list,o,log){
  if(!Array.isArray(o.presets))fail(l10n("ui.976f73e44ba5"));
  if(o.presets.length>MAX_PRESETS)fail(l10n("menus.99a653db836e")+MAX_PRESETS+l10n("menus.802ed6718f0c"));
  const next=o.presets.map(p=>checkPreset(p?.name,p?.prompt));
  list.splice(0,list.length,...next);log.push(l10n("ui.2dda441461ab")+next.length+l10n("ui.7aab3fc492d6"));
 },
 reset(list,o,log){list.splice(0,list.length,...DEFAULTS.map(x=>[...x]));log.push(l10n("ui.802e4dcdffb1")+DEFAULTS.length+l10n("ui.07bf8ef072e1"));}
};
const presetHistory=[];
export async function getAiPresets(){
 const list=readPresets();
 return {presets:view(list),count:list.length,builtin:BUILTIN.map(([name,prompt])=>({name,prompt,inUse:list.some(p=>p[0]===name)})),
  limits:{max:MAX_PRESETS,nameMaxChars:MAX_NAME,promptMaxChars:MAX_PROMPT},
  tips:[l10n("ui.51aef85d2ae2"),l10n("ui.4c2c47ea7664")]};
}
export async function editAiPresets({operations,reason}={}){
 if(!Array.isArray(operations)||!operations.length)fail(l10n("ui.39abf14cc205"));
 if(operations.length>60)fail(l10n("ui.c051b0f1a0e2"));
 const before=readPresets(),work=clone(before),log=[];
 operations.forEach((o,i)=>{
  try{const fn=PRESET_OPS[String(o?.op||'')];if(!fn)fail(l10n("ui.1338b9afa539")+(o?.op??l10n("ui.04917bcf89f4"))+' — '+Object.keys(PRESET_OPS).join(' · '));fn(work,o,log);}
  catch(e){throw Error('operations['+i+'] '+(o?.op||'?')+': '+e.message+l10n("ui.3ac080951ea3"));}
 });
 if(work.length>MAX_PRESETS)fail(l10n("menus.99a653db836e")+MAX_PRESETS+l10n("menus.802ed6718f0c"));
 if(presetKey(before)===presetKey(work))return {changed:false,log,presets:view(before)};
 const saved=writePresets(work);
 presetHistory.push({before,afterKey:presetKey(saved)});if(presetHistory.length>10)presetHistory.shift();
 toast(headline(reason,log,l10n("ui.e0efc14f0099")),undoAiPresetsEdit);
 return {changed:true,log,presets:view(saved)};
}
export async function undoAiPresetsEdit(){
 const h=presetHistory.at(-1);if(!h)fail(l10n("ui.3bb9738342b2"));
 if(presetKey(readPresets())!==h.afterKey)fail(l10n("ui.e2d8bd5d66ff"));
 writePresets(h.before);presetHistory.pop();
 toast(l10n("ui.50d303a62170"));
 return {undone:true,presets:view(readPresets())};
}

// Radial menu (hold a key, flick toward one of 8 circles): the AI may read and set the 8 slots, the key and on/off.
const radialHistory=[];const radialKey=s=>JSON.stringify(s);
const radialView=s=>({enabled:s.enabled,trigger:s.trigger,triggerName:triggerName(s.trigger),slots:s.slots.map((id,i)=>({no:i+1,direction:l10n(DIRS[i]),action:id,name:SHELF_ACTIONS.find(a=>a.id===id)?.label||''}))});
const TRIGGER_ALIAS={ctrl:'Control',control:'Control',alt:'Alt',shift:'Shift',middle:'Mouse1',wheel:'Mouse1',mouse1:'Mouse1',back:'Mouse3',mouse3:'Mouse3',forward:'Mouse4',mouse4:'Mouse4','\u0060':'Backquote',backquote:'Backquote'};
export async function getRadialMenu({query}={}){
 const q=text(query,60).toLowerCase();
 const available=SHELF_ACTIONS.filter(a=>!q||(a.id+' '+a.label+' '+(a.group||'')).toLowerCase().includes(q)).map(a=>({id:a.id,name:a.label,group:a.group||''}));
 return {...radialView(radialSettings()),defaultSlots:DEFAULT_SLOTS,available:q?available:available.slice(0,400),availableCount:available.length,
  tips:['slots: no 1 = 위(북), 시계 방향으로 2 = 오른쪽 위 … 8 = 왼쪽 위. action 은 available 의 id. 빈 칸은 action "".','trigger: Alt · Control · Shift · Mouse1(휠 버튼) · Mouse3(뒤로) · Mouse4(앞으로) · 키 코드(KeyQ, Backquote, F2 …)']};
}
export async function editRadialMenu({slots,enabled,trigger,reset,reason}={}){
 const before=radialSettings(),log=[];let next=reset?{enabled:true,trigger:DEFAULT_TRIGGER,slots:[...DEFAULT_SLOTS]}:structuredClone(before);
 if(reset)log.push(l10n('radial.reset'));
 if(slots!=null){if(!Array.isArray(slots)||!slots.length||slots.length>8)fail('slots: 1~8개의 {no,action} 목록');
  for(const [k,o] of slots.entries()){const no=Number(o?.no);if(!Number.isInteger(no)||no<1||no>8)fail('slots['+k+'].no: 1~8');const id=o?.action==null?'':String(o.action);
   if(id&&!SHELF_ACTIONS.some(a=>a.id===id))fail('slots['+k+'].action: 알 수 없는 기능 '+id+' (get_radial_menu 의 available id 를 쓰세요)');next.slots[no-1]=id;log.push(no+' '+(SHELF_ACTIONS.find(a=>a.id===id)?.label||'—'));}}
 if(enabled!=null){next.enabled=!!enabled;log.push(enabled?'on':'off');}
 if(trigger!=null){const t=TRIGGER_ALIAS[String(trigger).toLowerCase()]||String(trigger);if(!validTrigger(t)||t==='Meta')fail('trigger: '+trigger+' 은(는) 쓸 수 없습니다');next.trigger=t;log.push(triggerName(t));}
 if(!log.length)fail('slots · enabled · trigger · reset 중 하나는 있어야 합니다');
 if(radialKey(before)===radialKey(next))return {changed:false,log,...radialView(before)};
 const saved=saveRadialSettings(next);radialHistory.push({before,afterKey:radialKey(saved)});if(radialHistory.length>10)radialHistory.shift();
 toast(headline(reason,log,l10n('radial.title',{key:triggerName(saved.trigger)})),undoRadialMenuEdit);
 const shared=trigger!=null&&triggerConflict(saved.trigger);
 return {changed:true,log,...radialView(saved),...(shared?{warning:conflictText(saved.trigger,shared)}:{})};
}
export async function undoRadialMenuEdit(){
 const h=radialHistory.at(-1);if(!h)fail(l10n("ui.3bb9738342b2"));
 if(radialKey(radialSettings())!==h.afterKey)fail(l10n("ui.e2d8bd5d66ff"));
 saveRadialSettings(h.before);radialHistory.pop();toast(l10n("ui.50d303a62170"));
 return {undone:true,...radialView(radialSettings())};
}

export const aiEditTools={get_radial_menu:getRadialMenu,edit_radial_menu:editRadialMenu,undo_radial_menu_edit:undoRadialMenuEdit,get_toolbars:getToolbars,edit_toolbar:editToolbar,undo_toolbar_edit:undoToolbarEdit,get_ai_presets:getAiPresets,edit_ai_presets:editAiPresets,undo_ai_presets_edit:undoAiPresetsEdit};
