import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
// "글씨" (text cell): market info (price feed), breaking news, or your own note. Only the head and bottom bars hold them.
import {TICKER_NAMES} from './presentation-ui.mjs';
export const MAX_TEXT=120,MAX_WIDTH=900,MIN_WIDTH=40;
export const CELL_ACTIONS=['textCell','textCellNote','textCellNews'];
export const cellSideOk=side=>side==='head'||side==='bottom'||side==='top';
export const defaultCell=kind=>kind==='text'?{kind:'text',text:l10n("ui.f3ce23c83069"),width:160}:kind==='news'?{kind:'news',scope:'mixed',width:0}:{kind:'info',items:[],width:0};
// Which price ids a cell needs from the feed (empty items = follow Options > 가격 표시).
export function cellIds(cell,state){return cell?.kind==='info'?(cell.items?.length?cell.items:(state?.tickers||[])):[];}
export function cellText(cell,quotes,state){
 if(!cell)return '';
 if(cell.kind==='text')return cell.text||'';
 if(cell.kind==='news')return '';
 const ids=cellIds(cell,state);
 return ids.map(id=>{const q=(quotes||[]).find(q=>q.id===id);return (TICKER_NAMES[id]||q?.name||id)+' '+(Number.isFinite(q?.price)?q.price.toLocaleString(uiLocale(),{maximumFractionDigits:q.unit==='%'?3:2})+(q.unit==='%'?'%':''):'—');}).join('  ·  ');
}
export function cellLabel(cell){
 if(cell?.kind==='news')return l10n('widgets.news');
 if(cell?.kind==='text')return l10n('widgets.text')+' · “'+(cell.text||'').slice(0,12)+'”';
 const n=cell?.items?.length;return l10n('widgets.indicators')+' · '+(n?cell.items.slice(0,3).map(id=>TICKER_NAMES[id]||id).join('·')+(n>3?'…':''):l10n("ui.b7666fbb6769"));
}
// Drag the right edge of a cell to set its width. width 0 = take the free space.
export function attachResize(el,onCommit){
 const handle=document.createElement('i');handle.className='cell-resize';handle.title=l10n("ui.fd0aa9b4cb90");handle.draggable=false;
 handle.onpointerdown=e=>{e.preventDefault();e.stopPropagation();try{handle.setPointerCapture(e.pointerId);}catch{}const startX=e.clientX,startW=el.getBoundingClientRect().width;el.classList.remove('flex');
  const move=ev=>{const w=Math.max(MIN_WIDTH,Math.min(MAX_WIDTH,Math.round(startW+ev.clientX-startX)));el.style.width=w+'px';el.dataset.size=w+'px';},up=()=>{handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',up);delete el.dataset.size;onCommit(parseInt(el.style.width,10)||0);};
  handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',up);};
 handle.ondblclick=e=>{e.stopPropagation();onCommit(0);};
 el.append(handle);return handle;
}
let panel;
export function closeCellEditor(){panel?.remove();panel=null;}
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const KINDS=[['text',l10n('widgets.text')],['info',l10n('widgets.indicators')],['news',l10n('widgets.news')]];
const SCOPES=[['mixed',l10n("ui.934dd25ec5f7")],['urgent',l10n("ui.989a63b48cb4")],['global',l10n("ui.98a07411ea35")],['korea',l10n("menus.900e95b6971a")]];
// Small window: pick what the cell shows and how wide it is. Every control is a button/segment; no stretched checkboxes.
export function openCellEditor({x,y,at},cell,change){
 closeCellEditor();
 panel=el('div','shelf-menu cell-editor');panel.setAttribute('role','dialog');panel.setAttribute('aria-label',l10n("ui.8bd5b0bccce4"));
 const head=()=>{const h=el('div','ce-head');h.append(el('strong',null,l10n("ui.8bd5b0bccce4")));const x=el('button','ce-x','×');x.type='button';x.setAttribute('aria-label',l10n("ui.94b7dba15907"));x.onclick=closeCellEditor;h.append(x);return h;};
 fillForm(panel,cell,change,{kinds:true,head});
 const doc=at?.ownerDocument||document;(at?.closest('dialog[open]')||doc.querySelector('dialog[open]')||doc.body).append(panel);const view=doc.defaultView||window;watch(doc);const m=panel.getBoundingClientRect();panel.style.left=Math.max(6,Math.min(view.innerWidth-m.width-6,x))+'px';panel.style.top=Math.max(6,Math.min(view.innerHeight-m.height-6,y))+'px';
 panel.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeCellEditor();}};
}
// The same settings laid out in place (options › 종합 패널 설정, right side, for the head / bottom bars). The kind is fixed there.
export function cellForm(cell,change,{items=true}={}){return fillForm(el('div','cell-editor cell-inline'),cell,change,{kinds:false,items});}
function fillForm(box,cell,change,{kinds,head,items=true}){
 let c={...defaultCell(cell?.kind||'info'),...cell,items:[...(cell?.items||[])]};
 const out=()=>{const o={kind:c.kind,width:c.width||0};if(c.kind==='info')o.items=c.items;else if(c.kind==='text')o.text=c.text||'';else if(c.kind==='news')o.scope=c.scope||'mixed';return o;};
 const push=()=>{change(out());paint();};
 const seg=(options,value,on)=>{const g=el('div','ce-seg');g.setAttribute('role','group');for(const [id,label]of options){const b=el('button','ce-seg-btn',label);b.type='button';b.setAttribute('aria-pressed',String(id===value));b.onclick=()=>on(id);g.append(b);}return g;};
 const row=(label,node)=>{const r=el('div','ce-row');r.append(el('span','ce-label',label),node);return r;};
 function paint(){
  box.replaceChildren();
  if(head)box.append(head());
  if(kinds)box.append(row(l10n("ui.8a0c65f9e179"),seg(KINDS,c.kind,k=>{c.kind=k;push();})));
  const body=el('div','ce-body');
  if(c.kind==='info'&&!items){/* the price list comes from the 주요지표모음 section shown above */}
  else if(c.kind==='info'){
   const follow=!c.items.length;
   body.append(row(l10n("ui.1e59196785cd"),seg([['follow',l10n("ui.487b91ed2780")],['pick',l10n("ui.39e025b0ea73")]],follow?'follow':'pick',v=>{c.items=v==='follow'?[]:(c.items.length?c.items:['VIX']);push();})));
   if(!follow){const grid=el('div','ce-chips');for(const [id,name]of Object.entries(TICKER_NAMES)){const b=el('button','ce-chip',name);b.type='button';b.setAttribute('aria-pressed',String(c.items.includes(id)));b.onclick=()=>{c.items=c.items.includes(id)?c.items.filter(v=>v!==id):[...c.items,id];if(!c.items.length)c.items=[id];push();};grid.append(b);}body.append(grid);}
   else body.append(el('p','ce-hint',l10n('widgets.follow')));
  }else if(c.kind==='news'){
   body.append(row(l10n("ui.f6b7b470d606"),seg(SCOPES,c.scope||'mixed',v=>{c.scope=v;push();})),el('p','ce-hint',l10n("ui.d2dbadb8867a")));
  }else{
   const t=document.createElement('input');t.type='text';t.maxLength=MAX_TEXT;t.value=c.text||'';t.placeholder=l10n("ui.e5d842721a0a");t.setAttribute('aria-label',l10n("ui.2b1c333ccd5c"));t.className='ce-text';t.oninput=()=>{c.text=t.value;change(out());};body.append(t);
  }
  box.append(body);
  const wrap=el('div','ce-width');const auto=!c.width,slider=document.createElement('input');slider.type='range';slider.min=MIN_WIDTH;slider.max=600;slider.step=10;slider.value=Math.min(600,c.width||200);slider.disabled=auto;slider.setAttribute('aria-label',l10n("ui.bba8505eb821"));
  const num=document.createElement('input');num.type='number';num.min=MIN_WIDTH;num.max=MAX_WIDTH;num.step=10;num.value=c.width||200;num.disabled=auto;num.setAttribute('aria-label',l10n("ui.5f18ec414b89"));
  slider.oninput=()=>{c.width=Number(slider.value);num.value=c.width;change(out());};
  num.onchange=()=>{c.width=Math.max(MIN_WIDTH,Math.min(MAX_WIDTH,Math.round(Number(num.value))||200));push();};
  wrap.append(seg([['auto',l10n("menus.b09fd898779e")],['fixed',l10n("ui.4f48c00403f8")]],auto?'auto':'fixed',v=>{c.width=v==='auto'?0:(c.width||200);push();}),slider,num,el('span','ce-unit','px'));
  box.append(row(l10n("ui.bba8505eb821"),wrap));if(kinds)box.append(el('p','ce-hint ce-foot',l10n("ui.67b663640df8")));
 }
 paint();return box;
}
const watched=new WeakSet();
function watch(doc){if(watched.has(doc))return;watched.add(doc);doc.addEventListener('pointerdown',e=>{if(panel&&!panel.contains(e.target))closeCellEditor();},true);}
watch(document);
