// Home: the first screen of the main window. It shows the signals the operator publishes (signal-feed.mjs); the app computes
// none of its own. It lies over the charts, which load and stay as they are behind it.
import {t as l10n,uiLocale,language} from './i18n.mjs';
import {call,TossDataFeed,candleToBar} from './toss-feed.mjs';
import {lookupSymbol} from './universe.mjs';
import {symbolIcon} from './symbol-visual.mjs';
import {closedBars,barDate} from './daily-close.mjs';
import {miniCandles,setupCandles} from './mini-candles.mjs';
import {WATCH_COLORS,WATCH_NAMES} from './watch-table.mjs';
import {loadFeed,cleanFeed,changeOf,liveGroups,allSignals,newsShapes,newsItems,isReady,modelName,SETUPS,SHORTS} from './signal-feed.mjs';
import {createCompassTab} from './compass-tab.mjs';
export const START_KEY='penny.ui.startScreen.v1',LAST_KEY='penny.ui.lastScreen.v1';
const CACHE_KEY='penny.signals.cache.v1',SEEN_KEY='penny.signals.seen.v1',ALERT_KEY='penny.signals.alert.v1',VIEW_KEY='penny.home.view.v1',SIDE_KEY='penny.home.side.v1';
const STARTS=['home','chart','last'],STOCK=new Set(['free','kis','kiwoom','ls','kb','meritz','daishin']);
const INDEXES=[['KOSPI','KOSPI'],['KOSDAQ','KOSDAQ'],['SPY','S&P 500 (SPY)'],['QQQ','Nasdaq 100 (QQQ)']],POLL_MS=900000,FRESH_MS=120000,MARKET_MS=1800000,CHART_BARS=60,SETUP_BARS=290,CHART_WORKERS=4,CHART_RETRY_MS=60000;
const read=(k,d)=>{try{return localStorage.getItem(k)||d;}catch{return d;}},write=(k,v)=>{try{localStorage.setItem(k,v);}catch{/* storage may be blocked */}};
export const startScreen=()=>{const v=read(START_KEY,'home');return STARTS.includes(v)?v:'home';};
export const opensHome=()=>{const s=startScreen();return s==='home'||s==='last'&&read(LAST_KEY,'home')==='home';};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
// Icons of the Radar, drawn for this app: the shape carries the meaning together with the colour and the word
const ICONS={latent:'M12 21v-9M12 14C12 9.5 9 7 4 7c0 5 3 7 8 7M12 12c0-4.5 3-8 8-8 0 5.5-3 8-8 8',confirm:'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M8 12.300l2.8 2.700L16 9.5',spread:'M12 14.500a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5M7.8 7.800a6 6 0 0 0 0 8.400M16.2 7.800a6 6 0 0 1 0 8.400M4.9 4.900a10 10 0 0 0 0 14.200M19.1 4.900a10 10 0 0 1 0 14.2',hot:'M12 3c.5 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2 .8-3.5 2-4.5.2 1.5.8 2.3 1.7 2.700C9.8 9 10.5 5.5 12 3',fade:'M3 7l6 6 4-4 8 8M21 11.500V17h-5.5',seen:'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M8 12.300l2.8 2.700L16 9.5',growing:'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7v5l3.5 2',ahead:'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M8 12h.01M12 12h.01M16 12h.01',ready:'M6 21V4M6 5h12l-3 4 3 4H6',wait:'M7 3h10M7 21h10M8 3v3.500L12 12l4-5.500V3M8 21v-3.500L12 12l4 5.500V21',notice:'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 11v5M12 8h.01'};
const icon=name=>{const NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg'),p=document.createElementNS(NS,'path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','home-icon');s.setAttribute('aria-hidden','true');p.setAttribute('d',ICONS[name]||ICONS.notice);s.append(p);return s;};
const marked=(e,name)=>{e.prepend(icon(name));return e;};
const button=(cls,text,run)=>{const b=el('button',cls,text);b.type='button';b.onclick=run;return b;};
const isKr=s=>/^\d[0-9A-Z]{5}$/.test(s)||s==='KOSPI'||s==='KOSDAQ';
const price=(v,s)=>Number(v).toLocaleString(uiLocale(),/^\d/.test(s)?{maximumFractionDigits:0}:{minimumFractionDigits:2,maximumFractionDigits:2});
const signed=v=>(v>0?'+':'')+v.toFixed(2)+'%',tone=v=>v>0?'up':v<0?'down':'';
const stateName=code=>SETUPS.includes(code)||SHORTS.includes(code)?l10n('home.setup.'+code):l10n({breakout:'ui.9021bdf792c0',pullback:'ui.e4bbfeddba27',setup:'ui.4b749735e396'}[code]);

// index line and card charts: daily bars of the chart's own source, or the keyless one (without Toss keys the chart feed answers with samples)
const feedBars=new TossDataFeed(0,()=>10);
async function dailyBars(symbol,live,count){
 if(live)try{const b=await feedBars.getBars({symbol,exchange:isKr(symbol)?'KRX':'US',interval:'1d',countBack:count});if(b.length>1)return b;}catch{/* second try below */}
 const d=await call('getBrokerCandles',{provider:'free',symbol,interval:'1d',count,limit:count,adjusted:true});return (d?.candles||[]).map(c=>candleToBar(c)).filter(b=>Number.isFinite(b.time)).sort((a,b)=>a.time-b.time);
}

export function initHome({getMode}){
 if(window.homeView||window.desktopWindow?.detached||window.desktopWindow?.panelOnly)return null;
 const head=document.querySelector('#workspaceHeader'),tabs=document.querySelector('#workspaceTabs');if(!head||!tabs)return null;
 const link=document.createElement('link');link.rel='stylesheet';link.href='home-view.css';document.head.append(link);
 // in a wrapper: "hide header tools" hides the header's own buttons, and Home must stay reachable
 const slot=el('span','home-slot'),tab=button('home-tab',l10n('home.title'),()=>show()),dot=el('i','home-dot');dot.hidden=true;tab.id='openHome';tab.title=l10n('home.open');tab.append(dot);slot.append(tab);tabs.before(slot);
 const root=el('main','home-view');root.id='homeView';root.hidden=true;root.tabIndex=-1;root.setAttribute('aria-label',l10n('home.title'));document.body.append(root);
 let ready=false,loading=false,loadedAt=0,failed=false,failure='',data=null,markets=[],marketsAt=0,fresh=new Set(),setupCode='',setupMarket='',short=false; // short: the falling side is on screen
 const chosen=new Map(); // the setup a card shows when its stock has more than one
 try{data=cleanFeed(JSON.parse(read(CACHE_KEY,'null')));}catch{data=null;}
 let compassTab=null;const place=(view=root)=>{view.style.top=Math.max(0,head.getBoundingClientRect().bottom)+'px';};const placeAll=()=>{place();compassTab?.place();};new ResizeObserver(placeAll).observe(head);addEventListener('resize',placeAll);
 const behind=()=>[document.querySelector('#commandRow'),document.querySelector('#workspace')].filter(Boolean);
 function markSeen(){if(!data)return;dot.hidden=true;let old=[];try{old=JSON.parse(read(SEEN_KEY,'[]'));}catch{/* starts again */}write(SEEN_KEY,JSON.stringify([...new Set([...(Array.isArray(old)?old:[]),...allSignals(data).map(s=>s.id)])].slice(-600)));}
 function show(){compassTab?.hide();place();root.hidden=false;document.body.classList.add('home-open');for(const e of behind())e.inert=true;tab.setAttribute('aria-pressed','true');write(LAST_KEY,'home');paint();markSeen();root.focus({preventScroll:true});if(ready)void refresh();}
 function hide(){compassTab?.hide();if(root.hidden)return;closeMarks();root.hidden=true;fresh.clear();document.body.classList.remove('home-open');for(const e of behind())e.inert=false;tab.setAttribute('aria-pressed','false');write(LAST_KEY,'chart');}
 // the user's own bookmarks (window.desk, the list the chart star uses): a star on every stock card. Right-click picks the colour group
 const colorsOf=symbol=>(window.desk?.getWatch?.().items||[]).filter(i=>i.symbol===symbol).map(i=>i.color),groupLabel=c=>window.desk?.getWatch?.().names?.[c]||WATCH_NAMES[c]||c;
 function paintStar(b){const on=colorsOf(b.dataset.star),name=b.stockName;b.textContent=on.length?'★':'☆';b.classList.toggle('on',on.length>0);b.style.color=on.length&&WATCH_COLORS[on[0]]||'';b.setAttribute('aria-pressed',String(on.length>0));b.setAttribute('aria-label',l10n('home.mark',{name}));b.title=(on.length?l10n('home.markOn',{groups:on.map(groupLabel).join(', ')}):l10n('home.markAdd'));}
 async function setMark(symbol,on,color){failure='';try{if(on)await window.desk.addWatch(symbol,{interactive:false,...(color?{color}:{})});else await window.desk.removeWatch(symbol,color);}catch{/* checked below */}const now=colorsOf(symbol);if((color?now.includes(color):now.length>0)!==on){failure=l10n('home.markFailed');paint();}}
 let markMenu=null,markScroll=0;const closeMarks=()=>{markMenu?.remove();markMenu=null;};
 function openMarks(b){
  closeMarks();if(!window.desk)return;const symbol=b.dataset.star,menu=el('div','home-marks'),on=colorsOf(symbol);markMenu=menu;menu.setAttribute('role','group');menu.setAttribute('aria-label',l10n('home.mark',{name:b.stockName}));menu.append(el('b','',l10n('home.markTitle',{name:b.stockName})),el('small','',l10n('home.markMenu')));
  for(const c of window.desk.activeGroups().filter(c=>on.includes(c)||c!=='crypto'&&c!=='macro')){const row=button('',undefined,async()=>{row.disabled=true;await setMark(symbol,!colorsOf(symbol).includes(c),c);row.disabled=false;row.setAttribute('aria-pressed',String(colorsOf(symbol).includes(c)));if(row.isConnected)row.focus({preventScroll:true});}),dot=el('i');dot.style.background=WATCH_COLORS[c];row.append(dot,el('span','',groupLabel(c)));row.setAttribute('aria-pressed',String(on.includes(c)));menu.append(row);}
  menu.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();closeMarks();(b.isConnected?b:root.querySelector(`.home-star[data-star="${CSS.escape(symbol)}"]`))?.focus({preventScroll:true});}};
  markScroll=root.scrollTop;document.body.append(menu); // outside the page: new signals repaint it while the menu is open
  const at=b.getBoundingClientRect(),size=menu.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(at.right-size.width,innerWidth-size.width-8))+'px';menu.style.top=Math.max(root.getBoundingClientRect().top+4,at.bottom+4+size.height>innerHeight?at.top-size.height-4:at.bottom+4)+'px';menu.querySelector('button')?.focus({preventScroll:true});
 }
 function markStar(symbol,name){const b=button('home-star',undefined,()=>openMarks(b));b.dataset.star=symbol;b.stockName=name;b.oncontextmenu=e=>{e.preventDefault();openMarks(b);};paintStar(b);return b;}
 document.addEventListener('watch:list',()=>{if(!root.hidden)for(const b of root.querySelectorAll('.home-star'))paintStar(b);});
 document.addEventListener('pointerdown',e=>{if(markMenu&&!markMenu.contains(e.target))closeMarks();},true);root.addEventListener('scroll',()=>{if(markMenu&&Math.abs(root.scrollTop-markScroll)>4)closeMarks();});
 // every card asks first, so a stray click does not leave the home page
 function open(symbol){
  closeMarks();document.querySelector('.home-ask')?.remove();const name=lookupSymbol(symbol)?.name||symbol,d=el('dialog','home-ask'),row=el('div','home-ask-row'),go=button('home-ask-go',l10n('home.askGo'),()=>{d.close();void openChart(symbol);}),no=button('',l10n('ui.19b2d19bc141'),()=>d.close());
  d.dataset.modal='';d.setAttribute('aria-label',l10n('home.ask',{name})); // data-modal: a pop-up over the page, not a window of its own (float-windows.mjs)
  d.append(el('b','',l10n('home.ask',{name})),el('p','',l10n('home.askNote')));row.append(no,go);d.append(row);d.onclose=()=>d.remove();d.onclick=e=>{if(e.target===d)d.close();};document.body.append(d);d.showModal();go.focus();
 }
 async function openChart(symbol){
  failure='';const found=lookupSymbol(symbol);
  try{await window.openChartSymbol({symbol,...(found?.market?{market:found.market}:{})});hide();const w=window.grid?.active?.()?.widget;if(w&&w.interval()!=='1d')w.setInterval('1d');}
  catch(e){failure=e.message;paint();}
 }
 async function refresh(force=false){
  if(Date.now()-marketsAt>MARKET_MS&&!root.hidden)void loadMarkets();
  if(loading||!force&&Date.now()-loadedAt<FRESH_MS)return;loading=true;paint();
  try{
   const next=await loadFeed();let seen=null;try{seen=JSON.parse(read(SEEN_KEY,'null'));}catch{/* first run */}
   const added=Array.isArray(seen)?allSignals(next).filter(s=>s.status!=='faded'&&!seen.includes(s.id)):[];
   data=next;failed=false;loadedAt=Date.now();write(CACHE_KEY,JSON.stringify({version:1,...next}));for(const s of added)fresh.add(s.id);
   if(!root.hidden||!Array.isArray(seen))markSeen();else if(added.length)dot.hidden=false;
   if(added.length){const known=new Set([...(seen||[]),...allSignals(next).map(s=>s.id)]);write(SEEN_KEY,JSON.stringify([...known].slice(-600)));if((root.hidden||document.hidden)&&read(ALERT_KEY,'on')==='on')void window.tossDesk.notifyAlert?.({provider:'signal',alertId:'signal',symbol:added[0].symbol,interval:'signal',fingerprint:added.map(s=>s.id).join('|').slice(0,400),time:next.updatedAt,title:l10n('home.alertTitle',{n:added.length}),message:added.slice(0,4).map(s=>s.name+' '+stateName(s.code)+(s.live?' ('+l10n('home.live')+')':'')).join(', ')});}
  }catch{failed=true;loadedAt=Date.now()-FRESH_MS+20000;}finally{loading=false;paint();}
 }
 const isLive=async()=>{const s=await call('getSettings').catch(()=>({}));return STOCK.has(getMode())||!!(s.hasClientId&&s.hasClientSecret&&!s.mockMode);};
 // card charts: loaded only when a card comes near the screen, a few at a time, and kept for a while so a repaint asks for nothing
 const charts=new Map(),queue=[];let running=0;
 const near=new IntersectionObserver(list=>{for(const x of list)if(x.isIntersecting){near.unobserve(x.target);queue.push(x.target);}pump();},{root,rootMargin:'200px 0px'});
 function pump(){while(ready&&running<CHART_WORKERS&&queue.length){const box=queue.shift();if(!box.isConnected||root.hidden)continue;const {symbol}=box.signal,hit=charts.get(symbol);
   if(hit&&Date.now()<hit.until){hit.job.then(()=>drawChart(box));continue;}
   const entry={bars:null,until:Date.now()+MARKET_MS};charts.set(symbol,entry);running++;
   entry.job=(async()=>{try{if(getMode()!=='sample'){entry.all=await dailyBars(symbol,await isLive(),data?.setups||data?.news?SETUP_BARS:CHART_BARS);entry.bars=closedBars(entry.all,symbol).slice(-CHART_BARS);}}catch{/* said in the card */}if(!(entry.bars?.length>1)){entry.bars=null;entry.until=Date.now()+CHART_RETRY_MS;}entry.done=true;})();
   entry.job.then(()=>{running--;drawChart(box);pump();});}}
 function drawChart(box){if(box.setup)return drawSetup(box);const s=box.signal,bars=charts.get(s.symbol)?.bars,svg=bars&&miniCandles(bars,{level:s.invalidation,mark:bars.findIndex(b=>barDate(b,s.symbol)===s.date)});box.classList.toggle('is-empty',!svg);if(svg){box.title=l10n('home.chartHint');box.replaceChildren(svg);}else box.replaceChildren(el('span','',l10n('home.chartNone')));}
