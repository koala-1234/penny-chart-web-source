import {t as l10n} from "./i18n.mjs";
// "차트 그리기 도구" sub tab = my drawing presets (top) + layers (below).
// "레이어" (Photoshop-like): every drawing group of the active chart is a layer. AI drawings arrive pre-bundled (one layer per request).
// The layers are managed in the sub tab "레이어" (right panel), not on the chart.
// Row: checkbox (pick for merging) · eye (show/hide) · name (click: select, double-click: rename) · count · 분리 (selected drawings -> new layer) · 해제 (ungroup) · × (delete)
// Footer: "선택한 그림 묶기", "낱개 그림 전부 묶기", "합치기" (>= 2 checked layers).
import {iconHtml} from './icons.mjs';
import {loadPresets,savePresets,sanitizePreset,TOOLS,LINE_STYLES,toolLabel,hasText,armPreset,disarm,armedId,presetDisplay,presetSvg} from './draw-presets.mjs';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const picked=new Set();let note='';
// One createGroup call does everything: the drawings leave their old layers, emptied layers disappear, and it is a single Ctrl+Z step.
// (A removeGroup per old layer plus a forced createGroup used to leave half-merged states in the undo history.)
// Drawings the app marks as not editable (policy.editable === false) are skipped by the engine unless the call is forced; a plain call would then
// move only the editable ones and leave a same-named half layer behind. So any layer operation that touches such a drawing is forced.
const locked=(w,ids)=>ids.some(id=>w.draw.get(id)?.policy?.editable===false);
export const lockedIn=locked;
const group=(w,name,ids)=>w.draw.createGroup(name,ids,{force:locked(w,ids)});
export function makeLayer(w,ids,name){const live=[...new Set(ids)].filter(id=>w.draw.get(id));if(!live.length)return null;return group(w,name,live);}
export function mergeLayers(w,groupIds){
 const gs=w.draw.groups().filter(g=>groupIds.includes(g.id));if(gs.length<2)return null;
 const name=gs.at(-1).name,members=gs.flatMap(g=>g.members.filter(m=>w.draw.get(m)));
 return members.length?group(w,name,members):null;
}
export function splitSelected(w,groupId){
 const g=w.draw.groups().find(x=>x.id===groupId);if(!g)return {ok:false,reason:l10n("menus.5f7fedb80054")};
 const sel=new Set(w.draw.selection()),part=g.members.filter(m=>sel.has(m));
 if(!part.length)return {ok:false,reason:l10n("menus.f41967ada8ea")};
 if(part.length===g.members.length)return {ok:false,reason:l10n("menus.0adb130b25d9")};
 group(w,g.name+l10n("menus.e506232be580"),part);return {ok:true};
}
export const nextLayerName=w=>{const n=w.draw.groups().filter(g=>/^(?:레이어|Layer) \d+$/.test(g.name)).map(g=>+g.name.replace(/\D+/g,''));return l10n("menus.59b48c796943")+((n.length?Math.max(...n):0)+1);};
export function initLayers(){
 if(window.drawLayers)return window.drawLayers;
 const section=el('section','custom-subpanel layers-panel');section.id='layersTab';section.hidden=true;
 const presetsBox=el('div','dp-box'),layersBox=el('div','layers-box');section.append(presetsBox,layersBox);
 let presets=loadPresets(),editing=null,message='',current=null;

 function renderPresets(){
  presetsBox.replaceChildren();
  presetsBox.append(el('h3','dp-title',l10n("menus.23206cd39238")));
  // 3.2.45: thumbnails like a photo grid. Pressing a picture picks its tool (pressing it again cancels); 편집 · 삭제 below act on the
  // last picture pressed. The on/off switch is gone: every preset can be used (old "off" presets show like the others).
  if(current&&!presets.some(p=>p.id===current))current=null;
  const list=el('div','dp-grid');
  for(const p of presets){
   const shown=presetDisplay(p),tile=el('button','dp-tile'+(armedId()===p.id?' armed':'')+(current===p.id?' current':''));tile.type='button';
   tile.title=shown.name+'\n'+toolLabel(p.tool)+' · '+p.lineWidth+'px · '+(LINE_STYLES.find(s=>s[0]===p.lineStyle)?.[1]||'')+(shown.text?' · “'+shown.text+'”':'')+'\n'+l10n("menus.e396d22b069c");
   tile.setAttribute('aria-pressed',String(armedId()===p.id));
   const pic=el('i','dp-pic');pic.innerHTML=presetSvg({...p,text:shown.text},96,54);tile.append(pic,el('span','dp-name',shown.name));
   tile.onclick=()=>{current=p.id;if(armedId()===p.id){disarm();try{const w=window.grid?.active?.()?.widget;if(w?.draw.activeTool()===p.tool)w.draw.setTool(null);}catch{}message='';renderPresets();return;}try{armPreset({...p,text:shown.text});message='“'+shown.name+l10n("menus.3cc88b8bf08f");}catch(e){message=e.message;}renderPresets();};
   list.append(tile);
  }
  if(!editing){const add=el('button','dp-tile dp-new');add.type='button';add.title=l10n("ui.206bc94aaa0c");add.setAttribute('aria-label',l10n("ui.206bc94aaa0c"));add.append(el('i','dp-plus','+'),el('span','dp-name',l10n("menus.e515972aa2ae")));add.onclick=()=>{editing={isNew:true,name:'',tool:'balloon',color:'#ffbe55',lineWidth:2,lineStyle:'solid',text:'',fontSize:13,on:true};renderPresets();};list.append(add);}
  presetsBox.append(list);
  if(!presets.length)presetsBox.append(el('p','layer-empty',l10n("dp.empty")));
  else if(!editing){
   const sel=presets.find(p=>p.id===current),bar=el('div','dp-bar');
   bar.append(el('span','dp-sel',sel?presetDisplay(sel).name:l10n("dp.pick")));
   const edit=el('button','dp-edit',l10n("ui.d482e14b4039"));edit.type='button';edit.disabled=!sel;edit.onclick=()=>{editing={...sel,...presetDisplay(sel)};renderPresets();};
   const del=el('button','dp-del',l10n("ui.fc81e222b97c"));del.type='button';del.disabled=!sel;del.title=l10n("ui.d473f57ac3ad");
   del.onclick=()=>{if(armedId()===sel.id)disarm();presets=savePresets(presets.filter(x=>x.id!==sel.id));message='“'+presetDisplay(sel).name+l10n("menus.1b4eeb734060");current=null;renderPresets();};
   bar.append(edit,del);presetsBox.append(bar);
  }
  if(editing){
   const f=el('form','dp-form');f.append(el('h4',null,editing.isNew?l10n("menus.e515972aa2ae"):l10n("menus.177d0173b180")));
   const field=(label,node)=>{const l=el('label','dp-field');l.append(el('span',null,label),node);f.append(l);return node;};
   const name=el('input');name.maxLength=16;name.value=editing.name||'';name.placeholder=l10n("ui.4eb771ccd85b");name.setAttribute('aria-label',l10n("ui.e013d4126ee6"));field(l10n("ui.9aa18e507125"),name);
   const tool=el('select');for(const [id,label] of TOOLS)tool.add(new Option(label,id));tool.value=editing.tool;tool.setAttribute('aria-label',l10n("ui.b80ec210bc0e"));field(l10n("ui.b80ec210bc0e"),tool);
   const color=el('input');color.type='color';color.value=editing.color;color.setAttribute('aria-label',l10n("ui.e3b541f97e68"));field(l10n("ui.e3b541f97e68"),color);
   const width=el('input');width.type='number';width.min=1;width.max=8;width.step=.5;width.value=editing.lineWidth;width.setAttribute('aria-label',l10n("ui.c63ce121560f"));field(l10n("menus.e3e60374e202"),width);
   const style=el('select');for(const [id,label] of LINE_STYLES)style.add(new Option(label,id));style.value=editing.lineStyle;style.setAttribute('aria-label',l10n("ui.5c4418823113"));field(l10n("ui.5c4418823113"),style);
   const textRow=el('div');const text=el('input');text.maxLength=60;text.value=editing.text||'';text.placeholder=l10n("ui.1cb7b56bb68b");text.setAttribute('aria-label',l10n("ui.f0e82b948c46"));
   const size=el('input');size.type='number';size.min=10;size.max=28;size.value=editing.fontSize;size.setAttribute('aria-label',l10n("ui.32b62470ce4f"));
   const tl=el('label','dp-field');tl.append(el('span',null,l10n("ui.f0e82b948c46")),text);const sl=el('label','dp-field');sl.append(el('span',null,l10n("ui.32b62470ce4f")),size);textRow.append(tl,sl);f.append(textRow);
   const sync=()=>{textRow.hidden=!hasText(tool.value);};tool.onchange=sync;sync();
   const prev=el('div','dp-preview dp-preview--pic');const upd=()=>{prev.innerHTML=presetSvg({tool:tool.value,color:color.value,lineWidth:+width.value,lineStyle:style.value,text:hasText(tool.value)?(text.value||l10n("menus.c11f7ca1a2b5")):''},150,52);};
   for(const n of [text,color,width,style,tool])n.addEventListener('input',upd);upd();f.append(prev);
   const bar=el('div','row'),save=el('button',null,l10n("ui.1f1712acff27")),cancel=el('button',null,l10n("ui.19b2d19bc141"));save.type='submit';cancel.type='button';cancel.onclick=()=>{editing=null;renderPresets();};bar.append(cancel,save);f.append(bar);
   f.onsubmit=e=>{e.preventDefault();const next=sanitizePreset({...editing,name:name.value,tool:tool.value,color:color.value,lineWidth:width.value,lineStyle:style.value,text:text.value,fontSize:size.value});
    if(!next){message=l10n("menus.43d8a84eec67");renderPresets();return;}
    if(editing.isNew){if(presets.length>=20){message=l10n("menus.9444c62444d5");renderPresets();return;}presets=savePresets([...presets,next]);}else presets=savePresets(presets.map(p=>p.id===editing.id?next:p));
    message='“'+next.name+l10n("menus.d96ce1bd1633");editing=null;renderPresets();};
   presetsBox.append(f);
  }
  if(message)presetsBox.append(el('p','dp-msg',message));
 }
 document.addEventListener('drawpresets:armed',e=>{if(e.detail==='done')message=l10n("menus.95d29ca435fe");else if(!e.detail&&message.includes(l10n("menus.c7cad5ad9b93")))message='';renderPresets();});
 renderPresets();

 let sig='';
 function paint(){
  const w=window.grid?.active?.()?.widget;
  if(!w||w.isDestroyed){layersBox.replaceChildren(el('p','hint',l10n("ui.1329df85c7a9")));sig='';return;}
  const groups=w.draw.groups(),all=new Map(w.draw.drawings().map(d=>[d.id,d])),sel=w.draw.selection?.()||[];
  const live=groups.map(g=>({...g,members:g.members.filter(id=>all.has(id))})).filter(g=>g.members.length);
  const loose=[...all.values()].filter(d=>!groups.some(g=>g.members.includes(d.id))).length;
  for(const id of [...picked])if(!live.some(g=>g.id===id))picked.delete(id);
  const backtestLayer=window.backtestUI?.layerState();
  const s=JSON.stringify([backtestLayer,w.symbol(),sel.length,loose,[...picked],note,live.map(g=>[g.id,g.name,g.members.length,g.members.every(id=>all.get(id).visible!==false),g.members.filter(id=>sel.includes(id)).length])]);
  if(s===sig)return;sig=s;
  const redo=()=>{sig='';paint();window.desktopUI?.save?.();};
  layersBox.replaceChildren();
  const head=el('div','layers-head');head.append(el('h3',null,l10n("menus.3e916a6146fa")),el('span','dim',w.symbol()+l10n("menus.983e5e310a3e")+all.size+l10n("menus.0281165240ff")+(live.length+(backtestLayer?1:0))+l10n("ui.11600c9ada77")));layersBox.append(head);
  layersBox.append(el('p','hint',l10n("menus.779f3fa2a4e4")));
  const list=el('div','layers-list');
  if(backtestLayer){const row=el('div','layer-row backtest-layer-row');row.dataset.layerType='backtest';const eye=el('button','layer-eye',backtestLayer.visible?'👁':'—');eye.type='button';eye.title=backtestLayer.visible?l10n("menus.623526cbf5d8"):l10n("menus.f7d25f4d7366");eye.setAttribute('aria-pressed',String(backtestLayer.visible));eye.onclick=()=>{window.backtestUI.layerAction({key:backtestLayer.key,action:'toggle'});redo();};const name=el('span','layer-name',backtestLayer.name),del=el('button','layer-del','×');del.type='button';del.title=l10n("ui.dcbc4c177196");del.onclick=()=>{window.backtestUI.layerAction({key:backtestLayer.key,action:'remove'});redo();};row.append(eye,name,el('span','layer-count',String(backtestLayer.count)),del);list.append(row);}
  for(const g of [...live].reverse()){ // top layer first, like an image editor
   const row=el('div','layer-row'),visible=g.members.every(id=>all.get(id).visible!==false);
   const cb=el('input','layer-pick');cb.type='checkbox';cb.checked=picked.has(g.id);cb.title=l10n("ui.2dbed9555d7d");cb.setAttribute('aria-label',g.name+l10n("menus.92959389fe64"));cb.onchange=()=>{cb.checked?picked.add(g.id):picked.delete(g.id);sig='';paint();};
   const eye=el('button','layer-eye',visible?'👁':'—');eye.type='button';eye.title=visible?l10n("ui.2b0a3a5c5987"):l10n("ui.ea986c94a354");eye.onclick=()=>{for(const id of g.members)w.draw.update(id,{visible:!visible});redo();};
   const name=el('button','layer-name',g.name);name.type='button';name.title=l10n("ui.5df232d38d7c");name.onclick=()=>{w.draw.select(g.members);};
   name.ondblclick=()=>{const input=el('input','layer-rename');input.value=g.name;input.maxLength=40;name.replaceWith(input);input.focus();input.select();let done=false;const fin=ok=>{if(done)return;done=true;if(ok&&input.value.trim())w.draw.renameGroup(g.id,input.value.trim(),{force:locked(w,g.members)});redo();};input.onkeydown=e=>{if(e.key==='Enter')fin(true);if(e.key==='Escape')fin(false);e.stopPropagation();};input.onblur=()=>fin(true);};
   const split=el('button','layer-act layer-ico');split.innerHTML=iconHtml('layer-split');split.type='button';split.title=l10n("ui.9dc4240e5c52");split.setAttribute('aria-label',l10n("menus.3ceb3a97e24e"));split.onclick=()=>{const r=splitSelected(w,g.id);note=r.ok?'':r.reason;redo();};
   const free=el('button','layer-act layer-ico');free.innerHTML=iconHtml('layer-ungroup');free.type='button';free.title=l10n("ui.94a248a1f2c7");free.setAttribute('aria-label',l10n("ui.a7abea5bbb50"));free.onclick=()=>{w.draw.removeGroup(g.id,false,{force:locked(w,g.members)});redo();};
   const del=el('button','layer-del','×');del.type='button';del.title=l10n("ui.03b19a6c2253");del.onclick=()=>{const keep=g.members.filter(id=>locked(w,[id]));w.draw.removeMany(g.members.filter(id=>!keep.includes(id)));if(keep.length)note=l10n("menus.e3f475feeab3")+keep.length+l10n("menus.d04502d35684");else try{w.draw.removeGroup(g.id,false);}catch{}redo();};
   row.append(cb,eye,name,el('span','layer-count',String(g.members.length)),split,free,del);list.append(row);
  }
  if(!live.length&&!backtestLayer)list.append(el('p','layer-empty',l10n("menus.c381fc3c854a")));
  layersBox.append(list);
  const foot=el('div','layer-foot');
  const mk=(icon,label,count,title,fn,disabled)=>{const b=el('button','layer-act wide layer-ico');b.type='button';b.innerHTML=iconHtml(icon)+(count?'<small>'+count+'</small>':'');b.title=label+': '+title;b.setAttribute('aria-label',label);b.disabled=!!disabled;b.onclick=fn;return b;};
  foot.append(
   mk('layer-group',l10n("menus.3c380261e022"),sel.length||'',l10n("menus.0bd326facade"),()=>{makeLayer(w,sel,nextLayerName(w));note='';redo();},!sel.length),
   mk('layers',l10n("menus.53ce542fc860"),loose||'',l10n("menus.435bb9cc81f3"),()=>{const ids=[...all.values()].filter(d=>!groups.some(g=>g.members.includes(d.id))).map(d=>d.id);makeLayer(w,ids,nextLayerName(w));note='';redo();},!loose),
   mk('layer-merge',l10n("menus.79b825dad8b0"),picked.size>1?picked.size:'',l10n("menus.8e171dab6770"),()=>{mergeLayers(w,[...picked]);picked.clear();note='';redo();},picked.size<2));
  layersBox.append(foot);
  if(note)layersBox.append(el('p','layer-note',note));
 }
 // the panel is registered with the sub-tab system once it exists; it redraws only while it is visible
 const attach=()=>{if(section.isConnected)return true;if(!window.customPanels?.registerSection)return false;window.customPanels.registerSection('layers',section);return true;};
 function tick(){if(window.backgroundRendering?.sleeping||document.hidden)return;if(!attach())return;if(section.hidden)return;try{paint();}catch{}}
 setInterval(tick,700);setTimeout(tick,800);
 window.drawLayers={refresh:()=>{sig='';tick();},list:()=>(window.grid?.active?.()?.widget?.draw.groups?.()||[]).map(g=>({id:g.id,name:g.name,members:g.members.length})),makeLayer,mergeLayers,splitSelected,section};
 return window.drawLayers;
}
