import {DEFAULT_MAP,LEVERAGE_CATALOG,underlyingFor,exchangeFor,coinBase} from './leverage-catalog.mjs';
import {sanitizeDrawing} from './vendor/openalgo-charts.draw.mjs';
import {positionInfo} from './position-math.mjs';
import {t as l10n,uiLocale} from './i18n.mjs';
import {call} from './toss-feed.mjs';
import {leaf,split} from './dock-model.mjs';

const KEY='penny.leverageEtfMap.v2', PREFIX='leverage-projection-';
const ORDER_LINK_KEY='penny.leverageOrderLinked.v1';
// 4.0.11 (user): the link survives a restart. It is saved here and dropped only when the user unlinks (or a chart changes symbol).
const SESSION_KEY='penny.leverageSession.v1';
const readSaved=()=>{try{const v=JSON.parse(localStorage.getItem(SESSION_KEY)||'null');return v&&typeof v.ticker==='string'&&typeof v.fund==='string'?v:null;}catch{return null;}};
const writeSaved=v=>{try{if(v)localStorage.setItem(SESSION_KEY,JSON.stringify(v));else localStorage.removeItem(SESSION_KEY);}catch{}};
export function readOrderLinked(){try{return localStorage.getItem(ORDER_LINK_KEY)!=='false';}catch{return true;}}
export function writeOrderLinked(enabled){localStorage.setItem(ORDER_LINK_KEY,String(!!enabled));}
export function orderPanelPatch(current){const patch={};if(!current.panels?.includes('order'))patch.panels=[...(current.panels||[]),'order'];if(Array.isArray(current.panelAddable)&&!current.panelAddable.includes('order'))patch.panelAddable=[...current.panelAddable,'order'];return patch;}
export function exactBarAt(bars,time){let l=0,r=(bars?.length||0)-1;while(l<=r){const m=(l+r)>>1,t=bars[m].time;if(t===time)return bars[m];if(t<time)l=m+1;else r=m-1;}return null;}
export function transformSignalDirection(direction,fundDirection,invertedView=false){if(!['long','short'].includes(direction)||!['long','inverse'].includes(fundDirection))return null;const actual=(direction==='short')!==(fundDirection==='inverse')?'short':'long';return {actual,displayed:invertedView&&fundDirection==='inverse'?(actual==='long'?'short':'long'):actual};}
export function validateFunds(ticker,funds){if(!/^(?:[A-Z][A-Z0-9.-]{0,14}|[0-9][0-9A-Z]{5})$/.test(ticker))throw Error(l10n('lev.badTicker'));if(!Array.isArray(funds)||!funds.length||funds.length>20)throw Error(l10n('lev.fundCount'));const seen=new Set();return funds.map(f=>{const symbol=String(f?.symbol||'').toUpperCase().trim(),leverage=Number(f?.leverage),direction=f?.direction;if(!/^(?:[A-Z][A-Z0-9.-]{0,14}|[0-9][0-9A-Z]{5})$/.test(symbol)||symbol===ticker||seen.has(symbol)||!Number.isFinite(leverage)||leverage<1||leverage>5||!['long','inverse'].includes(direction))throw Error(l10n('lev.fundInvalid'));const known=LEVERAGE_CATALOG.find(row=>row.symbol===symbol);if(known&&(known.underlying!==ticker||known.leverage!==leverage||known.direction!==direction))throw Error(l10n('lev.catalogMismatch',{s:symbol}));seen.add(symbol);return {symbol,leverage,direction};});}
export function readMap(){
 const map=Object.fromEntries(Object.entries(DEFAULT_MAP).map(([ticker,rows])=>[ticker,rows.map(row=>({...row}))]));
 try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');for(const [ticker,list]of Object.entries(saved)){try{const funds=validateFunds(ticker,list);map[ticker]=funds.map(f=>({...LEVERAGE_CATALOG.find(row=>row.symbol===f.symbol),...f,underlying:ticker}));}catch{}}}catch{}
 return map;
}
export function saveMap(ticker,funds){
 const cleaned=validateFunds(ticker,funds),map=readMap();for(const f of cleaned)for(const [base,rows]of Object.entries(map))if(base!==ticker&&rows.some(row=>row.symbol===f.symbol))throw Error(l10n('lev.alreadyLinked',{s:f.symbol,b:base}));
 let saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}');}catch{}saved[ticker]=cleaned;localStorage.setItem(KEY,JSON.stringify(saved));
}