// the chart ends on the day of the list, also while that day is still trading
 function drawSetup(box){const {symbol,close,day,hint}=box.signal,bars=(charts.get(symbol)?.all||[]).filter(b=>barDate(b,symbol)<=day),svg=setupCandles(bars,bars.map(b=>barDate(b,symbol)),{...box.setup,close});box.classList.toggle('is-empty',!svg);if(svg){box.title=l10n(hint||(short?'home.shortHint':'home.setupHint'));box.replaceChildren(svg);}else box.replaceChildren(el('span','',l10n('home.chartNone')));}
 function chartBox(s,setup){const box=el('div','home-chart'),hit=charts.get(s.symbol);box.signal=s;if(setup)box.setup=setup;if(hit?.done&&Date.now()<hit.until)drawChart(box);else near.observe(box);return box;}
 async function loadMarkets(){
  if(getMode()==='sample')return;marketsAt=Date.now();const live=await isLive();
  const rows=await Promise.all(INDEXES.map(async([symbol,name])=>{try{const b=closedBars(await dailyBars(symbol,live,10),symbol),z=b.at(-1),y=b.at(-2);return z&&y?{symbol,name,date:barDate(z,symbol),close:z.close,change:(z.close/y.close-1)*100}:null;}catch{return null;}}));
  markets=rows.filter(Boolean);if(!markets.length)marketsAt=0;paint();
 }
 function card(s){
  const b=button('home-card'+(s.status==='active'?'':' is-broken'),undefined,()=>void open(s.symbol)),name=lookupSymbol(s.symbol)?.name||s.name,live=s.id.endsWith('|live');b.setAttribute('aria-label',l10n('home.openChart',{name}));b.dataset.symbol=s.symbol;
  const top=el('div','home-card-top'),who=el('div','home-card-name');who.append(el('b','',name),el('small','',s.symbol));top.append(symbolIcon(s.symbol,name,{market:s.market}),who);if(fresh.has(s.id))top.append(el('span','home-new',l10n('home.new')));if(live)top.append(el('span','home-live',l10n('home.live')));if(s.grade)top.append(el('span','home-grade',s.grade+(s.score===null?'':' '+s.score)));
  const facts=el('div','home-card-facts'),fact=(k,v,c)=>{const d=el('div');d.append(el('small','',k),el('span',c,v));facts.append(d);},move=changeOf(s);
  fact(l10n(live?'home.livePrice':'home.closeAt'),price(s.close,s.symbol));if(s.invalidation!==null)fact(l10n('home.invalid'),price(s.invalidation,s.symbol));if(move!==null&&s.lastDate>s.date)fact(l10n('home.since',{date:s.lastDate.slice(5)}),signed(move),tone(move));
  const note=language==='en'?s.note.en||s.note.ko:s.note.ko||s.note.en;b.append(top,el('strong','home-state',stateName(s.code)),chartBox(s));if(note)b.append(el('p','home-reasons',note));b.append(facts);
  if(s.status==='faded')b.append(el('p','home-note',l10n('home.liveFaded')));
 if(s.status==='broken')b.append(el('p','home-note',l10n('home.broken',{date:s.brokenDate})));
  return b;
 }
