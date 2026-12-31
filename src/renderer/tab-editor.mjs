import {t as l10n} from "./i18n.mjs";
// Sub-tab manager inside the toolbar editor: switch tabs on/off and drag them into order (replaces the old options list).
import {PANEL_NAMES} from './presentation-ui.mjs';
import {iconHtml} from './icons.mjs';
import {beginDrag,isShelfDrag,showGhost,takeGhostBefore,clearGhost} from './shelf-drag.mjs';
const TAB_ICON={watch:'bookmark',order:'trade',macro:'globe',ai:'star',news:'news',account:'wallet',alerts:'bell',objects:'layers',data:'bars',screener:'filter'};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
export function initTabCard(host){
 let current,timer=0;
 const names=()=>({...PANEL_NAMES,...Object.fromEntries((current?.customTabs||[]).map(t=>[t.id,t.title]))});
 const order=()=>{const all=Object.keys(names());return [...current.panelOrder.filter(id=>all.includes(id)),...all.filter(id=>!current.panelOrder.includes(id))];};
 const save=()=>{clearTimeout(timer);timer=setTimeout(async()=>{timer=0;const r=await window.tossDesk.presentationSave({panels:current.panels,panelOrder:current.panelOrder});if(!r.ok)status.textContent=r.error.message;else status.textContent=l10n("ui.cdf1c4df72d7");},200);};
 const status=el('span','quick-result');
 function draw(){
  host.replaceChildren();
  const head=el('div','shelf-card-head'),title=el('strong',null,l10n("ui.7605d429f865"));head.append(title);// no memo-tab button: sub-tabs are the built-in ones, hidden or shown
  const list=el('div','shelf-editor-list tab-list');list.dataset.tabList='1';
  list.ondragover=e=>{if(isShelfDrag(e)){e.preventDefault();showGhost(list,e,'[data-tab-chip]');}};list.ondragleave=e=>{if(!list.contains(e.relatedTarget))clearGhost();};
  list.ondrop=e=>{if(!isShelfDrag(e))return;e.preventDefault();let p;try{p=JSON.parse(e.dataTransfer.getData('application/x-penny-shelf'));}catch{return;}const before=takeGhostBefore('[data-tab-chip]','data-tab-chip'),id=p?.tab;if(!id)return;const ids=order().filter(v=>v!==id),i=before?ids.indexOf(before):-1;ids.splice(i<0?ids.length:i,0,id);current.panelOrder=ids;draw();save();};
  for(const id of order()){
   const chip=el('div','tab-chip');chip.draggable=true;chip.dataset.tabChip=id;chip.title=l10n("ui.52df394c6c47");
   const input=document.createElement('input');input.type='checkbox';input.setAttribute('role','switch');input.checked=current.panels.includes(id);input.setAttribute('aria-label',names()[id]+l10n("ui.a9e33323b2f5"));
   input.onchange=()=>{current.panels=input.checked?[...new Set([...current.panels,id])]:current.panels.filter(v=>v!==id);chip.classList.toggle('off',!input.checked);save();};
   const icon=el('span','tab-icon');icon.innerHTML=iconHtml(TAB_ICON[id]||'panel');
   chip.classList.toggle('off',!input.checked);chip.append(input,icon,el('span',null,names()[id]));
   chip.ondragstart=e=>beginDrag(e,{tab:id,html:icon.innerHTML},chip);list.append(chip);
  }
  host.append(head,list,el('p','hint',l10n("ui.df513a07148d")),status);
 }
 async function load(){if(timer)return;const r=await window.tossDesk.presentationGet();if(!r.ok)return;current=r.data;draw();}
 window.tossDesk.onPresentation?.(()=>{if(host.isConnected&&host.offsetParent!==null)void load();});
 return {load};
}
