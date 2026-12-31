import {t as l10n} from "./i18n.mjs";
import {listKeyboard,listIndex} from './list-keyboard.mjs';
// Screener results: pick several symbols and bookmark them in one go.
//   click = select one · Ctrl+click = add/remove · Shift+click = range · drag across rows/cards = range · Ctrl+A = all
//   right-click = menu (북마크에 추가 → colour group, 차트 열기, 선택 해제) · "선택 종목 북마크" button above the results
// Bookmarks go to the main window's watchlist (screener:bookmark → window.desk.bookmarkMany).
import {openTagDialog} from './symbol-tags.mjs';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const call=async(m,...a)=>{const r=await window.tossDesk[m](...a);if(!r?.ok)throw Error(r?.error?.message||l10n("ui.dc9ab089e542"));return r.data;};
const GROUPS=[['red',l10n("ui.013ec9131436")],['orange',l10n("ui.adde156cc30b")],['yellow',l10n("ui.4e982834d5a3")],['green',l10n("ui.0f4913ab685f")],['blue',l10n("ui.5ed07479ecc4")],['purple',l10n("ui.47576cd9781e")],['none',l10n("ui.3c1db0337a4f")]];
export function initPicking(){
 const picked=new Set();let order=[],anchor=null,cursor=null,restoreFocus=null,drag=null,menu=null;
 const host=$('results'),status=t=>{$('status').textContent=t;};
 const bar=document.createElement('div');bar.id='pickBar';bar.innerHTML=`<span id="pickCount"></span><button type="button" id="pickBookmark">${l10n("ui.4bae98773011")}</button><button type="button" id="pickTag" title="${l10n("ui.a741f8d739dd")}"><svg class="tag-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg> ${l10n("ui.104dbb78fed0")}</button><button type="button" id="pickClear">${l10n("ui.bf3e2aa4ca68")}</button>`;
 host.before(bar);
 const items=()=>[...host.querySelectorAll('[data-symbol]')];
 host.tabIndex=0;host.setAttribute('aria-label',l10n("ui.52bbef175869"));
 function paint(){const current=cursor||[...picked][0]||order[0];for(const el of items()){const selected=picked.has(el.dataset.symbol);el.classList.toggle('picked',selected);el.setAttribute('aria-selected',String(selected));el.tabIndex=el.dataset.symbol===current?0:-1;for(const b of el.querySelectorAll('.open'))b.tabIndex=el.dataset.symbol===current?0:-1;}$('pickCount').textContent=picked.size?picked.size+l10n("ui.185bd95eb67d"):l10n("ui.2e92dccc98ce");bar.classList.toggle('active',picked.size>0);}
 function focusRow(symbol,scroll=true){const row=items().find(el=>el.dataset.symbol===symbol);if(!row)return;row.focus({preventScroll:true});if(scroll)row.scrollIntoView({block:'nearest',inline:'nearest'});}
 listKeyboard(host,e=>{const target=e.target.closest('[data-symbol]'),current=target?.dataset.symbol||cursor,index=order.indexOf(current);if(e.key==='Enter'){if(e.target.closest('button,a'))return false;target?.querySelector('.open')?.click();return !!target;}const next=listIndex(e.key,index,order.length);if(next===null||next<0)return false;const symbol=order[next];if(e.shiftKey){if(!anchor)anchor=current||symbol;picked.clear();for(const s of range(anchor,symbol))picked.add(s);}else{picked.clear();picked.add(symbol);anchor=symbol;}cursor=symbol;paint();focusRow(symbol);return true;});

 function range(a,b){const i=order.indexOf(a),j=order.indexOf(b);if(i<0||j<0)return [b];return order.slice(Math.min(i,j),Math.max(i,j)+1);}
 async function groups(){try{const g=await call('screenerGroups');return GROUPS.filter(([id])=>!Array.isArray(g?.active)||g.active.includes(id)).map(([id,label])=>[id,g?.names?.[id]||label]);}catch{return GROUPS;}}
 async function bookmark(color){const symbols=[...picked];if(!symbols.length){status(l10n("ui.9b9a425eb9fd"));return;}
  try{const r=await call('screenerBookmark',{symbols,color});status(l10n("ui.9c43860ac208")+r.added+l10n("ui.3c6b493f3ca6")+(r.moved?' · '+r.moved+l10n("ui.72fd6f24b150"):'')+(r.kept?' · '+r.kept+l10n("ui.1baf2f6488d6"):'')+' ('+(r.groupName||'')+')');}catch(e){status(e.message);}}
 function closeMenu(){menu?.remove();menu=null;}
 async function openMenu(x,y){closeMenu();const list=await groups();menu=document.createElement('div');menu.className='pick-menu';menu.style.left=x+'px';menu.style.top=y+'px';
  const aiHost=window.parent!==window?window.parent:window,first=[...picked][0],firstEl=items().find(x=>x.dataset.symbol===first),ai=aiHost.symbolAI?`<div class="pick-sub">${l10n("ui.3a10cde14383")} `+esc(first)+'</div>'+aiHost.symbolAI.presets.map(p=>'<button type="button" data-ai="'+p.id+'"><i>'+p.icon+'</i>'+p.label+'</button>').join('')+'<button type="button" data-ai="tradingAgents"><i>👥</i>'+l10n('symbolMenu.tradingAgents')+'</button><hr>':'';
  menu.innerHTML=ai+'<div class="pick-title">'+picked.size+`${l10n("ui.df09d99bf794")}</div><div class="pick-sub">${l10n("ui.b1e323a21f25")}</div>`+list.map(([id,label])=>'<button type="button" data-color="'+id+'"><i class="dot '+id+'"></i>'+esc(label)+'</button>').join('')+'<hr>'+`<button type="button" data-act="tags"><svg class="tag-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>${l10n("ui.ef1951cd1dea")}</button>`+`<button type="button" data-act="chart">${l10n("ui.a92c86d419ef")}</button><button type="button" data-act="clear">${l10n("ui.bf3e2aa4ca68")}</button>`;
  menu.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.ai){aiHost.symbolAI.ask(first,firstEl?.querySelector('.nm,h3')?.textContent||first,b.dataset.ai);closeMenu();return;}if(b.dataset.color)void bookmark(b.dataset.color);
   if(b.dataset.act==='chart'){const s=[...picked][0],el=items().find(x=>x.dataset.symbol===s);void import('./embed-bridge.mjs').then(m=>m.openResult({symbol:s,exchange:el?.dataset.exchange})).catch(err=>status(err.message));}
   if(b.dataset.act==='tags'){const r=b.getBoundingClientRect();openTagDialog([...picked],r.left,r.top);}if(b.dataset.act==='clear'){picked.clear();paint();}closeMenu();};
  document.body.append(menu);const r=menu.getBoundingClientRect();if(r.right>innerWidth)menu.style.left=Math.max(4,innerWidth-r.width-4)+'px';if(r.bottom>innerHeight)menu.style.top=Math.max(4,innerHeight-r.height-4)+'px';}
 host.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button,a,input'))return;const el=e.target.closest('[data-symbol]');if(!el)return;const s=el.dataset.symbol;
  if(e.shiftKey&&anchor){for(const x of range(anchor,s))picked.add(x);}else if(e.ctrlKey){picked.has(s)?picked.delete(s):picked.add(s);anchor=s;}else{picked.clear();picked.add(s);anchor=s;drag={from:s};}
  cursor=s;paint();focusRow(s,false);e.preventDefault();});
 host.addEventListener('pointerover',e=>{if(!drag||!(e.buttons&1))return;const el=e.target.closest('[data-symbol]');if(!el)return;picked.clear();for(const x of range(drag.from,el.dataset.symbol))picked.add(x);cursor=el.dataset.symbol;paint();});
 addEventListener('pointerup',()=>{drag=null;});
 host.addEventListener('contextmenu',e=>{const el=e.target.closest('[data-symbol]');if(!el)return;e.preventDefault();if(!picked.has(el.dataset.symbol)){picked.clear();picked.add(el.dataset.symbol);anchor=el.dataset.symbol;paint();}void openMenu(e.clientX,e.clientY);});
 document.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target))closeMenu();},true);
 addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();if(host.contains(document.activeElement)&&e.ctrlKey&&(e.key==='a'||e.key==='A')&&!e.target.closest?.('input,textarea')){e.preventDefault();order.forEach(s=>picked.add(s));paint();}});
 $('pickBookmark').onclick=e=>{const r=e.currentTarget.getBoundingClientRect();void openMenu(r.left,r.bottom+4);};
 $('pickTag').onclick=e=>{const r=e.currentTarget.getBoundingClientRect();openTagDialog([...picked],r.left,r.bottom+4);};
 $('pickClear').onclick=()=>{picked.clear();paint();};
 // render() calls this after drawing the results; the selection keeps only symbols still shown
 return {beforeRender(){restoreFocus=host.contains(document.activeElement)?document.activeElement.closest('[data-symbol]')?.dataset.symbol:null;},rendered(symbols){order=symbols;for(const s of [...picked])if(!symbols.includes(s))picked.delete(s);if(cursor&&!symbols.includes(cursor))cursor=symbols[0]||null;if(anchor&&!symbols.includes(anchor))anchor=null;paint();if(restoreFocus){focusRow(symbols.includes(restoreFocus)?restoreFocus:cursor,false);restoreFocus=null;}}};
}
