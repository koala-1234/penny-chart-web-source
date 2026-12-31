import {t as l10n} from './i18n.mjs';
// One-click bookmarks: a ☆/★ before each chart's name (in the legend) and "☆ 현재 종목" in the watchlist heading.
// After the name, a badge says whether the chart's prices are live or how late they are: ★ NQ 10분 지연.
// ☆ adds the symbol to the open colour group (or ungrouped under 전체), ★ removes it.
const $=s=>document.querySelector(s);
const group=()=>window.desk?.currentGroup?.()||'all';
const isOn=symbol=>!!window.desk?.hasWatch?.(symbol,group()==='all'?undefined:group());
async function toggle(symbol){if(!symbol||!window.desk)return;if(isOn(symbol))await window.desk.removeWatch(symbol,group()==='all'?undefined:group());else await window.desk.addWatch(symbol,{interactive:false});paint();}
function paintButton(b,symbol){const on=isOn(symbol);const text=on?'★':'☆';if(b.textContent!==text)b.textContent=text;b.classList.toggle('on',on);const name=group()==='all'?'':(document.querySelector('#watchFilter')?.selectedOptions[0]?.textContent||'').replace(/ · d+$/,'');b.title=symbol?(on?symbol+(name?' · '+name+l10n("ui.67f07cb0f4ee"):l10n("menus.49027d5b70fa")):symbol+l10n("ui.7251f0c926d6")+(name?' → '+name:'')):'';}
// Live where the feed streams: coins (exchange sockets), and stocks while a broker feed is connected (toss: KR and US, the KRX
// brokers: KR only). Everything else is Yahoo/CNBC/daily releases; how late it runs comes from the source (main: feedDelay).
const KR_BROKERS=['kis','kiwoom','ls','meritz','daishin'],delays=new Map();
function feedInfo(w){const req=w.dataController?.getState?.()?.request||{},ex=String(req.exchange||''),symbol=String(w.symbol()||''),mode=document.querySelector('#mode')?.value||'';
 if(mode==='sample')return {kind:'sample'};
 if(ex==='BINANCE'||ex==='UPBIT'||/USDT$|^KRW-/.test(symbol))return {kind:'live'};
 // the stream state, not #connectionStatus (that turns to "loading" while history downloads although quotes keep streaming)
 const live=globalThis.stockStreamState,raw=document.querySelector('#status')?.textContent||'',ok=live?live==='connected':!/실패|끊|미연결|재연결|오류|fail|lost|dropped|not connected|reconnect/i.test(raw)&&/실시간 연결|체결 대기|live|real-time|waiting for trades/i.test(raw),kr=/^\d[0-9A-Z]{5}$/.test(symbol);
 if(ex!=='MACRO'&&ok&&(mode==='toss'||kr&&KR_BROKERS.includes(mode)))return {kind:'live'};
 const key=(ex==='MACRO'?'MACRO':'')+':'+symbol;let d=delays.get(key);
 if(!d&&symbol){d={pending:true};delays.set(key,d);window.tossDesk.feedDelay?.({symbol,exchange:ex==='MACRO'?'MACRO':''}).then(r=>delays.set(key,r?.ok?r.data:{failed:true}),()=>delays.set(key,{failed:true}));}
 if(!d||d.pending||d.failed)return {kind:'delayed'};
 if(d.daily)return {kind:'daily'};
 // 3.3.6: Yahoo labels Nasdaq stocks "Real Time" (0 min), but without a key the app only polls it: show 지연, not 실시간
 if(d.minutes===0)return {kind:/yahoo/i.test(d.source||'')?'delayed':'live',source:d.source};
 if(d.minutes>0)return {kind:'delayed',minutes:d.minutes,source:d.source};
 if(d.upTo)return {kind:'delayed',upTo:d.upTo,source:d.source};
 return {kind:'delayed'};}
function paintFeed(b,w){const f=feedInfo(w),text=f.minutes?l10n('chart.feed.minutes',{p0:f.minutes}):f.upTo?l10n('chart.feed.upTo',{p0:f.upTo}):l10n('chart.feed.'+f.kind);
 if(b.textContent!==text)b.textContent=text;b.dataset.kind=f.kind;b.title=l10n('chart.feed.'+f.kind+'.title')+(f.source?' · '+f.source:'');}
function paint(){if(window.backgroundRendering?.sleeping||!window.grid||window.grid.isDestroyed)return;
 for(const cell of window.grid.cells()){const w=cell.widget,legend=w.root.querySelector('.oac-statusline');if(!legend)continue;
  let star=legend.querySelector('.pane-star');if(!star){star=document.createElement('button');star.type='button';star.className='pane-star';star.onpointerdown=e=>e.stopPropagation();star.onclick=e=>{e.stopPropagation();void toggle(w.symbol());};}
  let feed=legend.querySelector('.pane-feed');if(!feed){feed=document.createElement('span');feed.className='pane-feed';}
  const caption=legend.querySelector('.pane-caption');
  if(caption){if(star.nextElementSibling!==caption)caption.before(star);if(feed.previousElementSibling!==caption)caption.after(feed);}
  else{if(legend.firstElementChild!==star)legend.prepend(star);if(feed.previousElementSibling!==star)star.after(feed);}
  paintButton(star,w.symbol());paintFeed(feed,w);}
 const head=$('#watchStar'),symbol=window.grid.active()?.widget.symbol();if(head)paintButton(head,symbol);}
export function initBookmarkStars(){
 const add=$('#watchAdd');if(add&&!$('#watchStar')){const b=document.createElement('button');b.id='watchStar';b.type='button';b.dataset.kind='head';b.className='watch-star';b.onclick=()=>void toggle(window.grid?.active()?.widget.symbol());add.before(b);}
 setInterval(paint,500);paint();
}
