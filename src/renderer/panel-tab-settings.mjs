import {t} from './i18n.mjs';
import {PANEL_NAMES} from './presentation-ui.mjs';
import {panelCatalog,panelVisibility,setPanelVisibility} from './panel-settings-model.mjs';
import {iconHtml} from './icons.mjs';
import {beginDrag,isShelfDrag,showGhost,takeGhostBefore,clearGhost} from './shelf-drag.mjs';
export const TAB_ICON={watch:'bookmark',order:'trade',macro:'globe',ai:'star',news:'news',account:'wallet',alerts:'bell',objects:'layers',data:'bars',layers:'layers',backtest:'calculator',script:'code'};
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
export function initTabCard(host){
 let current,saving=Promise.resolve();const status=el('span','quick-result');status.setAttribute('role','status');
 const names=()=>panelCatalog(current,PANEL_NAMES);
 const order=()=>{const ids=Object.keys(names());return [...new Set([...(current.panelOrder||[]).filter(id=>ids.includes(id)),...ids])];};
 function save(patch){current={...current,...patch};draw();saving=saving.then(async()=>{const result=await window.tossDesk.presentationSave(patch);status.textContent=result.ok?t('panels.saved'):result.error.message;});return saving;}
 function draw(){
  if(!current)return;list.replaceChildren();
  for(const id of order()){
   const row=el('div','tab-chip');row.draggable=true;row.dataset.tabChip=id;row.title=t('panels.reorder');const icon=el('span','tab-icon');icon.innerHTML=iconHtml(TAB_ICON[id]||'panel');
   const choice=document.createElement('select');choice.dataset.panelVisibility=id;choice.setAttribute('aria-label',names()[id]+' · '+t('panels.visibility'));
   for(const [value,label] of [['visible','visible'],['available','availableShort'],['hidden','hiddenShort']])choice.add(new Option(t('panels.'+label),value));
   choice.value=panelVisibility(current,id);row.dataset.panelState=choice.value;
   choice.onchange=()=>{void save(setPanelVisibility(current,id,choice.value,Object.keys(names())));host.querySelector('[data-panel-visibility="'+id+'"]')?.focus({preventScroll:true});};
   const description=el('small','tab-description',t('panels.description.'+(Object.hasOwn(PANEL_NAMES,id)?id:'custom')));description.id='subtab-description-'+id;description.title=description.textContent;choice.setAttribute('aria-describedby',description.id);
   row.append(icon,el('span','tab-name',names()[id]),description,choice);row.ondragstart=e=>{if(e.target.closest('select')){e.preventDefault();return;}beginDrag(e,{tab:id,html:icon.innerHTML},row);};list.append(row);
  }
 }
  const head=el('header','subtab-manager-head'),title=el('div','subtab-manager-title');
  title.append(el('h3',null,t('panels.title')),el('p',null,t('panels.compactHelp')));
  const create=el('button','subtab-create',t('panels.create'));create.type='button';create.onclick=()=>window.customPanels?.open();
  head.append(title,create);
  const list=el('div','shelf-editor-list tab-list');list.dataset.tabList='1';
  list.ondragover=e=>{if(isShelfDrag(e)){e.preventDefault();showGhost(list,e,'[data-tab-chip]');}};list.ondragleave=e=>{if(!list.contains(e.relatedTarget))clearGhost();};
  list.ondrop=e=>{if(!isShelfDrag(e))return;e.preventDefault();let data;try{data=JSON.parse(e.dataTransfer.getData('application/x-penny-shelf'));}catch{return;}if(!order().includes(data?.tab))return;const before=takeGhostBefore('[data-tab-chip]','data-tab-chip'),ids=order().filter(id=>id!==data.tab),index=ids.indexOf(before);ids.splice(index<0?ids.length:index,0,data.tab);void save({panelOrder:ids});};
  host.prepend(head);host.append(list,status);
 async function load(){await saving;const result=await window.tossDesk.presentationGet();if(result.ok){current=result.data;draw();}}
 window.tossDesk.onPresentation?.(next=>{if(host.isConnected&&host.offsetParent!==null){current=next;draw();}});
 return {load,flush:()=>saving};
}
