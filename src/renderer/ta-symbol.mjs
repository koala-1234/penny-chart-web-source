// TradingAgents symbol picker (user): typing in the symbol box lists matches from the app's symbol universe (the same list the
// main symbol search uses: ticker, Korean code, name, Korean aliases such as 엔비디아 -> NVDA), and the chosen symbol shows its
// name and exchange next to the box, so a typo (SATL -> SALT) is visible before a run. A code that is not in the list is flagged.
import {t} from './i18n.mjs';
let uni=null;const load=()=>uni||(uni=import('./universe.mjs').then(m=>m).catch(()=>null));
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const badge=e=>e.market==='CRYPTO'?'₿':e.market==='KR'?'KR':'US';
export function initSymbolPicker({input,info,onChange=()=>{}}){
 const field=input.closest('.ta-field')||input.parentElement;
 const list=el('div','ta-sym-list');list.id='taSymbolList';list.setAttribute('role','listbox');list.hidden=true;field.append(list);
 input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-controls',list.id);input.setAttribute('aria-expanded','false');
 let rows=[],cursor=0,seq=0,picked=null;
 const open=on=>{list.hidden=!on;input.setAttribute('aria-expanded',String(on));};
 function show(entry,code){
  picked=entry||null;info.classList.toggle('warn',!entry&&!!code);
  info.textContent=entry?[entry.name,entry.exchange&&entry.exchange!=='US'?entry.exchange:entry.market==='US'?'US':''].filter(Boolean).join(' · '):code?t('ta.symbolUnknown'):'';
  info.title=info.textContent;onChange(picked);}
 async function resolve(){const code=input.value.trim().toUpperCase(),m=await load();if(code!==input.value.trim().toUpperCase())return;
  const e=code&&m?m.SYMBOL_UNIVERSE.find(x=>x.symbol===code):null;show(e,m?code:'');}
 function paint(){list.replaceChildren();rows.forEach((e,i)=>{const r=el('div','ta-sym-row'+(i===cursor?' on':''));r.setAttribute('role','option');r.setAttribute('aria-selected',String(i===cursor));
  r.append(el('span','ta-sym-flag '+(e.market==='KR'?'kr':e.market==='CRYPTO'?'cr':'us'),badge(e)),el('b','',e.symbol),el('span','ta-sym-nm',e.name||''),el('small','',e.exchange||''));
  r.onpointerdown=ev=>ev.preventDefault();r.onclick=()=>choose(i);r.onmousemove=()=>{if(cursor!==i){cursor=i;paint();}};list.append(r);});
  open(rows.length>0&&document.activeElement===input);}
 async function search(){const q=input.value.trim(),my=++seq;if(!q){rows=[];paint();show(null,'');return;}const m=await load();if(my!==seq||!m)return;
  rows=m.searchUniverse(q,8).filter(e=>e&&e.market!=='MACRO');cursor=0;paint();resolve();}
 function choose(i){const e=rows[i];if(!e)return;input.value=e.symbol;rows=[];open(false);show(e,e.symbol);}
 let timer=0;input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(search,90);});
 input.addEventListener('focus',()=>{if(rows.length)open(true);});input.addEventListener('blur',()=>{open(false);void resolve();});
 input.addEventListener('keydown',e=>{if(list.hidden)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();cursor=(cursor+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length;paint();}
  else if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();choose(cursor);}
  else if(e.key==='Escape'){e.stopPropagation();open(false);}},true);
 return {resolve,get picked(){return picked;},get open(){return !list.hidden;}};
}