// one stock of the setup list. The card opens the chart; the buttons below switch between its setups
 function setupCard(item,group){
  const market=group.market,has=c=>item.setups.find(s=>s.code===c),s=has(setupCode)||has(chosen.get(item.symbol))||item.setups.find(x=>x.since===group.date)||item.setups[0],name=lookupSymbol(item.symbol)?.name||item.name,box=el('article','home-card home-setup');box.dataset.symbol=item.symbol;
  const main=button('home-setup-open',undefined,()=>void open(item.symbol)),top=el('div','home-card-top'),who=el('div','home-card-name'),now=el('div','home-setup-price');main.setAttribute('aria-label',l10n('home.openChart',{name}));
  who.append(el('b','',name),el('small','',item.symbol));now.append(el('b','',price(item.close,item.symbol)));if(item.change!==null)now.append(el('small',tone(item.change),signed(item.change)));top.append(symbolIcon(item.symbol,name,{market}),who);if(s.since===group.date)top.append(el('span','home-new',l10n('home.setupNew')));if(group.live)top.append(el('span','home-live',l10n('home.live')));top.append(now);
  const facts=el('div','home-card-facts'),fact=(k,v)=>{const d=el('div');d.append(el('small','',l10n(k)),el('span','',v));facts.append(d);};if(s.pivot!==null)fact('home.pivot',price(s.pivot,item.symbol));if(s.stop!==null)fact('home.invalid',price(s.stop,item.symbol));if(item.rs){fact('home.rs',String(item.rs));facts.lastChild.title=l10n('home.rsIs');}fact('home.setupSince',l10n(s.long?'home.setupBefore':'home.setupFrom',{date:s.since.slice(5)}));
  const note=language==='en'?s.note.en||s.note.ko:s.note.ko||s.note.en;main.append(top,el('strong','home-state',stateName(s.code)));if(note)main.append(el('p','home-reasons',note));main.append(chartBox({symbol:item.symbol,close:item.close,day:group.date},s),facts);box.append(main,markStar(item.symbol,name));
  if(item.setups.length>1){const nav=el('div','home-setup-tabs');nav.setAttribute('role','group');nav.setAttribute('aria-label',l10n('home.setupsOf',{name}));for(const x of item.setups){const b=button('',stateName(x.code),()=>{chosen.set(item.symbol,x.code);const next=setupCard(item,group);box.replaceWith(next);next.querySelector('.home-setup-tabs [aria-pressed=true]')?.focus({preventScroll:true});});b.setAttribute('aria-pressed',String(x===s));nav.append(b);}if(!setupCode)box.append(nav);}
  return box;
 }
 // which AI judged a list (or that none did) and who sent it. Nothing is said when the feed does not tell
 const byLine=(by,ai)=>{if(!by||ai&&!by.models.length)return [];const who=!by.operator||by.operator==='auto'?l10n('home.byAuto'):by.operator;return [el('p','home-muted home-by',ai?l10n('home.byAi',{model:by.models.map(modelName).join(', '),who}):l10n('home.byRule',{who}))];};
 const lists=()=>data[short?'shorts':'setups']||{},main=cls=>el('section','home-main'+(cls||'')+(short?' is-short':'')),K=(up,down)=>l10n(short?down:up);
 function setupSection(){
  const groups=['KR','US'].filter(m=>lists()[m]).map(m=>({market:m,...lists()[m]}));if(setupMarket&&!groups.some(g=>g.market===setupMarket))setupMarket='';
  const inMarket=groups.filter(g=>!setupMarket||g.market===setupMarket),count=c=>inMarket.reduce((n,g)=>n+g.items.filter(i=>!c||i.setups.some(s=>s.code===c)).length,0);if(setupCode&&!count(setupCode))setupCode='';
  const sec=main(),bar=el('div','home-filter');sec.append(el('h2','',K('home.setups','home.shorts')),el('p','home-muted',K('home.setupsRule','home.shortsRule')),...byLine((inMarket.length===1?inMarket[0]:groups.reduce((a,g)=>!a||g.at>a.at?g:a,null))?.by,false));bar.setAttribute('role','group');bar.setAttribute('aria-label',l10n('home.setups'));
  const chip=(key,label,n,on,run)=>{const b=button('home-chip',label,()=>{run();paint();root.querySelector(`.home-chip[data-key="${key}"]`)?.focus({preventScroll:true});});b.dataset.key=key;b.setAttribute('aria-pressed',String(on));if(n!==null)b.append(' ',el('small','',String(n)));return b;};
  if(groups.length>1){const pick=el('span','home-chips');for(const [m,k] of [['','home.all'],['KR','home.kr'],['US','home.us']])pick.append(chip('m'+m,l10n(k),null,setupMarket===m,()=>{setupMarket=m;}));bar.append(pick);}
  const kinds=el('span','home-chips');kinds.append(chip('s',l10n('home.allSetups'),count(''),!setupCode,()=>{setupCode='';}));for(const c of short?SHORTS:SETUPS)if(count(c)){const b=chip('s'+c,stateName(c),count(c),setupCode===c,()=>{setupCode=c;});b.title=l10n('home.setupIs.'+c);kinds.append(b);}bar.append(kinds);sec.append(bar);
  if(setupCode)sec.append(el('p','home-muted',l10n('home.setupIs.'+setupCode)));
  for(const g of inMarket){const items=g.items.filter(i=>!setupCode||i.setups.some(s=>s.code===setupCode));sec.append(el('h3','',l10n(g.live?'home.setupsLive':'home.setupsDay',{market:l10n(g.market==='KR'?'home.kr':'home.us'),date:g.date,time:new Date(g.at).toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit'})})));if(!items.length){sec.append(el('p','home-muted',l10n('home.setupsNone')));continue;}const list=el('div','home-cards home-setups');for(const i of items)list.append(setupCard(i,g));sec.append(list);}
  return sec;
 }
 // the experimental list: AI picked it from overseas news, the publisher's code checked it. Always apart from the setups
 const words=v=>language==='en'?v.en||v.ko:v.ko||v.en;
 function newsCard(i,theme){
  const name=lookupSymbol(i.symbol)?.name||i.name,market=isKr(i.symbol)?'KR':'US',shape=newsShapes(data,i,short),pick=(short?'risk|':'news|')+i.symbol,s=shape.list.find(x=>x.code===chosen.get(pick))||shape.list[0],box=el('article','home-card home-setup home-news-card'),main=button('home-setup-open',undefined,()=>void open(i.symbol)),top=el('div','home-card-top'),who=el('div','home-card-name'),facts=el('div','home-card-facts'),move=changeOf(i);box.dataset.symbol=i.symbol;main.setAttribute('aria-label',l10n('home.openChart',{name}));
  who.append(el('b','',name),el('small','',i.symbol));top.append(symbolIcon(i.symbol,name,{market}),who);if(i.state&&!i.risen)top.append(marked(el('span','home-flow-state is-'+i.state,l10n('home.state.'+i.state)),i.state));if(i.risen){const tag=el('span','home-live',K('home.newsRisen','home.risksFallen'));tag.title=K('home.newsRisenIs','home.risksFallenIs');top.append(tag);}if(newsItems(data,!short).some(x=>x.item.symbol===i.symbol))top.append(el('span','home-live',K('home.alsoRisk','home.alsoGood')));main.append(top);
  if(theme)main.append(el('p','home-card-theme',words(theme.title)));main.append(el('p','home-reasons',words(i.reason)));if(i.note)main.append(el('p','home-flow-note',words(i.note)));
  if(s){main.append(el('strong','home-state',stateName(s.code)));if(words(s.note))main.append(el('p','home-reasons',words(s.note)));}
  main.append(chartBox({symbol:i.symbol,close:shape.close,day:shape.day,hint:s?'':'home.newsHint'},s||{draw:{mark:i.date}}));
  const fact=(k,v,c)=>{const d=el('div');d.append(el('small','',k),el('span',c,v));facts.append(d);};fact(l10n('home.newsClose',{date:i.date.slice(5)}),price(i.close,i.symbol));if(i.state){for(const [k,v] of [['home.vs20',i.d20],['home.vs60',i.d60]])if(v!==null)fact(l10n(k),points(v),tone(v));if(i.rs){fact(l10n('home.rs'),String(i.rs));facts.lastChild.title=l10n('home.rsIs');}}else if(i.d5!==null)fact(l10n('home.newsBefore'),points(i.d5));if(move!==null&&i.lastDate>i.date)fact(l10n('home.newsSince',{date:i.lastDate.slice(5)}),signed(move),tone(move));
  if(s?.pivot)fact(l10n('home.pivot'),price(s.pivot,i.symbol));if(s?.stop)fact(l10n('home.invalid'),price(s.stop,i.symbol));main.append(facts);box.append(main,markStar(i.symbol,name));
  if(shape.list.length>1){const nav=el('div','home-setup-tabs');nav.setAttribute('role','group');nav.setAttribute('aria-label',l10n('home.setupsOf',{name}));for(const x of shape.list){const b=button('',stateName(x.code),()=>{chosen.set(pick,x.code);const next=newsCard(i,theme);box.replaceWith(next);next.querySelector('.home-setup-tabs [aria-pressed=true]')?.focus({preventScroll:true});});b.setAttribute('aria-pressed',String(x===s));nav.append(b);}box.append(nav);}
  return box;
 }
 const points=v=>(v>0?'+':'')+v.toFixed(1)+'%p',opened=new Set(); // flows whose details are open
 const bothItems=()=>newsItems(data,short).filter(({item})=>isReady(data,item,short));
 // news and chart together: the picks whose chart also shows a setup now. Not yet risen ones first
 function bothSection(){
  const sec=main(' home-news'),h=el('h2','',K('home.both','home.riskBoth')+' '),list=bothItems().sort((a,b)=>!!a.item.risen-!!b.item.risen||b.theme.at.localeCompare(a.theme.at)),cards=el('div','home-cards home-setups');h.append(el('span','home-live',l10n('home.newsLab')));sec.append(h,el('p','home-muted',K('home.bothRule','home.riskBothRule')),...byLine(data.news?.by,true));
  if(!list.length)sec.append(el('p','home-muted',K('home.bothNone','home.riskBothNone')));for(const {item,theme} of list)cards.append(newsCard(item,theme));sec.append(cards);return sec;
 }
 // one flow: what is happening now, the chain, both groups, then its stocks. The reasoning opens on demand
 function flowBox(t,time){
  const box=el('article','home-theme home-flow'),head=el('div','home-flow-head'),badge=marked(el('span','home-stage is-'+t.stage,l10n('home.stage.'+t.stage)),t.stage);badge.title=l10n('home.stageIs.'+t.stage);head.append(badge,el('h3','',words(t.title)),el('small','home-muted',l10n('home.stageIs.'+t.stage)+' · '+l10n('home.flowSince',{date:new Date(t.since).toLocaleDateString(uiLocale(),{month:'long',day:'numeric'})})));box.append(head);
  if(t.view)box.append(el('p','home-flow-view',words(t.view)));
  if(t.chain){const steps=el('ol','home-chain');steps.setAttribute('aria-label',l10n('home.chain'));for(const c of t.chain){const li=el('li',c.state?'is-'+c.state:'');li.append(el('span','',words(c)));if(c.state)li.append(marked(el('small','',l10n('home.link.'+c.state)),c.state));steps.append(li);}box.append(steps);}
  const sides=el('div','home-groups');for(const [k,label] of [['up','home.groupUp'],['down','home.groupDown']]){const g=t.groups[k];if(!g)continue;const p=el('p','');p.append(el('b','',l10n(label)),' ',l10n('home.groupIs',{n:g.n,above:g.above50,ex20:g.ex20===null?'—':points(g.ex20),ex60:g.ex60===null?'—':points(g.ex60),vol:g.vol??'—'}));sides.append(p);}box.append(sides);
  const more=el('details','home-flow-more'),src=el('p','home-muted home-sources',l10n('home.newsPicked',{time:time(t.at)}));more.open=opened.has(t.flow);more.ontoggle=()=>more.open?opened.add(t.flow):opened.delete(t.flow);for(const x of t.sources)src.append(' ',button('home-source',x.name+' ↗',()=>void window.tossDesk?.stockNewsOpen?.(x.url)));
  more.append(el('summary','',l10n('home.flowMore')),el('p','home-why',words(t.why)));for(const k of ['when','signs','doubt'])if(t[k])more.append(el('p','home-muted home-doubt',l10n('home.'+k,{text:words(t[k])})));more.append(src);box.append(more);
  const list=el('div','home-cards home-setups');for(const i of t.items)list.append(newsCard(i));box.append(list);return box;
 }
 function newsSection(){
  const n=data.news,time=v=>new Date(v).toLocaleString(uiLocale(),{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'}),sec=main(' home-news'),h=el('h2','',K('home.news','home.risks')+' '),themes=(short?n.risks:n.themes)||[];h.append(el('span','home-live',l10n('home.newsLab')));sec.append(h,el('p','home-muted',K('home.newsRule','home.risksRule')),...byLine(n.by,true));
  const s=(short?[['r5',5],['r20',20],['r60',60]]:[['d5',5],['d20',20],['d60',60]]).filter(([k])=>n.score[k]).map(([k,days])=>l10n(short?'home.risksScore':'home.newsScore',{days,n:n.score[k].n,avg:(n.score[k].avg>0?'+':'')+n.score[k].avg.toFixed(1),win:n.score[k].win}));sec.append(el('p','home-muted',s.length?s.join(' · '):l10n('home.newsNoScore')));
  if(!themes.length)sec.append(el('p','home-muted',l10n('home.newsNone',{time:time(n.at)})));
  for(const t of themes)if(t.stage)sec.append(flowBox(t,time));else{const box=el('div','home-theme'),src=el('p','home-muted home-sources',l10n('home.newsPicked',{time:time(t.at)}));for(const x of t.sources)src.append(' ',button('home-source',x.name+' ↗',()=>void window.tossDesk?.stockNewsOpen?.(x.url)));const list=el('div','home-cards home-setups');for(const i of t.items)list.append(newsCard(i));box.append(el('h3','',words(t.title)),el('p','home-why',words(t.why)));if(t.chain){const steps=el('ol','home-chain');steps.setAttribute('aria-label',l10n('home.chain'));for(const c of t.chain)steps.append(el('li','',words(c)));box.append(steps);}if(t.when)box.append(el('p','home-muted home-doubt',l10n('home.when',{text:words(t.when)})));if(t.doubt)box.append(el('p','home-muted home-doubt',l10n('home.doubt',{text:words(t.doubt)})));box.append(src,list);sec.append(box);}
  return sec;
 }
 // setups and the experimental news list never share one page: a switch at the top, setups first
 function viewSwitch(view){
  const bar=el('div','home-views');
  if(data.shorts){const pair=el('span','home-sides');for(const v of [false,true]){const b=button('home-chip',l10n(v?'home.short':'home.long'),()=>{write(SIDE_KEY,v?'short':'long');setupCode='';root.scrollTop=0;paint();root.querySelector(`.home-chip[data-key="side-${v}"]`)?.focus({preventScroll:true});});b.dataset.key='side-'+v;b.setAttribute('aria-pressed',String(v===short));pair.append(b);}bar.append(pair);}bar.setAttribute('role','group');bar.setAttribute('aria-label',l10n('home.title'));
  for(const [id,label,n] of [['news',K('home.news','home.risks'),((short?data.news?.risks:data.news?.themes)||[]).length],['both',K('home.both','home.riskBoth'),data.news?bothItems().length:0],['setups',K('home.setups','home.shorts'),Object.values(lists()).reduce((s,x)=>s+x.items.length,0)]]){if(id!=='setups'&&!data.news)continue;const b=button('home-chip',label,()=>{write(VIEW_KEY,id);root.scrollTop=0;paint();root.querySelector(`.home-chip[data-key="view-${id}"]`)?.focus({preventScroll:true});});b.dataset.key='view-'+id;b.append(' ',el('small','',String(n)));if(id!=='setups')b.append(' ',el('span','home-live',l10n('home.newsLab')));b.setAttribute('aria-pressed',String(id===view));bar.append(b);}
  return bar;
 }
 function paint(){
  if(root.hidden)return;short=!!data?.shorts&&!!data.setups&&read(SIDE_KEY,'long')==='short';near.disconnect();queue.length=0;const focused=root.contains(document.activeElement)&&document.activeElement!==root,scroll=root.scrollTop,page=el('div','home-page');
  const header=el('header','home-head'),title=el('div');title.append(el('h1','',l10n('home.title')),el('p','home-muted',l10n('home.rule')));
  const models=data?.news?.by?.models||[],who=[models.length&&l10n('home.whoAi',{model:models.map(modelName).join(', ')}),data?.setups&&l10n('home.whoRule')].filter(Boolean);if(who.length)title.append(el('p','home-who',who.join(' · ')));
  const when=data?.updatedAt?l10n('home.updated',{time:new Date(data.updatedAt).toLocaleString(uiLocale(),{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'})}):'',actions=el('div','home-actions'),status=el('span','home-status',loading&&!data?l10n('home.loading'):when);status.setAttribute('role','status');
  const again=button('home-scan',l10n('home.refresh'),()=>void refresh(true));again.disabled=loading;
  const alerts=el('label','home-alerts'),box=el('input');box.type='checkbox';box.checked=read(ALERT_KEY,'on')==='on';box.onchange=()=>write(ALERT_KEY,box.checked?'on':'off');alerts.append(box,l10n('home.alerts'));
  actions.append(status,alerts,again,button('home-charts',l10n('home.toCharts'),hide));header.append(title,actions);const notice=el('p','home-notice');notice.setAttribute('role','note');notice.append(marked(el('b','',l10n('home.noticeTitle')),'notice'),' ',l10n('home.notice'),el('span','home-times',l10n('home.times')));page.append(header);
  if(markets.length){const line=el('div','home-markets');for(const m of markets){const b=button('home-market',undefined,()=>void open(m.symbol));b.append(el('span','',m.name),el('b','',price(m.close,'')),el('i',tone(m.change),signed(m.change)));line.append(b);}
   const day=k=>markets.find(m=>isKr(m.symbol)===k)?.date,basis=[[day(true),'home.kr'],[day(false),'home.us']].filter(x=>x[0]).map(([d,k])=>l10n(k)+' '+d).join(' · ');line.append(el('span','home-basis',l10n('home.basis',{dates:basis})));page.append(line);}
  if(failure)page.append(el('p','home-error',failure));
  if(failed)page.append(el('p','home-error',l10n(data?'home.offlineCached':'home.offline')));
  const saved=read(VIEW_KEY,'news'),view=data?.news&&['news','both'].includes(saved)?saved:'setups';if((data?.news||data?.shorts)&&data.setups)page.append(viewSwitch(view));if(data?.news&&!data.setups)page.append(newsSection());
  if(data?.setups){page.append(view==='news'?newsSection():view==='both'?bothSection():setupSection(),notice,el('p','home-muted home-foot',l10n('home.disclaimer')));root.replaceChildren(page);root.scrollTop=scroll;if(focused)root.focus({preventScroll:true});return;}
  const lives=liveGroups(data);if(lives.length){const sec=el('section','home-main');sec.append(el('h2','',l10n('home.liveTitle')),el('p','home-muted',l10n('home.liveRule')));
   for(const x of lives){const list=el('div','home-cards');sec.append(el('h3','',l10n('home.liveDay',{market:l10n(x.market==='KR'?'home.kr':'home.us'),time:new Date(x.at).toLocaleString(uiLocale(),{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'})})),list);for(const s of [...x.signals].sort((a,b)=>(a.status==='faded')-(b.status==='faded')))list.append(card(s));}page.append(sec);}
  const main=el('section','home-main');main.append(el('h2','',l10n('home.signals')));
  if(data){let day='',list;if(!data.signals.length)main.append(el('p','home-muted',l10n('home.empty')));
   for(const s of data.signals){if(s.date!==day){day=s.date;main.append(el('h3','',l10n('home.day',{date:day})));list=el('div','home-cards');main.append(list);}list.append(card(s));}
  }else if(!failed)main.append(el('p','home-muted',l10n('home.loading')));
  page.append(main,notice,el('p','home-muted home-foot',l10n('home.disclaimer')));root.replaceChildren(page);root.scrollTop=scroll;if(focused)root.focus({preventScroll:true});
 }
 // the chart tabs lead back to the charts, also the one that is already active
 tabs.addEventListener('click',e=>{if(e.target.closest('.workspace-tab-open'))hide();},true);
 tab.setAttribute('aria-pressed','false');
 compassTab=createCompassTab({slot,place,behind,leave:hide,onState:v=>write(LAST_KEY,v)});window.compassTab=compassTab;
 window.openCompassTab=async o=>{compassTab.show(o?.page);return {ok:true,data:{tab:true}};}; // detached windows have no tab: they keep the separate window
 window.homeView={show,hide,refresh,get open(){return !root.hidden;},get loading(){return loading;},get data(){return data;},start(){ready=true;pump();void refresh();if(!root.hidden)void loadMarkets();setInterval(()=>void refresh(),POLL_MS);}};
 // the welcome tour points at the real chart screen, so a first run starts there
 if(read('penny.ui.setup.v1','')==='1'){if(opensHome())show();else if(startScreen()==='last'&&read(LAST_KEY,'')==='compass')compassTab.show();}
 return window.homeView;
}
export function startScreenOption(){
 const label=el('label'),select=el('select');select.id='startScreen';for(const v of STARTS){const o=el('option','',l10n('home.start.'+v));o.value=v;select.append(o);}select.value=startScreen();select.onchange=()=>write(START_KEY,select.value);
 label.append(el('span','',l10n('home.start')),' ',select);return label;
}
