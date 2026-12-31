// 3.3.7 (user): Market Compass filter panel. Sector switches, and inside each sector a switch per stock; extra stocks.
// The same panel is mounted in the compass window (거르기 dialog) and in the main options (나침반 tab).
// Changes apply when saved: saved verdicts are dropped and the compass computes again (when it opens, or now if open).
import {t as l10n,language} from './i18n.mjs';
import {readCompassFilter,saveCompassFilter,normalizeFilter,filterKeyOf,filterStateOf,MAX_ROTATION,sectorOf,sectorName,filterSummary,onCompassFilterChange,SECTOR_CODES,FILTER_PACKS,MAX_ADDED} from './compass-filter.mjs';
import {sp500Info} from './sp500-sectors.mjs';
import {lookupSymbol} from './universe.mjs';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
// Raw (unfiltered) packs: straight from the bridge, not through toss-feed call (which applies the filter).
async function rawStocks(){try{const r=await window.tossDesk.compassContext();const packs=(r?.ok?r.data:r)?.packs||[];const all=new Set();for(const p of packs)if(FILTER_PACKS.includes(p.id))for(const s of p.symbols||[])all.add(s);return [...all];}catch{return [];}}
const weight=s=>sp500Info(s)?.weight||0;
export function mountCompassFilter(host,{onSaved,onOpenOptions}={}){
 const root=el('div','cfilter');host.append(root);
 let stocks=[],draft=normalizeFilter(readCompassFilter()),saved=filterStateOf(draft),query='';const openSectors=new Set();
 root.append(el('p','cfilter-hint',l10n('compass.filter.hint')));
 const bar=el('div','cfilter-bar'),search=el('input','cfilter-search');search.type='search';search.placeholder=l10n('compass.filter.search');
 const allOn=el('button','cfilter-allon',l10n('compass.filter.allOn'));allOn.type='button';bar.append(search,allOn);root.append(bar);
 const list=el('div','cfilter-list');root.append(list);
 const addRow=el('label','cfilter-add');addRow.append(el('span','',l10n('compass.filter.add',{n:MAX_ADDED})));const addInput=el('input');addInput.type='text';addInput.placeholder='ARM, SMCI';addInput.spellcheck=false;addRow.append(addInput);root.append(addRow);
 const rotRow=el('label','cfilter-add');rotRow.append(el('span','',l10n('compass.filter.rotation',{n:MAX_ROTATION})));const rotInput=el('input');rotInput.type='text';rotInput.placeholder='SMH, XBI, NVDA';rotInput.spellcheck=false;rotRow.append(rotInput);root.append(rotRow);
 const foot=el('div','cfilter-foot'),status=el('span','cfilter-status'),save=el('button','cfilter-save',l10n('compass.filter.save'));save.type='button';
 if(onOpenOptions){const link=el('button','cfilter-link',l10n('compass.filter.inOptions'));link.type='button';link.onclick=()=>onOpenOptions();foot.append(link);}
 foot.append(status,save);root.append(foot);
 const parseAdd=()=>addInput.value.split(/[\s,]+/).filter(Boolean),parseRot=()=>rotInput.value.split(/[\s,]+/).filter(Boolean);
 const dirty=()=>filterStateOf({...draft,add:parseAdd(),rotation:parseRot()})!==saved;
 const paintStatus=()=>{const d=dirty(),sum=filterSummary(readCompassFilter(),language);save.disabled=!d;status.textContent=d?l10n('compass.filter.unsaved'):sum?l10n('compass.filter.applied',{s:sum}):l10n('compass.filter.none');status.dataset.tone=d?'warn':sum?'on':'';};
 function render(){
  const offS=new Set(draft.sectorsOff),off=new Set(draft.off),q=query.trim().toUpperCase(),groups=new Map(SECTOR_CODES.map(c=>[c,[]]));
  for(const s of stocks)groups.get(sectorOf(s))?.push(s);
  list.replaceChildren();
  for(const code of SECTOR_CODES){const rows=groups.get(code).sort((a,b)=>weight(b)-weight(a)||a.localeCompare(b));if(!rows.length)continue;
   const name=sectorName(code,language),match=q?rows.filter(s=>s.includes(q)||(lookupSymbol(s)?.name||'').toUpperCase().includes(q)):rows;if(q&&!match.length&&!name.toUpperCase().includes(q))continue;
   const sec=el('details','cfilter-sector');sec.open=!!q||openSectors.has(code);sec.ontoggle=()=>{if(sec.open)openSectors.add(code);else openSectors.delete(code);};
   const head=el('summary'),box=el('input');box.type='checkbox';box.checked=!offS.has(code);box.onclick=e=>e.stopPropagation();
   box.onchange=()=>{draft={...draft,sectorsOff:box.checked?draft.sectorsOff.filter(x=>x!==code):[...draft.sectorsOff,code]};render();};
   const onCount=offS.has(code)?0:rows.filter(s=>!off.has(s)).length;
   head.append(box,el('b','',name),el('span','cfilter-count',l10n('compass.filter.count',{on:onCount,all:rows.length})));sec.append(head);
   const grid=el('div','cfilter-stocks');grid.classList.toggle('is-off',offS.has(code));
   for(const s of match){const l=el('label','cfilter-stock'),c=el('input');c.type='checkbox';c.checked=!off.has(s);c.disabled=offS.has(code);
    c.onchange=()=>{draft={...draft,off:c.checked?draft.off.filter(x=>x!==s):[...draft.off,s]};render();};
    l.title=lookupSymbol(s)?.name||s;l.append(c,el('b','',s),el('small','',lookupSymbol(s)?.name||''));grid.append(l);}
   sec.append(grid);list.append(sec);}
  paintStatus();}
 search.oninput=()=>{query=search.value;render();};
 allOn.onclick=()=>{draft={...draft,sectorsOff:[],off:[]};render();};
 addInput.oninput=paintStatus;rotInput.oninput=paintStatus;
 save.onclick=()=>{const r=saveCompassFilter({...draft,add:parseAdd(),rotation:parseRot()});draft=r.filter;saved=filterStateOf(draft);addInput.value=draft.add.join(', ');rotInput.value=draft.rotation.join(', ');render();onSaved?.(r);};
 const load=async()=>{if(!stocks.length)stocks=await rawStocks();draft=normalizeFilter(readCompassFilter());saved=filterStateOf(draft);addInput.value=draft.add.join(', ');rotInput.value=draft.rotation.join(', ');render();};
 onCompassFilterChange(()=>{if(!dirty())void load();});
 void load();return {reload:load,get dirty(){return dirty();}};
}
// Compass window: 거르기 button + dialog. Saving reloads the window so every card is computed from the new stock list.
export function compassFilterButton(){
 const b=el('button','market-filter');b.type='button';
 const paint=()=>{const sum=filterSummary(readCompassFilter(),language);b.textContent=sum?l10n('compass.filter.buttonOn'):l10n('compass.filter.button');b.title=sum?l10n('compass.filter.applied',{s:sum}):l10n('compass.filter.title');b.classList.toggle('is-on',!!sum);};
 let dialog=null;
 b.onclick=()=>{if(!dialog){dialog=el('dialog','cfilter-dialog');const head=el('div','cfilter-head');head.append(el('h3','',l10n('compass.filter.title')));const close=el('button','cfilter-close','×');close.type='button';close.setAttribute('aria-label',l10n('compass.filter.close'));close.onclick=()=>dialog.close();head.append(close);dialog.append(head);
  const open=window.tossDesk?.compassOpenOptions?()=>{void window.tossDesk.compassOpenOptions().catch(()=>{});dialog.close();}:null;
  mountCompassFilter(dialog,{onSaved:r=>{paint();if(r.changed){dialog.close();location.reload();}},onOpenOptions:open});document.body.append(dialog);}
  dialog.showModal();};
 // saved from the options tab of the main window: compute again here too
 onCompassFilterChange(()=>{paint();if(!dialog?.open)location.reload();});
 paint();return b;
}