export function resetMap(ticker){let saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}');}catch{}delete saved[ticker];localStorage.setItem(KEY,JSON.stringify(saved));}
const dateFormats=Object.fromEntries([['US','America/New_York'],['KRX','Asia/Seoul']].map(([market,timeZone])=>[market,new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'})]));
const day=(time,market)=>dateFormats[market].format(new Date(time*1000));
export function trackingError(source,target,mapping){
 if(mapping.referenceKind==='crypto'){const b=target.at(-1);if(!b)return {reason:l10n('lev.noEtfBars')};const a=barAtOrBefore(source,b.time);if(!a)return {reason:l10n('lev.noCoinBars')};
  const d=day(b.time,'US'),other=target.filter(x=>day(x.time,'US')!==d).at(-1),previous=other&&barAtOrBefore(source,other.time);if(!other||!previous)return {reason:l10n('lev.noPrevBars')};
  const sr=a.close/previous.close-1,tr=b.close/other.close-1,m=(mapping.direction==='inverse'?-1:1)*mapping.leverage;return {error:(tr-m*sr)*100,source:sr*100,target:tr*100,time:b.time,approx:true};}
 const a=source.at(-1),b=target.at(-1);if(!a)return {reason:l10n('lev.noSourceBars')};if(!b)return {reason:l10n('lev.noEtfBars')};if(a.time!==b.time)return {reason:l10n('lev.timeMismatch')};
 const market=exchangeFor(mapping.symbol),d=day(a.time,market),previous=source.filter(x=>day(x.time,market)!==d).at(-1);if(!previous)return {reason:l10n('lev.noPrevBars')};
 const other=exactBarAt(target,previous.time);if(!other||![a.close,b.close,previous.close,other.close].every(x=>Number.isFinite(x)&&x>0))return {reason:l10n('lev.noPrevEtfBar')};
 const sr=a.close/previous.close-1,tr=b.close/other.close-1,m=(mapping.direction==='inverse'?-1:1)*mapping.leverage;
 return {error:(tr-m*sr)*100,source:sr*100,target:tr*100,time:a.time};
}
// 4.0.12 (user): premium to NAV (괴리율). The issuer's NAV of day D (Naver Finance) carried to now with the underlying's
// daily returns: iNAV = NAV × Π(1 + m × day return), daily-reset funds only (no referenceKind). Closes are the last
// underlying bar of each exchange day on the linked chart, so this is an estimate; no NAV or no bar of day D, no number.
export function navPremium(source,target,mapping,nav,live=null){
 if(mapping.referenceKind||!(nav?.nav>0)||!nav.date)return null;
 const a=source.at(-1),b=target.at(-1);if(!a||!b||a.time!==b.time||!(a.close>0&&b.close>0))return null;
 const market=exchangeFor(mapping.symbol),closes=[];
 for(let i=source.length-1;i>=0&&closes.length<8;i--){const d=day(source[i].time,market);if(!closes.length||closes.at(-1).d!==d)closes.push({d,c:source[i].close});}
 closes.reverse();let price=b.close,used=false;
 // 4.0.12 (user): day / pre / after-market trades are not on the chart; the live quotes (Toss) carry them. Both must be newer
 // than the last bar; the underlying's live price becomes the close of its own exchange day.
 const near=(x,y)=>x/y>0.7&&x/y<1.3;
 if(live?.S?.price>0&&live?.T?.price>0&&live.S.time>=a.time&&live.T.time>=b.time&&near(live.S.price,a.close)&&near(live.T.price,b.close)){const d=day(live.S.time,market);if(closes.at(-1).d===d)closes.at(-1).c=live.S.price;else if(d>closes.at(-1).d)closes.push({d,c:live.S.price});price=live.T.price;used=true;}
 const k=closes.findIndex(x=>x.d===nav.date);if(k<0||!closes.slice(k).every(x=>x.c>0))return null;
 const m=(mapping.direction==='inverse'?-1:1)*mapping.leverage;let f=1;for(let i=k+1;i<closes.length;i++)f*=1+m*(closes[i].c/closes[i-1].c-1);
 const inav=nav.nav*f;if(!(inav>0))return null;
 return {premium:(price/inav-1)*100,naive:(price/nav.nav-1)*100,price,inav,nav:nav.nav,date:nav.date,days:closes.length-1-k,live:used};
}
// A price threshold has no ETF price until an actual shared candle closes beyond it.
// Drawing end handles are box widths, not target/stop event timestamps.
export const leveredPrice=(etfEntry,stockEntry,level,mapping)=>{const m=(mapping.direction==='inverse'?-1:1)*mapping.leverage,p=etfEntry*(1+m*(level/stockEntry-1));return p>0?+p.toFixed(4):null;};
export function barAtOrBefore(bars,time){let l=0,r=(bars?.length||0)-1,hit=null;while(l<=r){const m=(l+r)>>1;if(bars[m].time<=time){hit=bars[m];l=m+1;}else r=m-1;}return hit;}
export function projectPosition(d,source,target,mapping,invertedView=false){
 const info=positionInfo(d);if(!info)return null;
 const entry=exactBarAt(source,d.points[0].time)||barAtOrBefore(source,d.points[0].time),etf=entry&&(exactBarAt(target,entry.time)||barAtOrBefore(target,entry.time));
 if(!entry||!etf||!(etf.close>0))return {reason:l10n('lev.noEntryBar')};
 // 4.0.11 (user): the box's own entry price is the base. That bar's close is only where the ETF close is read; the gap between the
 // two is converted with the daily leverage too, so the stop / target keep the box's percentages × leverage.
 const etfEntry=leveredPrice(etf.close,entry.close,info.entry,mapping);if(!(etfEntry>0))return {reason:l10n('lev.noEntryBar')};
 const sides=transformSignalDirection(info.direction,mapping.direction,invertedView);
 // 4.0.11 (user): stop and target always follow the stock box (its percentages × the daily leverage), so moving the box on the
 // stock chart moves the ETF box with it. Before, a level the stock had already closed through was pinned to the ETF close at
 // that bar, and that line stayed put while the box moved.
 const tp=leveredPrice(etfEntry,info.entry,info.target,mapping),sl=leveredPrice(etfEntry,info.entry,info.stop,mapping);
 return {entry:etfEntry,target:tp,stop:sl,time:d.points[0].time,...sides,estimated:true,complete:!!(tp&&sl)};
}
function setField(id,value){const e=document.getElementById(id);if(e){e.value=value??'';e.dispatchEvent(new Event('input',{bubbles:true}));}}
export function initLeverageLink(grid,{stockMode=true,status=()=>{}}={}){
 let session=null,disposed=false,opener=null,orderReady=Promise.resolve();
 const dialog=document.createElement('div');dialog.className='leverage-picker';dialog.hidden=true;dialog.setAttribute('role','menu');dialog.setAttribute('aria-label',l10n('lev.pickerAria'));document.body.append(dialog);
 function closeMenu(focus=false){dialog.hidden=true;opener?.setAttribute('aria-expanded','false');if(focus)opener?.focus({preventScroll:true});}
 function stop(keep){if(keep!==true&&!(keep instanceof Event))writeSaved(null);if(!session)return;const s=session;session=null;clearInterval(s.timer);for(const off of s.offs)off?.();s.badge.remove();s.inverse.remove();for(const w of [s.target].filter(w=>w&&!w.isDestroyed))for(const d of [...w.draw.drawings()])if(String(d.id).startsWith(PREFIX))w.draw.remove(d.id);if(!grid.isDestroyed&&!s.target.isDestroyed){grid.setLinks(s.previousLinks);for(const [id,group]of s.previousGroups)grid.setLinkGroup(id,group);s.target.series.priceScale().setOptions({inverted:s.previousInverted});}window.chromeUI?.apply();window.leverageOrderProjection=null;window.orderPositionLink?.reset();}

 function choose(anchor=document.querySelector('#leverageEtfLink')){
  if(!dialog.hidden){closeMenu();return;}
  const w=grid.active()?.widget;if(!stockMode||!['US','NASDAQ','NYSE','AMEX','NYSE ARCA','CBOE','KRX','KOSPI','KOSDAQ','KR','BINANCE','UPBIT'].includes(w?.exchange()?.toUpperCase())){status(l10n('lev.pickChart'));return;}
  const map=readMap(),own=coinBase(w.symbol().toUpperCase()),ticker=underlyingFor(own,map)||own;
  const source=grid.cells().find(c=>exchangeFor(c.widget.symbol())===exchangeFor(ticker)&&c.widget.symbol()===ticker)?.widget||w;
  dialog.replaceChildren();const funds=map[ticker]||[];
  for(const f of funds){const b=document.createElement('button');b.type='button';b.dataset.leverageFund=f.symbol;b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(session?.mapping.symbol===f.symbol));b.title=ticker+' → '+f.symbol+(f.issuer?' · '+f.issuer:'');const name=document.createElement('strong'),ratio=document.createElement('small');name.textContent=f.symbol;ratio.textContent=(f.direction==='inverse'?'−':'+')+f.leverage+'×';b.append(name,ratio);b.onclick=()=>{closeMenu();activate(source,ticker,f);};dialog.append(b);}
  // 4.0.14 (user): the options section is gone; unlinking lives here, under the funds.
  if(session){const u=document.createElement('button');u.type='button';u.className='leverage-unlink';u.setAttribute('role','menuitem');u.textContent=l10n('lev.unlink');u.onclick=()=>{closeMenu();stop();status(l10n('lev.unlinkedDone'));};dialog.append(u);}
  if(!funds.length){const empty=document.createElement('span');empty.className='leverage-empty';empty.textContent=l10n('lev.noFunds');dialog.append(empty);}
  opener=anchor||document.querySelector('#leverageEtfLink');opener?.setAttribute('aria-expanded','true');dialog.hidden=false;const r=opener?.getBoundingClientRect()||{left:16,bottom:70};dialog.style.left=Math.max(8,Math.min(innerWidth-dialog.offsetWidth-8,r.left))+'px';dialog.style.top=Math.min(innerHeight-dialog.offsetHeight-8,r.bottom+5)+'px';dialog.querySelector('button')?.focus({preventScroll:true});
 }
 const outside=e=>{if(!dialog.hidden&&!dialog.contains(e.target)&&!opener?.contains(e.target))closeMenu();};
 const keys=e=>{if(dialog.hidden)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMenu(true);return;}const rows=[...dialog.querySelectorAll('button')];if(!rows.length)return;const i=rows.indexOf(document.activeElement);let next;if(e.key==='ArrowDown')next=(i+1)%rows.length;else if(e.key==='ArrowUp')next=(i-1+rows.length)%rows.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=rows.length-1;else return;e.preventDefault();rows[next].focus();};
 document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',keys,true);
 const ui={open:choose,stop,get active(){return !!session;},get orderLinked(){return readOrderLinked();},get orderReady(){return orderReady;},setOrderLinked};window.leverageUI=ui;
 function prepareOrder(){if(!session||!readOrderLinked())return false;setField('orderSymbol',session.mapping.symbol);session.orderSignature='';refresh();return true;}
 function queueOrder(s){orderReady=showOrder(s).catch(e=>{status(l10n('lev.orderFail',{m:e.message}));});return orderReady;}
 async function setOrderLinked(enabled){writeOrderLinked(enabled);document.dispatchEvent(new CustomEvent('leverage:order-link',{detail:!!enabled}));if(!session)return;session.orderSignature='';const f=document.querySelector('#positionLink');if(f)f.checked=!!enabled;if(enabled)return queueOrder(session);}
 async function showOrder(s){
  const current=()=>!disposed&&session===s&&readOrderLinked();if(!current())return;
  const f=document.querySelector('#positionLink');if(f)f.checked=true;
  setField('orderSymbol',s.mapping.symbol);for(const id of ['orderPrice','orderStop','orderTarget','orderQty'])setField(id,'');s.orderSignature='';refresh();
  if(window.dockWorkspace){
   const response=await window.tossDesk.presentationGet();if(!current())return;if(!response.ok)throw Error(response.error?.message||l10n('lev.readFail'));
   let settings=response.data;const patch=orderPanelPatch(settings);
   if(Object.keys(patch).length){const saved=await window.tossDesk.presentationSave(patch);if(!current())return;if(!saved.ok)throw Error(saved.error?.message||l10n('lev.saveFail'));settings=saved.data;}
   window.dockWorkspace.syncPanelSettings(settings);const right=window.dockWorkspace.getState().sides.right;
   if(!right.visible||right.collapsed||right.group.active!=='order')window.dockWorkspace.show('order',right.group.id);
  }else await window.desk?.selectTab?.('order');
  if(current())prepareOrder();
 }
 // opts.cells = [stock cell, ETF cell] already on screen: link them as they are (restart), without touching the layout
 function activate(source,ticker,mapping,opts={}){
  stop(true);try{
   const previousGroups=grid.cells().map(c=>[c.id,c.linkGroup]);const previousLinks=grid.linkOptions();grid.setLinks({symbol:false,interval:false});
   let left=grid.cells().find(c=>c.widget===source),right;
   if(opts.cells){[left,right]=opts.cells;}
   else if(window.dockWorkspace){right=grid.cells().find(c=>c!==left);const state=window.dockWorkspace.getState();state.tree=split('x',leaf(['chart:'+left.id]),leaf(['chart:'+right.id]));state.floating=state.floating.filter(f=>!f.key.startsWith('chart:'));window.dockWorkspace.restore(state);}
   else{grid.setPreset('1x2');[left,right]=grid.cells();}
   if(!opts.cells){grid.setActive(left.id,{focus:false});left.widget.setSymbol(ticker,exchangeFor(ticker));}source=left.widget;
   grid.setLinkGroup(right.id,left.linkGroup);right.widget.setInterval(source.interval());if(!opts.cells)right.widget.setSymbol(mapping.symbol,exchangeFor(mapping.symbol));grid.setLinks({crosshair:true,viewport:true,symbol:false,interval:true,whenMissing:'hide'});
   const target=right.widget,previousInverted=target.series.priceScale().options.inverted;
   if(mapping.direction!=='inverse')target.series.priceScale().setOptions({inverted:false});
   const stage=target.root.querySelector('.oac-stage');
   const badge=document.createElement('div');badge.className='leverage-tracking leverage-tracking--watermark';badge.setAttribute('role','status');badge.setAttribute('aria-label',l10n('lev.badgeAria'));stage.append(badge);
   const inverse=document.createElement('button');inverse.type='button';inverse.className='leverage-invert';inverse.title=l10n('lev.invertTip');inverse.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3v14m-3-3 3 3 3-3m5 3V3m-3 3 3-3 3 3"/></svg>';stage.append(inverse);
   session={source,target,stage,previousGroups,ticker,mapping,badge,inverse,previousLinks,previousInverted,offs:[],signature:'',orderSignature:'',inverted:!!target.series.priceScale().options.inverted};const s=session;inverse.setAttribute('aria-pressed',String(s.inverted));
   inverse.onclick=()=>{s.inverted=!s.inverted;target.series.priceScale().setOptions({inverted:s.inverted});target.series.applyOptions({});inverse.setAttribute('aria-pressed',String(s.inverted));s.signature='';refresh();};
   for(const event of ['draw:add','draw:update','draw:remove','draw:restore','draw:select','drawing:change'])s.offs.push(source.chart.on(event,()=>refresh()));
   s.timer=setInterval(refresh,350);window.chromeUI?.apply();
   writeSaved({ticker,fund:mapping.symbol});
   window.leverageOrderProjection={sync:refresh,prepare:prepareOrder};if(readOrderLinked()&&!opts.cells)queueOrder(s);refresh();
   status(l10n('lev.linked',{a:ticker,b:mapping.symbol})+(readOrderLinked()?l10n('lev.orderLinkedNote'):''));
  }catch(e){stop(!!opts.cells);if(!opts.cells)status(l10n('lev.linkFail',{m:e.message}));}
 }
 function refresh(){
  const s=session;if(!s||disposed)return null;
  if(grid.isDestroyed||s.source.isDestroyed||s.target.isDestroyed){stop(true);return null;}
  if(s.source.symbol()!==s.ticker||s.target.symbol()!==s.mapping.symbol){stop();status(l10n('lev.unlinked'));return null;}
  s.inverted=!!s.target.series.priceScale().options.inverted;s.inverse.setAttribute('aria-pressed',String(s.inverted));
  const a=s.source.series.getData(),b=s.target.series.getData(),metric=trackingError(a,b,s.mapping);
  if(!s.mapping.referenceKind&&!(Date.now()-(s.navAt||0)<30*60000)){s.navAt=Date.now();const sym=s.mapping.symbol;call('etfNav',{symbol:sym}).then(v=>{if(session===s&&s.mapping.symbol===sym)s.nav=v;},()=>{if(session===s)s.nav=null;});}
  if(document.querySelector('#mode')?.value!=='toss')s.live=null;
  else if(!s.mapping.referenceKind&&!(Date.now()-(s.liveAt||0)<5000)){s.liveAt=Date.now();const want=[s.ticker,s.mapping.symbol];call('getQuotes',{symbols:want}).then(r=>{if(session!==s)return;
   const pick=x=>{const q=(Array.isArray(r)?r:[]).find(v=>v.symbol===x),p=Number(q?.lastPrice??q?.price),t=typeof q?.timestamp==='number'?(q.timestamp>1e12?q.timestamp/1000:q.timestamp):Date.parse(q?.timestamp||q?.time)/1000;return p>0&&Number.isFinite(t)?{price:p,time:t}:null;};
   s.live={S:pick(want[0]),T:pick(want[1])};},()=>{});}
  const prem=navPremium(a,b,s.mapping,s.nav,s.live);
  s.badge.title=`${s.ticker} → ${s.mapping.symbol} ${s.mapping.direction==='inverse'?'−':'+'}${s.mapping.leverage}× | ${l10n('lev.dayErr')} ${metric.reason||((metric.error>=0?'+':'')+metric.error.toFixed(3)+'%p')} | ${l10n('lev.basis',{i:s.source.interval()})} · ${metric.time?new Date(metric.time*1000).toLocaleString(uiLocale()):''}${l10n('lev.notCompound')}${s.mapping.referenceKind?l10n('lev.refNote',{t:s.ticker}):''}`;
  if(s.mapping.referenceKind==='crypto')s.badge.title+=' | '+l10n('lev.cryptoNote');
  if(!s.mapping.referenceKind)s.badge.title+=' | '+(prem?l10n('lev.premiumTip',{p:(prem.naive>=0?'+':'')+prem.naive.toFixed(2)+'%',r:(prem.premium>=0?'+':'')+prem.premium.toFixed(2)+'%',t:+prem.price.toFixed(4),nav:+prem.nav.toFixed(4),d:prem.date,i:+prem.inav.toFixed(4),n:(s.mapping.direction==='inverse'?'-':'')+s.mapping.leverage})+(prem.live?l10n('lev.premiumLive'):''):l10n('lev.premiumNone'));
  s.badge.textContent=(s.mapping.referenceKind==='etf'||s.mapping.referenceKind==='futures'?l10n('lev.badgeRef')+' ':s.mapping.referenceKind==='crypto'?l10n('lev.badgeCrypto')+' ':l10n('lev.dayErr')+' ')+(metric.reason?'— · '+metric.reason:((metric.error>=0?'+':'')+metric.error.toFixed(3)+'%p'));
  // 4.0.12 (user): daily-reset funds show the premium only (the day tracking error said little). No NAV, no badge.
  if(!s.mapping.referenceKind){const pc=v=>(v>=0?'+':'')+v.toFixed(2)+'%';
   s.badge.textContent=prem?l10n('lev.premium')+' '+pc(prem.naive)+' · '+l10n('lev.premiumReal')+' '+pc(prem.premium):'';s.badge.hidden=!prem;
   s.badge.title=`${s.ticker} → ${s.mapping.symbol} ${s.mapping.direction==='inverse'?'−':'+'}${s.mapping.leverage}× | `+(prem?l10n('lev.premiumTip',{p:pc(prem.naive),r:pc(prem.premium),t:+prem.price.toFixed(4),nav:+prem.nav.toFixed(4),d:prem.date,i:+prem.inav.toFixed(4),n:(s.mapping.direction==='inverse'?'-':'')+s.mapping.leverage})+(prem.live?l10n('lev.premiumLive'):''):l10n('lev.premiumNone'));}
  s.inverse.hidden=s.mapping.direction!=='inverse';s.inverse.title=l10n('lev.invertTitle',{s:s.inverted?'ON':'OFF'});
  s.inverse.setAttribute('aria-label',l10n('lev.invertAria',{s:s.inverted?l10n('lev.on'):l10n('lev.off')}));
  positionLabels(s);
  const all=s.source.draw.drawings().filter(d=>['long-position','short-position'].includes(d.tool));
  const selection=new Set(s.source.draw.selection?.()||[]),selected=all.find(d=>selection.has(d.id))||all.at(-1);
  const projections=all.map(d=>({d,p:projectPosition(d,a,b,s.mapping,s.inverted)}));
  const sig=JSON.stringify(projections);
  if(sig!==s.signature){s.signature=sig;for(const d of [...s.target.draw.drawings()])if(String(d.id).startsWith(PREFIX))s.target.draw.remove(d.id);
   for(const {d,p} of projections){if(!p||p.reason)continue;let drawing;
    if(p.complete)drawing={tool:p.actual==='long'?'long-position':'short-position',points:[{time:p.time,price:p.entry},{time:d.points[1].time,price:p.target},{time:d.points[2]?.time||d.points[1].time,price:p.stop}],style:{...d.style},paneIndex:0};
    else drawing={tool:'text',points:[{time:p.time,price:p.entry}],text:{value:l10n('lev.drawText',{d:p.displayed.toUpperCase(),a:p.actual.toUpperCase(),e:p.entry,tp:p.target??l10n('lev.pending'),sl:p.stop??l10n('lev.pending')}),color:'#ffb18e',fontSize:12},paneIndex:0};
    const safe=sanitizeDrawing(drawing);if(safe)s.target.draw.add({...safe,id:PREFIX+d.id});
   }
  }
  {const keep=new Set(projections.filter(x=>x.p&&!x.p.reason).map(x=>PREFIX+x.d.id));for(const d of [...s.target.draw.drawings()])if(String(d.id).startsWith(PREFIX)&&!keep.has(String(d.id)))s.target.draw.remove(d.id);}
  const p=projections.find(x=>x.d===selected)?.p;
  const orderSig=JSON.stringify([selected?.id,p]);
  if(readOrderLinked()&&document.querySelector('#positionLink')?.checked&&orderSig!==s.orderSignature){s.orderSignature=orderSig;
   if(selected){setField('orderSymbol',s.mapping.symbol);setField('orderSide',p?.actual==='short'?'SELL':'BUY');setField('orderType','LIMIT');const r4=v=>Number.isFinite(v)?+v.toFixed(4):v;setField('orderPrice',r4(p?.entry));setField('orderStop',r4(p?.stop));setField('orderTarget',r4(p?.target));const info=p?.complete?positionInfo({tool:p.actual==='long'?'long-position':'short-position',points:[{price:p.entry},{price:p.target},{price:p.stop}],style:selected.style},s.mapping.symbol):null;if(info?.qty)setField('orderQty',info.qty);}
   else if(s.hadPosition){for(const id of ['orderPrice','orderStop','orderTarget','orderQty'])setField(id,'');}
   s.hadPosition=!!selected;const msg=document.querySelector('#orderPullMsg');if(msg)msg.textContent=selected?(p?.reason||l10n('lev.pullMsg',{s:s.mapping.symbol,d:p?.displayed?.toUpperCase(),a:p?.actual?.toUpperCase(),note:p?.estimated?l10n('lev.pullEst',{n:s.mapping.leverage}):l10n('lev.pullFinal')})):l10n('lev.pullDraw');
  }
  return p;
 }
 window.addEventListener('beforeunload',stop);
 // 4.0.11 (user): after a restart (or a tab switch) the saved link comes back on the two charts that still show the stock and its
 // ETF, with the layout as it is. ETF boxes left from a link that is not running (saved with the chart) are removed: they no longer
 // follow the stock box.
 function upkeep(){
  if(disposed||grid.isDestroyed||!dialog.isConnected)return;
  const saved=!session&&readSaved();
  if(saved&&stockMode&&window.ready!==false){const cells=grid.cells(),left=cells.find(c=>c.widget?.symbol?.()===saved.ticker),right=cells.find(c=>c!==left&&c.widget?.symbol?.()===saved.fund);
   const mapping=(readMap()[saved.ticker]||[]).find(f=>f.symbol===saved.fund);
   if(left&&right&&mapping&&left.widget.series.getData().length&&right.widget.series.getData().length)activate(left.widget,saved.ticker,mapping,{cells:[left,right]});}
  for(const c of grid.cells()){const w=c.widget;if(!w||w.isDestroyed||(session&&w===session.target))continue;
   for(const d of [...(w.draw?.drawings?.()||[])])if(String(d.id).startsWith(PREFIX))w.draw.remove(d.id);}
 }
 const upkeepTimer=setInterval(()=>{try{upkeep();}catch{}},1000);

 return ()=>{disposed=true;clearInterval(upkeepTimer);stop(true);window.removeEventListener('beforeunload',stop);dialog.remove();document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',keys,true);if(window.leverageUI===ui)delete window.leverageUI;};
}

function positionLabels(s){
 const chart=s.target.chart,pi=chart.primaryPaneIndex(),pane=chart.panes()[pi]?.element;
 if(!pane)return;
 const pr=pane.getBoundingClientRect(),sr=s.stage.getBoundingClientRect();
 const leftAxis=chart._leftAxisWidth||0,rightAxis=chart._rightAxisWidth||56;
 const x=pr.left-sr.left+leftAxis,y=pr.top-sr.top,W=pr.width-leftAxis-rightAxis,H=pr.height;
 if(!(W>0&&H>0))return;
 const bounds=chart._legendStack?._indicatorLegendToggle?._bounds;
 const fallback={x:8,y:6,width:100,height:24};const toggle=bounds||fallback;
 const rowTop=y+toggle.y+Math.max(0,(toggle.height-20)/2),afterToggle=x+toggle.x+toggle.width+4;
 Object.assign(s.inverse.style,{left:afterToggle+'px',top:rowTop+'px'});
 // 4.0.11 (user): the badge covered the candles in the middle of the chart. It is one short line on the legend row now.
 Object.assign(s.badge.style,{left:(afterToggle+(s.inverse.hidden?0:26))+'px',top:rowTop+'px',width:'auto',maxWidth:Math.max(80,W-(afterToggle-x)-40)+'px',height:'20px',lineHeight:'18px',padding:'0 7px',fontSize:'11px',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',textAlign:'left'});
}
