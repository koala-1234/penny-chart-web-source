import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
import {bindReorderPreview,reorderKeys} from './reorder-preview.mjs';
import {popupMenu} from './popup-menu.mjs';
import {moveBookmark,reorderBookmarks} from './watch-drag.mjs';
import {call,bridge} from './toss-feed.mjs';

import {marketClock,regularSession} from './market-session.mjs';
import {setBookmarkTags,matchTags,tagsOf,tagSortKey,openTagDialog,taggedSymbols,allTags,deleteTag} from './symbol-tags.mjs';

import {lookupSymbol} from './universe.mjs';
import {symbolIcon,sparkFor,sparkSvg} from './symbol-visual.mjs';   // 3.2.92: round logo + small chart per row
import {initTagMenu} from './tag-menu.mjs';
const tagFilter={chosen:new Set(),mode:'and',hideWhenEmpty:true,hideSearch:true};
// tags ticked in the 태그 menu: list every tagged symbol, bookmarked or not, narrowed by the chosen tags (several at once)
let tagView=false;
const setTagView=on=>{if(!on)tagFilter.chosen.clear();tagView=on;};// tags chosen in the bookmark list (shared with nothing else)

const $=s=>document.querySelector(s),quoteCache=new Map(),baselineJobs=new Map();

export const WATCH_COLORS={red:'#f36773',orange:'#eea35d',green:'#35c5a2',blue:'#629dff',purple:'#b888eb',yellow:'#eac14d',teal:'#41c6d4',pink:'#ef98c0',none:'#646464',crypto:'#f2ad46',macro:'#80c9db'};

// Groups shown in the bookmark list: the saved order minus removed groups; a removed group that still holds bookmarks stays.

export const activeGroups=w=>{const removed=new Set(w.removedGroups||[]),used=new Set((w.items||[]).map(i=>i.color));return (w.groupOrder||Object.keys(WATCH_COLORS)).filter(c=>WATCH_COLORS[c]&&(!removed.has(c)||used.has(c)));};

export const WATCH_NAMES={red:l10n("ui.013ec9131436"),orange:l10n("ui.adde156cc30b"),green:l10n("ui.0f4913ab685f"),blue:l10n("ui.5ed07479ecc4"),purple:l10n("ui.47576cd9781e"),yellow:l10n("ui.4e982834d5a3"),teal:l10n("menus.78a94f56e31d"),pink:l10n("ui.b95dce44aeb0"),none:l10n("ui.3c1db0337a4f"),crypto:l10n("ui.13468aa80bcb"),macro:l10n("ui.e6ebeebe7d67")};

// the close of the latest candle before the quote's day; when that candle has no close there is no answer (never an older day's close)
export function previousClose(candles,quoteDate){const last=[...candles].filter(c=>String(c.timestamp).slice(0,10)<quoteDate).sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp))[0],p=Number(last?.closePrice);return Number.isFinite(p)&&p>0?p:undefined;}

// The saved daily history can stop days before today (a symbol not opened for a while). Its last close is then not the previous
// session's close, and the change would include the days in between: use it only when it reaches the previous weekday.
export function freshBefore(candles,quoteDate){const days=candles.map(c=>String(c.timestamp).slice(0,10)).filter(d=>d<quoteDate).sort();if(!days.length)return false;
 const t=new Date(quoteDate+'T00:00:00Z');do t.setUTCDate(t.getUTCDate()-1);while([0,6].includes(t.getUTCDay()));return days.at(-1)>=t.toISOString().slice(0,10);}
export function quoteChange(q){if(!(Number.isFinite(q?.price)&&Number.isFinite(q?.previousClose)&&q.previousClose>0))return null;const change=q.price-q.previousClose;return {change,percent:change/q.previousClose*100};}

// A stock row is priced by the stock source even while the chart mode is a coin exchange: the mode only decides where COIN rows come from.

export const stockProvider=p=>p.startsWith('crypto_')?'toss':p;

