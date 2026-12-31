import {t as l10n} from "./i18n.mjs";
// Per-icon look (colour, weight, size, highlighted background). Stored as plain ids; colours are mapped here, never taken from saved data.
export const COLORS={blue:'#5aa2ff',red:'#ff6b6b',green:'#3ccf9a',yellow:'#f5c542',orange:'#ff9f43',purple:'#b48cff',cyan:'#43d0e8',pink:'#ff7ab8',white:'#ffffff'};
export const COLOR_NAMES={blue:l10n("ui.5ed07479ecc4"),red:l10n("ui.013ec9131436"),green:l10n("ui.0f4913ab685f"),yellow:l10n("ui.4e982834d5a3"),orange:l10n("ui.adde156cc30b"),purple:l10n("ui.47576cd9781e"),cyan:l10n("menus.c3d78839f92b"),pink:l10n("ui.b95dce44aeb0"),white:l10n("menus.1e91ca759f9f")};
export const SAMPLES=[
 {name:l10n("ui.7f1d8c413d3d"),style:null},
 {name:l10n("ui.c2b8ad9d140e"),style:{color:'blue',weight:'bold'}},
 {name:l10n("ui.b8e6c5d5ad18"),style:{color:'yellow',weight:'bold'}},
 {name:l10n("ui.b9be19c466d2"),style:{color:'green',weight:'bold',emph:true}},
 {name:l10n("ui.9afa566c635a"),style:{color:'red',weight:'bold',emph:true}},
 {name:l10n("ui.aed3a0efcd5b"),style:{color:'purple',weight:'bold',size:'l',emph:true}},
 {name:l10n("ui.69d7538d5891"),style:{size:'l'}},
 {name:l10n("ui.2247a8325009"),style:{size:'s'}}
];
export function applyStyle(el,style){
 for(const k of ['color','weight','size','emph'])delete el.dataset[k];el.style.removeProperty('--ic');
 if(!style)return;
 if(COLORS[style.color]){el.dataset.color=style.color;el.style.setProperty('--ic',COLORS[style.color]);}
 if(style.weight==='bold')el.dataset.weight='bold';
 if(style.size==='s'||style.size==='l')el.dataset.size=style.size;
 if(style.emph){el.dataset.emph='1';if(!style.color)el.style.setProperty('--ic','#adadad');}
}
export const clean=style=>{if(!style)return undefined;const out={};if(COLORS[style.color])out.color=style.color;if(style.weight==='bold')out.weight='bold';if(['s','l'].includes(style.size))out.size=style.size;if(style.emph)out.emph=true;return Object.keys(out).length?out:undefined;};
// 4.0.0: "모양" flyout for a right-panel tab: the same samples, tiles and check as a toolbar icon. Looks are kept in
// presentation tabStyles {<panel id>: style}; the sample without a style (기본) takes the tab back to its default look.
export function tabLookItem(key,icon,current){return {label:l10n("ui.1875145848a1"),grid:true,sub:SAMPLES.map(sm=>({label:sm.name,icon,style:sm.style,on:JSON.stringify(sm.style||null)===JSON.stringify(current||null),run:()=>void saveTabLook(key,sm.style)}))};}
async function saveTabLook(key,style){const r=await window.tossDesk.presentationGet();if(!r.ok)return;const next={...(r.data.tabStyles||{})};if(style)next[key]={...style};else delete next[key];const w=await window.tossDesk.presentationSave({tabStyles:next});if(!w.ok){const st=document.querySelector('#status');if(st)st.textContent=w.error.message;}}
let panel;
export function closeStyleEditor(){panel?.remove();panel=null;}
// Floating editor: swatches, weight, size, highlight and ready-made samples. change(style|undefined) is called on every click.
// at: the chip; the editor opens inside its window and dialog (the options page may be popped out into its own window).
export function openStyleEditor({x,y,at},title,current,change,onDelete){
 closeStyleEditor();let style={...(clean(current)||{})};
 panel=document.createElement('div');panel.className='shelf-menu style-editor';panel.setAttribute('role','dialog');panel.setAttribute('aria-label',title+l10n("menus.2ae985ff96bb"));
 const row=(label,...nodes)=>{const r=document.createElement('div');r.className='style-row';const l=document.createElement('span');l.textContent=label;r.append(l,...nodes);return r;};
 const push=patch=>{style=clean({...style,...patch})||{};change(clean(style));paint();};
 const btn=(text,on,fn,extra)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-pressed',String(!!on));b.onclick=fn;if(extra)extra(b);return b;};
 function paint(){
  panel.replaceChildren();const h=document.createElement('strong');h.textContent=title;panel.append(h);
  const sw=document.createElement('div');sw.className='style-swatches';
  sw.append(btn(l10n("menus.8c69f79d4351"),!style.color,()=>push({color:undefined})));
  for(const id of Object.keys(COLORS))sw.append(btn('',style.color===id,()=>push({color:id}),b=>{b.style.background=COLORS[id];b.title=COLOR_NAMES[id];b.setAttribute('aria-label',COLOR_NAMES[id]);b.className='swatch';}));
  panel.append(row(l10n("ui.9f8b556bc855")),sw,
   row(l10n("ui.c63ce121560f"),btn(l10n("ui.2179da2cffa2"),style.weight!=='bold',()=>push({weight:'normal'})),btn(l10n("ui.27b443a1ccd0"),style.weight==='bold',()=>push({weight:'bold'}))),
   row(l10n("ui.8451e9aa3107"),btn(l10n("ui.2247a8325009"),style.size==='s',()=>push({size:'s'})),btn(l10n("ui.2179da2cffa2"),!style.size,()=>push({size:'m'})),btn(l10n("ui.69d7538d5891"),style.size==='l',()=>push({size:'l'}))),
   row(l10n("menus.ded22de77122"),btn(l10n("ui.66770937be75"),!style.emph,()=>push({emph:false})),btn(l10n("menus.8f13d8393ca3"),!!style.emph,()=>push({emph:true}))));
  const samples=document.createElement('div');samples.className='style-samples';
  for(const s of SAMPLES){const b=btn(s.name,false,()=>{style=clean(s.style)||{};change(clean(style));paint();});b.removeAttribute('aria-pressed');const c=document.createElement('i');c.className='quick-interval';c.textContent='Aa';applyStyle(c,s.style);b.prepend(c);samples.append(b);}
  panel.append(row(l10n("ui.baedc1ea429e")),samples);
  if(onDelete){const del=btn(l10n('widgets.remove'),false,()=>{closeStyleEditor();onDelete();});del.removeAttribute('aria-pressed');del.className='style-delete';panel.append(del);}
 }
 const doc=at?.ownerDocument||document;paint();(at?.closest('dialog[open]')||doc.querySelector('dialog[open]')||doc.body).append(panel);const view=doc.defaultView||window;watch(doc);
 const m=panel.getBoundingClientRect();panel.style.left=Math.max(5,Math.min(view.innerWidth-m.width-5,x))+'px';panel.style.top=Math.max(5,Math.min(view.innerHeight-m.height-5,y))+'px';
 panel.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeStyleEditor();}};panel.querySelector('button')?.focus();
}
const watched=new WeakSet();
function watch(doc){if(watched.has(doc))return;watched.add(doc);doc.addEventListener('pointerdown',e=>{if(panel&&!panel.contains(e.target))closeStyleEditor();},true);doc.defaultView?.addEventListener('blur',()=>{if(panel?.ownerDocument===doc)closeStyleEditor();});}
watch(document);