export function createWatchTable({getWatch,saveWatch,openSymbol,editItem}){

 let manager,sort={key:'list',direction:1},refreshBusy=false,refreshAgain=false,dragSymbol,dragItem=null,refreshTimer,currentSymbol,selectedSymbol,anchorSymbol,selectedSymbols=new Set();

 const dragType='application/x-penny-watch-item';
 let ghost=null,dropTarget=null,dropAfter=false;
 const removeGhost=()=>{ghost?.remove();ghost=null;dropTarget=null;};
 const showGhost=(row,e)=>{
  const box=row.getBoundingClientRect(),after=e.clientY>box.top+box.height/2;
  // The same target stays stable while its neighbours make room.
  if(dropTarget===row&&dropAfter===after&&ghost?.isConnected)return;
  if(!ghost){ghost=document.createElement('div');ghost.className='watch-row watch-drop-ghost';ghost.setAttribute('aria-hidden','true');}
  const source=readDrag(e);ghost.textContent=(source?.label||source?.symbol||l10n("ui.7a910e2e10bb"))+l10n("menus.fe2d754a89ce");
  // let go right on the marker: the same as on the row it stands beside
  ghost.ondragover=ev=>{if(!isItemDrag(ev))return;ev.preventDefault();ev.dataTransfer.dropEffect='move';};ghost.ondrop=ev=>dropTarget?.ondrop?.(ev);
  ghost.style.height=box.height+'px';dropTarget=row;dropAfter=after;
  row.parentNode.insertBefore(ghost,after?row.nextSibling:row);ghost.scrollIntoView({block:'nearest'});
 };

 const clearDrag=(ended=true)=>document.querySelectorAll('.watch-dragging,.watch-drop-before,.watch-drop-after,.watch-drop-group').forEach(el=>{el.classList.remove('watch-drop-before','watch-drop-after','watch-drop-group');if(ended)el.classList.remove('watch-dragging');});
 const isItemDrag=e=>!!dragItem||[...e.dataTransfer.types].includes(dragType);
 const readDrag=e=>{if(dragItem)return dragItem;try{return JSON.parse(e.dataTransfer.getData(dragType));}catch{return null;}};
 const commitDrag=async next=>{removeGhost();clearDrag();dragItem=null;dragSymbol=null;if(next!==getWatch().items){getWatch().items=next;sort.key='list';await saveWatch();}};
 const provider=()=>$('#mode').value;
 async function removeGroup(color){
  if(!WATCH_COLORS[color])return;
  const w=getWatch(),revision=w.revision||0;
  const n=w.items.filter(i=>i.color===color).length;
  if(!confirm('"'+(w.names[color]||color)+l10n("menus.1249307642f3")+(n?l10n("menus.95656cf43e75")+n+l10n("en103.lead.symbolsSuffix"):'')+l10n("menus.e6d9cbe4af14")))return;
  if((getWatch().revision||0)!==revision)return;
  getWatch().items=getWatch().items.filter(i=>i.color!==color);
  getWatch().removedGroups=[...new Set([...(getWatch().removedGroups||[]),color])];
  $('#watchFilter').value='all';localStorage.setItem('desktop.watch.filter','all');await saveWatch();
 }


 // 전체 lists each symbol once even when it is bookmarked in several groups (tags)

 // A chosen tag searches every group (not only the open one) and, for 모두 포함 / 하나라도, also symbols that only carry a typed tag.

 const filtered=()=>{const f=$('#watchFilter').value,seen=new Set(),unique=()=>getWatch().items.filter(i=>!seen.has(i.symbol)&&seen.add(i.symbol));

  if(!tagView)return f==='all'?unique():getWatch().items.filter(i=>i.color===f);

  // tag view: bookmarked symbols keep their group; the rest show as 미지정 (tagOnly)
  const items=taggedSymbols().map(symbol=>{const own=getWatch().items.find(i=>i.symbol===symbol);if(own)return own;const info=lookupSymbol(symbol);return {symbol,name:info?.name||symbol,exchange:info?.exchange,market:info?.market,color:'none',tagOnly:true};});

  const keep=new Set(matchTags(items.map(i=>i.symbol),[...tagFilter.chosen],tagFilter.mode));return items.filter(i=>keep.has(i.symbol));};

 // the list may live in a dock panel rather than #deskPanel, so ask whether it is actually laid out on screen
const visible=()=>$('#watchTab').hidden||!$('#watchTab').getClientRects().length?[]:filtered().slice(0,500).map(i=>i.symbol);

 // Outside regular hours a stock row shows the last regular session (close and its change), like TradingView and Naver;
 // the broker's after-hours price stays in the cache and is shown in the price tooltip (previous-close.cjs lastSession).
 const regular=new Map();
 const stockRow=s=>!s.endsWith('USDT')&&!s.startsWith('KRW-')&&!isMacro(s);
 const offHours=(q,s)=>{if(!q?.time||!stockRow(s))return false;const t=Date.parse(q.time)/1000;if(!Number.isFinite(t))return false;let ses=null;try{ses=regularSession(t,s);}catch{return false;}return !ses||t<ses.start||t>=ses.end;};
 const quote=s=>{const q=quoteCache.get(provider()+'|'+s),r=regular.get(s);if(!r||!offHours(q,s))return q;return {...q,price:r.price,previousClose:r.previousClose,baseFor:r.day,changeAmount:undefined,afterHours:q.price,regularTime:r.time};};
 // the VIX index has no stock quote: whether it was added as a macro item or typed as VIX / ^VIX, it reads the top bar's VIX
 const MACRO_ALIAS={VIX:'VIX','^VIX':'VIX'},isMacro=s=>!!MACRO_ALIAS[s]||!!getWatch().items.find(i=>i.symbol===s&&i.market==='MACRO'),macroId=s=>MACRO_ALIAS[s]||s;

 // won prices carry no decimals: Korean stocks always, KRW- coins unless the value is a fraction of a won step
const num=(v,s)=>{if(!Number.isFinite(v))return '—';const d=/^\d[0-9A-Z]{5}$/.test(s)||String(s).startsWith('KRW-')&&(Number.isInteger(v)||Math.abs(v)>=100)?0:2;return v.toLocaleString(uiLocale(),{maximumFractionDigits:d,minimumFractionDigits:d});};

 function setQuote(symbol,value,p=provider()){const key=p+'|'+symbol;let old=quoteCache.get(key)||{};
 // kind = which instrument the numbers are for ('macro' gold futures vs the GOLD stock). A symbol that changed kind (re-added as the
 // other one) starts empty, so an old price is never paired with the new instrument's previous close (GOLD 4,055 vs 39.56 = +10150%).
 if(value.kind&&old.kind&&value.kind!==old.kind)old={};if(old.time&&value.time&&Date.parse(value.time)<Date.parse(old.time))return;const next={...old,...value};
 // a previous close worked out from daily candles (baseFor = the market day it is for) is only valid for that day: a quote of a
 // later day shows no change at all until that day's baseline is in, never yesterday's base against today's price
 if(next.baseFor&&next.time&&!('baseFor' in value)){let day='';try{day=marketClock(Date.parse(next.time)/1000,symbol).date;}catch{}if(day&&day!==next.baseFor){delete next.previousClose;delete next.baseFor;}}
 quoteCache.set(key,next);paint(symbol);document.dispatchEvent(new CustomEvent('watch:quote',{detail:symbol}));}

 function paint(symbol){if(window.backgroundRendering?.sleeping)return;const row=[...$('#watchRows').children].find(r=>r.dataset.symbol===symbol);if(!row)return;const q=quote(symbol),delta=quoteChange(q);row.querySelector('.watch-price').textContent=num(q?.price,symbol);row.querySelector('.watch-price').title=q?.time?l10n("menus.ecf8ec086af5")+new Date(q.time).toLocaleString(uiLocale()):l10n("menus.1aec39d1ce76");for(const key of ['change','percent']){const el=row.querySelector('.watch-'+key);el.textContent=delta?(delta[key]>0?'+':'')+(key==='percent'?delta[key].toFixed(2)+'%':num(delta[key],symbol)):'—';el.classList.toggle('up',!!delta&&delta.change>0);el.classList.toggle('down',!!delta&&delta.change<0);el.title=delta?l10n("menus.e2be3f091aa0"):l10n("ui.82a156c0555f");}row.classList.toggle('current',symbol===currentSymbol);const slot=row.querySelector('.sv-spark-slot');if(slot?._closes){const live=Number(q?.price);if(!(live===slot._live)){slot._live=live;const svg=sparkSvg(slot._closes,live);slot.replaceChildren(...(svg?[svg]:[]));}}}

 // Shift+click (or Shift+arrow) selects a run of rows from the last plain click, Ctrl+click adds or drops one row
 function selectRow(symbol,e={}){const order=[...$('#watchRows').children].map(r=>r.dataset.symbol);if(e.shiftKey&&order.includes(anchorSymbol)){const a=order.indexOf(anchorSymbol),b=order.indexOf(symbol);selectedSymbols=new Set(order.slice(Math.min(a,b),Math.max(a,b)+1));}else if(e.ctrlKey||e.metaKey){if(selectedSymbols.has(symbol)&&selectedSymbols.size>1)selectedSymbols.delete(symbol);else selectedSymbols.add(symbol);anchorSymbol=symbol;}else{selectedSymbols=new Set([symbol]);anchorSymbol=symbol;}selectedSymbol=symbol;manager?.refresh();
  for(const row of $('#watchRows').children){const on=selectedSymbols.has(row.dataset.symbol);row.classList.toggle('selected',on);row.setAttribute('aria-selected',String(on));}}
 // rows the menu / Delete / T act on: the whole selection when the row is part of it, otherwise just that row
 const targetsOf=symbol=>selectedSymbols.has(symbol)&&selectedSymbols.size>1?[...selectedSymbols]:[symbol];
 async function removeSymbols(symbols){const f=$('#watchFilter').value,all=f==='all'||tagView,set=new Set(symbols);getWatch().items=getWatch().items.filter(i=>!(set.has(i.symbol)&&(all||i.color===f)));for(const s of symbols)selectedSymbols.delete(s);await saveWatch();}

 // right-click on bookmark rows: tags (existing or new) and the multi-symbol backtest for the chosen rows or the whole list
 function rowExtras(picked,e){const shown=[...document.querySelectorAll('#watchRows .watch-row[data-symbol]')].map(r=>r.dataset.symbol),bt=window.backtestLabEntry?.symbols,list=$('#watchHeading')?.textContent||'';
  return [{icon:'🏷',label:l10n('watch.tagMenu')+(picked.length>1?' · '+picked.length+l10n('ui.df09d99bf794'):''),run:()=>openTagDialog(picked,e.clientX,e.clientY)},
   ...(bt?[{icon:'⏱',label:picked.length===1?l10n('watch.btOne'):l10n('watch.btPicked')+' · '+picked.length+l10n('ui.df09d99bf794'),run:()=>bt(picked,picked.length===1?picked[0]:list)},...(shown.length>picked.length?[{icon:'⏱',label:l10n('watch.btList')+' · '+shown.length+l10n('ui.df09d99bf794'),run:()=>bt(shown,list)}]:[])]:[])];}
 // once: tags that only repeat a bookmark group's name (북마크, 코인, 매크로, 미분류, 새 그룹 …) are dropped; groups live in the bookmark list
 function dropGroupTags(){const w=getWatch();if(!Object.keys(w?.names||{}).length)return;try{if(localStorage.getItem('desk.tags.noGroupNames.v1'))return;localStorage.setItem('desk.tags.noGroupNames.v1','1');}catch{return;}const names=new Set([...Object.values(w.names),...Object.values(WATCH_NAMES),'관심종목',l10n('ui.a447fc3a41fb')].map(n=>String(n||'').trim()));for(const t of allTags())if(names.has(t.name))deleteTag(t.name);}
 function render(){dropGroupTags();tagFilter.bookmarkActions=name=>activeGroups(getWatch()).filter(c=>getWatch().names[c]===name).map(c=>({label:l10n("menus.3704d4ad37b6")+name+' ('+c+')',danger:true,run:()=>removeGroup(c)}));removeGhost();bindReorderPreview($('#watchColorTags'),{selector:'.color-tag[data-color]:not([data-color=all])',mime:'application/openalgo-group',key:'data-color'});setBookmarkTags(getWatch().items,getWatch().names);$('#watchTagFilter').hidden=true;const filter=$('#watchFilter'),watch=getWatch(),stored=localStorage.getItem('desktop.watch.filter'),chosen=filter.value||(stored==='all'||WATCH_COLORS[stored]?stored:'all');filter.replaceChildren();for(const c of ['all',...activeGroups(watch)]){const o=document.createElement('option');o.value=c;o.textContent=(c==='all'?l10n("ui.934dd25ec5f7"):watch.names[c])+' · '+(c==='all'?new Set(watch.items.map(i=>i.symbol)).size:watch.items.filter(i=>i.color===c).length);filter.append(o);}filter.value=chosen;

  $('#watchHeading').textContent=tagView?l10n('watch.tagView')+(tagFilter.chosen.size?' · '+[...tagFilter.chosen].join(', '):''):chosen==='all'?l10n("ui.934dd25ec5f7"):watch.names[chosen];$('#watchHeading').style.setProperty('--group-color',tagView||chosen==='all'?'#cccccc':WATCH_COLORS[chosen]);$('#watchColorTags').replaceChildren();const groups=activeGroups(watch);for(const c of ['all',...groups]){const b=document.createElement('button');b.className='color-tag'+(chosen===c?' selected':'');b.dataset.color=c;b.title=(c==='all'?l10n("ui.934dd25ec5f7"):watch.names[c])+' · '+(c==='all'?new Set(watch.items.map(i=>i.symbol)).size:watch.items.filter(i=>i.color===c).length);b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(chosen===c));if(c==='all')b.textContent=l10n("ui.934dd25ec5f7");else{const flag=document.createElement('span');flag.className='flag';flag.style.background=WATCH_COLORS[c];b.append(flag);{const name=document.createElement('span');name.textContent=Array.from(watch.names[c]||WATCH_NAMES[c]).slice(0,4).join('');b.append(name);}}b.draggable=c!=='all';b.oncontextmenu=e=>{if(c==='all')return;e.preventDefault();e.stopPropagation();popupMenu(b,[{label:l10n("ui.fc81e222b97c"),danger:true,run:()=>removeGroup(c)}],{at:{x:e.clientX,y:e.clientY},label:l10n("ui.3891ab5adada")});};b.ondblclick=()=>{filter.value=c;document.querySelector('#renameGroup').click();};b.ondragstart=e=>e.dataTransfer.setData('application/openalgo-group',c);b.ondragover=e=>{if(isItemDrag(e)){if(c==='all')return;e.preventDefault();e.dataTransfer.dropEffect='move';b.classList.add('watch-drop-group');}else if([...e.dataTransfer.types].includes('application/openalgo-group'))e.preventDefault();};b.ondragleave=e=>{if(!b.contains(e.relatedTarget))b.classList.remove('watch-drop-group');};b.ondrop=async e=>{e.preventDefault();e.stopPropagation();b.classList.remove('watch-drop-group');if(isItemDrag(e)){const source=readDrag(e);if(source&&c!=='all')await commitDrag(moveBookmark(getWatch().items,source,c));return;}const from=e.dataTransfer.getData('application/openalgo-group');const order=watch.groupOrder||Object.keys(WATCH_COLORS);if(c!=='all'&&from!==c&&order.includes(from)&&order.includes(c)){watch.groupOrder=reorderKeys(order,from,c,!!e.pennyDropAfter);await saveWatch();}};b.onclick=()=>{setTagView(false);filter.value=c;localStorage.setItem('desktop.watch.filter',c);render();};$('#watchColorTags').append(b);}
  if(tagView)for(const x of $('#watchColorTags').querySelectorAll('.color-tag.selected')){x.classList.remove('selected');x.setAttribute('aria-pressed','false');}   /* finding by tag: no group is selected */// every group is a button; more groups add rows below. + brings back a removed group (then name it).

  {const add=document.createElement('button');add.className='color-tag bookmark-add';add.textContent='+';add.title=l10n("menus.642dcf3108c4");add.setAttribute('aria-label',add.title);add.onclick=()=>void addGroup();$('#watchColorTags').append(add);}

  const items=filtered().slice();if(sort.key!=='list')items.sort((a,b)=>{let av,bv;if(sort.key==='tag')return tagSortKey(a.symbol).localeCompare(tagSortKey(b.symbol),'ko')*sort.direction;if(sort.key==='symbol'){av=a.symbol;bv=b.symbol;return av.localeCompare(bv)*sort.direction;}if(sort.key==='price'){av=quote(a.symbol)?.price;bv=quote(b.symbol)?.price;}else{av=quoteChange(quote(a.symbol))?.[sort.key];bv=quoteChange(quote(b.symbol))?.[sort.key];}if(!Number.isFinite(av))return Number.isFinite(bv)?1:0;if(!Number.isFinite(bv))return -1;return (av-bv)*sort.direction;});

  $('#watchRows').replaceChildren();for(const item of items){const row=document.createElement('div');row.className='watch-row';row.dataset.symbol=item.symbol;row.title=[tagsOf(item.symbol).join(', '),l10n("menus.025c39f58b7e")].filter(Boolean).join(' · ');row.draggable=true;row.tabIndex=0;row.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();if(!selectedSymbols.has(item.symbol))selectRow(item.symbol);const picked=targetsOf(item.symbol);const all=$('#watchFilter').value==='all'||tagView,target={symbol:item.symbol,color:item.color},revision=getWatch().revision||0;const remove=async()=>{if(picked.length>1){if((getWatch().revision||0)===revision)await removeSymbols(picked);return;}if(item.tagOnly||(getWatch().revision||0)!==revision)return;getWatch().items=getWatch().items.filter(i=>!(i.symbol===target.symbol&&(all||i.color===target.color)));await saveWatch();};if(window.symbolAI)window.symbolAI.openMenu(e.clientX,e.clientY,{symbol:item.symbol,name:item.name,extra:[{icon:'📈',label:l10n("ui.9d5620e372a5"),run:()=>openSymbol(item)},{icon:'✎',label:l10n("ui.6ec9f0d06efb"),run:()=>void editItem(item)},...rowExtras(picked,e),...(!item.tagOnly?[{icon:'×',label:(picked.length>1?picked.length+l10n("menus.b838ef5d9d42"):'')+(all?l10n("menus.330802ec6aa1"):l10n("menus.6fc7c65b9021")),run:remove}]:[])]});else popupMenu(row,[{label:l10n("ui.6ec9f0d06efb"),run:()=>void editItem(item)},...rowExtras(picked,e),...(!item.tagOnly?[{label:l10n("ui.fc81e222b97c"),danger:true,run:remove}]:[])],{at:{x:e.clientX,y:e.clientY}});};row.setAttribute('aria-label',item.symbol+' '+item.name);row.onclick=e=>{if(!e.target.closest('select,.watch-delete'))selectRow(item.symbol,e);};row.onmousedown=e=>{if(e.shiftKey||e.ctrlKey)e.preventDefault();};row.ondblclick=e=>{if(!e.target.closest('select,.watch-delete'))openSymbol(item);};row.setAttribute('aria-selected',String(selectedSymbols.has(item.symbol)));row.classList.toggle('selected',selectedSymbols.has(item.symbol));

   const left=document.createElement('div');left.className='watch-symbol-cell';const flag=document.createElement('span');flag.className='watch-flag';const mark=document.createElement('span');mark.className='flag';mark.style.background=WATCH_COLORS[item.color];const select=document.createElement('select');select.setAttribute('aria-label',item.symbol+l10n("menus.e4501183a4b1"));for(const c of activeGroups(watch)){const o=document.createElement('option');o.value=c;o.textContent=watch.names[c];select.append(o);}if(item.tagOnly){const o=document.createElement('option');o.value='none';o.textContent=l10n('watch.unassigned');select.prepend(o);select.title=l10n('watch.unassignedHint');mark.classList.add('hollow');mark.style.background='transparent';}select.value=item.color;select.onchange=async()=>{if(item.tagOnly){if(select.value==='none')return;const {tagOnly,...rest}=item;watch.items.push({...rest,color:select.value});await saveWatch();return;}if(watch.items.some(i=>i!==item&&i.symbol===item.symbol&&i.color===select.value))watch.items=watch.items.filter(i=>i!==item);else item.color=select.value;await saveWatch();};flag.append(mark,select);

   const button=document.createElement('button');button.className='watch-open';button.textContent=/^\d/.test(item.symbol)?item.name||item.symbol:item.symbol;button.classList.add('bookmark-token');button.style.setProperty('--bookmark-color',WATCH_COLORS[item.color]);button.title=item.symbol+' · '+item.name;button.ondblclick=e=>{e.stopPropagation();openSymbol(item);};const name=document.createElement('small');name.textContent=item.name;name.hidden=true;button.append(name);const icon=symbolIcon(item.symbol,item.name,{macro:isMacro(item.symbol)||item.color==='macro',market:item.market}),spark=document.createElement('span');spark.className='sv-spark-slot';spark.setAttribute('aria-hidden','true');if(!(isMacro(item.symbol)||item.color==='macro'))sparkFor(item.symbol,closes=>{if(!closes)return;spark._closes=closes;spark._live=NaN;paint(item.symbol);});left.append(flag,icon,button,spark);row.append(left);

   for(const key of ['price','change','percent']){const el=document.createElement('span');el.className='watch-'+key;el.textContent='—';row.append(el);}const del=document.createElement('button');del.className='watch-delete';del.textContent='×';del.title=$('#watchFilter').value==='all'?l10n("menus.9adcbcbe38a4"):l10n("menus.66e465c6b94a");del.hidden=!!item.tagOnly;del.onclick=async()=>{const all=$('#watchFilter').value==='all'||tagView;getWatch().items=getWatch().items.filter(i=>!(i.symbol===item.symbol&&(all||i.color===item.color)));await saveWatch();};row.append(del);

   row.onkeydown=e=>{if(e.target.matches('select'))return;if(e.key==='t'||e.key==='T'){e.preventDefault();const r=row.getBoundingClientRect();openTagDialog(targetsOf(item.symbol),r.left,r.bottom);return;}if(e.key==='F2'){e.preventDefault();void editItem(item);}else if(e.key==='Enter'){e.preventDefault();openSymbol(item);}else if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const other=e.key==='ArrowDown'?row.nextElementSibling:row.previousElementSibling;other?.focus();if(other)selectRow(other.dataset.symbol,{shiftKey:e.shiftKey});}else if(e.key==='Delete'){e.preventDefault();if(targetsOf(item.symbol).length>1)void removeSymbols(targetsOf(item.symbol));else del.click();}};

   row.dataset.group=item.color;
   row.ondragstart=e=>{if(e.target.closest('select,.watch-delete')){e.preventDefault();return;}dragSymbol=item.symbol;dragItem={...item};row.classList.add('watch-dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData(dragType,JSON.stringify(dragItem));e.dataTransfer.setData('text/plain',item.symbol);};
   row.ondragover=e=>{if(!isItemDrag(e)||item.tagOnly)return;e.preventDefault();e.dataTransfer.dropEffect='move';const after=e.clientY>row.getBoundingClientRect().top+row.getBoundingClientRect().height/2;clearDrag(false);showGhost(row,e);};
   row.ondragleave=e=>{if(!row.contains(e.relatedTarget))row.classList.remove('watch-drop-before','watch-drop-after');};
   row.ondrop=async e=>{if(!isItemDrag(e))return;e.preventDefault();e.stopPropagation();const source=readDrag(e),after=dropTarget===row?dropAfter:e.clientY>row.getBoundingClientRect().top+row.getBoundingClientRect().height/2;removeGhost();clearDrag();if(source)await commitDrag(reorderBookmarks(getWatch().items,source,item,{after,all:$('#watchFilter').value==='all'||tagView}));};
   row.ondragend=()=>{dragSymbol=null;dragItem=null;removeGhost();clearDrag();};$('#watchRows').append(row);paint(item.symbol);

  }

  manager?.refresh();window.subscribeVisible?.();scheduleRefresh();

 }

 function scheduleRefresh(){clearTimeout(refreshTimer);refreshTimer=setTimeout(refresh,350);}

 async function baseline(symbol,p,time){if(!time)return;const day=marketClock(Date.parse(time)/1000,symbol).date,key=p+'|'+symbol+'|'+day;if(baselineJobs.has(key))return;const task=(async()=>{try{const sp=stockProvider(p),req={symbol,interval:'1d',count:3,limit:3,adjusted:true,background:true,provider:sp};// 1) KRX base price (Naver) for Korean codes, Yahoo daily bars for US ones: the same for every user whatever key is connected (previous-close.cjs)
 let close=null;try{const r=await bridge.previousClose?.({items:[{symbol,day}]});const y=r?.ok?r.data?.[0]:null;if(y?.close>0)close=y.close;}catch{}
 // 2) US only: the connected provider's daily candles, when they really reach the previous trading day. Korean candles end with the
 // Nextrade (after-hours) price, not the KRX close the change is measured from, so a Korean code without an answer above shows —
 if(!close&&!/^\d[0-9A-Z]{5}$/.test(symbol)){let data=await call(sp==='toss'?'getCachedHistory':'getBrokerHistory',req);if(!freshBefore(data.candles||[],day))data=await call(sp==='toss'?'getCandles':'getBrokerCandles',req);if(freshBefore(data.candles||[],day))close=previousClose(data.candles||[],day);}
 // 3) no verified previous close: the row shows — rather than a wrong %, and it is asked again in a minute
 if(!close)throw Error('no previous close');setQuote(symbol,{kind:'stock',previousClose:close,baseFor:day},p);}catch{setTimeout(()=>baselineJobs.delete(key),60000);} })();baselineJobs.set(key,task);if(baselineJobs.size>2000)baselineJobs.delete(baselineJobs.keys().next().value);}

 async function refresh(){if(window.backgroundRendering?.sleeping)return;if(refreshBusy){refreshAgain=true;return;}refreshBusy=true;try{const p=provider(),allSymbols=visible();let symbols=allSymbols.filter(s=>!s.endsWith('USDT')&&!s.startsWith('KRW-')&&!isMacro(s));const coinsAll=allSymbols.filter(s=>s.endsWith('USDT')||s.startsWith('KRW-')),macrosAll=allSymbols.filter(isMacro);if(coinsAll.length){try{const r=await bridge.cryptoQuotes({symbols:coinsAll});if(r.ok)for(const q of r.data)setQuote(q.symbol,{kind:'stock',price:+q.lastPrice,previousClose:+q.previousClose,time:q.timestamp},p);}catch{}}if(macrosAll.length){try{const r=await bridge.widgetQuotes([...new Set(macrosAll.map(macroId))]);if(r.ok)for(const q of r.data)for(const s of macrosAll.filter(s=>macroId(s)===q.id)){setQuote(s,{kind:'macro',price:q.price,time:q.timestamp,...(Number.isFinite(q.previousClose)?{previousClose:q.previousClose,baseFor:null}:{})},p);const row=[...$('#watchRows').children].find(r=>r.dataset.symbol===s);if(row)row.title=q.source||q.error;}}catch{}}const sp=stockProvider(p);if(!symbols.length){if(p.startsWith('crypto_'))$('#watchQuoteStatus').textContent=allSymbols.some(s=>s.endsWith('USDT')||s.startsWith('KRW-'))?l10n("menus.919597963c6d"):'';else if(p==='sample')$('#watchQuoteStatus').textContent=l10n("ui.19d7db509422");return;}if(sp!=='toss'){$('#watchQuoteStatus').textContent=l10n("ui.d56d16b19c2d");return;}try{const rows=[];for(let i=0;i<symbols.length;i+=50){rows.push(...await call('getQuotes',{symbols:symbols.slice(i,i+50)}));if(provider()!==p)return;}if(provider()!==p)return;for(const q of rows){const price=Number(q.lastPrice);if(price>0)setQuote(q.symbol,{kind:'stock',price,time:q.timestamp,...(q.previousClose?{previousClose:Number(q.previousClose),baseFor:null}:{})},p);}$('#watchQuoteStatus').textContent=l10n("menus.3233bdde005c")+new Date().toLocaleTimeString(uiLocale())+l10n("menus.9e5f569a4836");await Promise.all(symbols.map(symbol=>provider()===p&&baseline(symbol,p,quoteCache.get(p+'|'+symbol)?.time)));
  {const off=symbols.filter(s=>offHours(quoteCache.get(p+'|'+s),s));if(off.length&&bridge.lastSession){try{const r=await bridge.lastSession({items:off});if(r?.ok)for(const v of r.data){regular.set(v.symbol,v);paint(v.symbol);}}catch{}}};}catch(e){$('#watchQuoteStatus').textContent=p.startsWith('crypto_')?l10n("menus.cfe78b24691b"):l10n("menus.a156e24a92e4")+e.message;}}finally{refreshBusy=false;if(refreshAgain){refreshAgain=false;scheduleRefresh();}}}

 const tagMenu=()=>manager||=initTagMenu({filter:tagFilter,onFilter:()=>{setTagView(tagFilter.chosen.size>0);render();}});
 // + after the colour chips: a new bookmark group right away (double-click its chip to rename, right-click to delete)
 async function addGroup(){const w=getWatch(),groups=activeGroups(w),c=(w.groupOrder||Object.keys(WATCH_COLORS)).find(x=>WATCH_COLORS[x]&&!groups.includes(x));if(!c){$('#watchResult').textContent=l10n("menus.7a885c692c47")+Object.keys(WATCH_COLORS).length+l10n("menus.99fd681633ec");return;}w.removedGroups=(w.removedGroups||[]).filter(x=>x!==c);const taken=new Set(groups.map(g=>w.names[g]||WATCH_NAMES[g]));let label=l10n("menus.4c480199ca63");for(let i=2;taken.has(label);i++)label=l10n("menus.2a52a1f627be")+i;w.names[c]=label;await saveWatch();setTagView(false);localStorage.setItem('desktop.watch.filter',c);$('#watchFilter').value=c;render();$('#watchResult').textContent=l10n("menus.44946f10e414");}
 {const b=$('#watchManage');b.innerHTML='<svg class="tag-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>';b.classList.add('icon-only');/* 3.2.87: icon only, the name stays in title/aria-label */b.title=l10n('watch.tagMenuHint');b.setAttribute('aria-label',b.title);b.removeAttribute('data-locale-bind');b.onclick=e=>tagMenu().open(e.currentTarget);}
 // the heading is the group switcher: "■ 그룹 이름 ▾" opens every group with its symbol count
 $('#watchHeading').onclick=()=>{const w=getWatch(),f=$('#watchFilter');popupMenu($('#watchHeading'),['all',...activeGroups(w)].map(c=>({label:(c==='all'?l10n("ui.934dd25ec5f7"):w.names[c]||WATCH_NAMES[c])+'  '+(c==='all'?new Set(w.items.map(i=>i.symbol)).size:w.items.filter(i=>i.color===c).length),check:f.value===c&&!tagView,icon:'<i class="group-square" style="background:'+(c==='all'?'#cccccc':WATCH_COLORS[c])+'"></i>',run:()=>{setTagView(false);f.value=c;localStorage.setItem('desktop.watch.filter',c);render();}})),{label:l10n("ui.b2581464cc4a")});};


 document.querySelectorAll('[data-watch-sort]').forEach(b=>b.onclick=()=>{sort={key:b.dataset.watchSort,direction:sort.key===b.dataset.watchSort?-sort.direction:1};document.querySelectorAll('[data-watch-sort]').forEach(x=>x.setAttribute('aria-sort',x===b?(sort.direction>0?'ascending':'descending'):'none'));render();});

 window.addEventListener('symbol-tags',()=>{if(!$('#watchTab').hidden)render();});
 window.addEventListener('crypto-bar',e=>{if(provider().startsWith('crypto_'))setQuote(e.detail.symbol,{price:e.detail.bar.close,time:new Date().toISOString()});});

 bridge.onStream(payload=>{if((payload.provider||'toss')!==provider()||payload.type!=='message'||!payload.topic?.startsWith('trade:'))return;const tick=payload.data||{},symbol=tick.symbol||payload.topic.split(':').at(-1),price=Number(tick.price??tick.lastPrice??tick.closePrice);if(price>0){const time=typeof tick.timestamp==='number'?new Date(tick.timestamp*(tick.timestamp<2e10?1000:1)).toISOString():tick.timestamp;setQuote(symbol,{price,time});void baseline(symbol,provider(),time);}});

 window.backgroundRendering?.onChange(sleeping=>{if(!sleeping){for(const item of filtered())paint(item.symbol);void refresh();}});

 setInterval(refresh,30000);new MutationObserver(()=>{if(!$('#deskPanel').hidden) scheduleRefresh();window.subscribeVisible?.();}).observe($('#deskPanel'),{attributes:true,attributeFilter:['hidden']});

 return {render,removeGroup,visibleSymbols:()=>visible().filter(s=>!s.endsWith('USDT')&&!s.startsWith('KRW-')&&!isMacro(s)),refresh,updateActive(symbol){currentSymbol=symbol;for(const row of $('#watchRows').children)row.classList.toggle('current',row.dataset.symbol===symbol);if(provider()==='sample'){const bar=window.grid?.active()?.widget.series.getData().at(-1);if(bar)setQuote(symbol,{price:bar.close,time:new Date(bar.time*1000).toISOString()});}},getQuotes:()=>Object.fromEntries(quoteCache),quoteFor(symbol){const p=provider(),q=quoteCache.get(p+'|'+symbol)||{};if(!symbol.endsWith('USDT')&&!symbol.startsWith('KRW-')&&!getWatch().items.find(i=>i.symbol===symbol&&i.market==='MACRO')&&!q.previousClose&&['toss','kis','kiwoom','ls','kb'].includes(stockProvider(p)))void baseline(symbol,p,q.time||new Date().toISOString());return q;}};

}

