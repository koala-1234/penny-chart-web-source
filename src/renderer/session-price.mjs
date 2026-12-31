import {t as l10n} from './i18n.mjs';
import {marketClock,regularSession,isKorea} from './market-session.mjs';
import {SessionShade,isIntraday,barSeconds} from './session-shade.mjs';
// 3.3.31: outside regular hours the chart header (status line) also shows "정규장 대비 +2.30%" — the live price against the last
// regular-session close — next to the bar's own change. With 비정규장 포함 on, intraday US stock charts tint the extended-hours
// bars' background (session-shade.mjs). Both follow the same option as the axis labels.
// 3.2.15 정규장 / 시간외 가격 구분: outside regular hours a chart's last price is a pre-market / after-hours / day-market trade, which
// the price axis showed exactly like a regular price. Now the axis shows both:
//   · the last regular-session close — its own dotted line and axis label (green / red by its change), from the same verified source
//     the watch list uses (previous-close.cjs lastSession: Yahoo regularMarketPrice for US, Naver / KRX close for Korea). Not known →
//     not drawn (no guessing).
//   · the live price in orange (the engine's own last-price line and label, recoloured through the chart theme so its bar
//     countdown stays) with a "프리" / "애프터" / "데이" / "시간외" tag left of the label (phase from the market clock).
// Nothing changes during regular hours, for crypto / macro charts, or when the live price equals the regular close.
// 옵션 › 차트 › "정규장·시간외 가격 구분" turns it off.
const KEY='desktop.chart.sessionPrice.v1';
const enabled=()=>{try{return localStorage.getItem(KEY)!=='0';}catch{return true;}};
const EXT='#ff9800',UP='#26a69a',DOWN='#ef5350';
const stock=s=>/^[A-Z][A-Z0-9.\-]{0,9}$/.test(s)&&!/USDT$/.test(s)||/^\d[0-9A-Z]{5}$/.test(s);
function phase(sym,now=Date.now()/1000){
 const ses=regularSession(now,sym);if(ses&&now>=ses.start&&now<ses.end)return null;
 const c=marketClock(now,sym),h=c.seconds/3600,weekend=c.weekday===0||c.weekday===6;if(weekend||!ses)return 'ext';
 if(c.market==='KR')return h>=8&&h<9?'pre':h>=15.5&&h<20?'after':'ext';
 return h>=4&&h<9.5?'pre':h>=16&&h<20?'after':'night';
}
const regular=new Map();   // symbol → {price, previousClose, at}
let asking=false;
async function ask(symbols){
 if(asking||!symbols.length||!window.tossDesk?.lastSession)return;asking=true;
 try{const r=await window.tossDesk.lastSession({items:symbols});const got=new Set();
  if(r?.ok)for(const v of r.data||[]){got.add(v.symbol);regular.set(v.symbol,v.price>0?{price:v.price,previousClose:v.previousClose,day:v.day||'',at:Date.now()}:{price:null,...regular.get(v.symbol),at:Date.now()});}
  for(const s of symbols)if(!got.has(s))regular.set(s,{price:null,at:Date.now()});
  queueMicrotask(tick);   // shown as soon as it is known, not up to 1.5 s later (every symbol asked for has an entry now, so this ends here)
 }catch{/* offline: ask again next round */}finally{asking=false;}
}
// a difference the price format does not show (343.7600001 against 343.76) is no change: "데이마켓 +0.00 (+0.00%)" and a second line at the same price
const samePrice=(sym,a,b)=>Math.abs(a-b)<(isKorea(sym)?.5:b<1?.00005:.005);
function axisLabel(ctx,t,y,text,bg,fg){
 const r=t.dpr,h=18*r,x=Math.round((t.priceAxisOffset??t.plotWidth)*r)+1,w=Math.round(t.priceAxisWidth*r)-1;
 ctx.fillStyle=bg;ctx.fillRect(x,y-h/2,w,h);ctx.fillStyle=fg;ctx.textAlign='left';ctx.fillText(text,x+6*r,y);
}
function dotted(ctx,t,y,color){const r=t.dpr;ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,r);ctx.setLineDash([r,3*r]);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(t.plotWidth*r,y);ctx.stroke();ctx.setLineDash([]);}
class SessionPrice{
 constructor(){this.state=null;this.host=null;}
 attached(h){this.host=h;}detached(){this.host=null;}zOrder(){return 'top';}autoscaleInfo(){return null;}
 set(s){const a=JSON.stringify(s),b=JSON.stringify(this.state);if(a===b)return;this.state=s;this.host?.requestUpdate?.();}
 draw(ctx,t){
  const s=this.state;if(!s||t.priceAxisSide!=='right'||!(t.priceAxisWidth>0))return;const r=t.dpr,H=t.plotHeight*r;
  ctx.save();ctx.font=`500 ${11*r}px system-ui, sans-serif`;ctx.textBaseline='middle';
  const yl=Math.round(t.priceScale.priceToY(s.live)*r)+.5;
  if(s.reg>0){const y=Math.round(t.priceScale.priceToY(s.reg)*r)+.5,c=s.up?UP:DOWN;
   // kept clear of the live label (two lines tall when the bar countdown shows)
   if(y>=0&&y<=H){const gap=24*r;dotted(ctx,t,y,c);axisLabel(ctx,t,Math.abs(y-yl)<gap?yl+(y>yl?1:-1)*gap:y,s.usd?s.reg.toFixed(s.reg<1?4:2):t.priceScale.format(s.reg),c,'#fff');}}
  if(yl>=0&&yl<=H){const tag=l10n('sessionPrice.'+s.phase),pad=5*r,bw=ctx.measureText(tag).width+pad*2,bh=18*r,x=Math.round((t.priceAxisOffset??t.plotWidth)*r)-bw-2*r;
   ctx.fillStyle=EXT;ctx.fillRect(x,yl-bh/2,bw,bh);ctx.fillStyle='#fff';ctx.textAlign='left';ctx.fillText(tag,x+pad,yl);}
  ctx.restore();
 }
}
const prims=new WeakMap(),themed=new WeakMap();
// the engine paints its last-price line and label in theme.lastPriceUp / Down / Text
function recolor(c,on){
 let th;try{th=c.theme?.();}catch{return;}if(!th)return;
 if(on){if(th.lastPriceUp===EXT&&th.lastPriceDown===EXT)return;themed.set(c,{lastPriceUp:th.lastPriceUp,lastPriceDown:th.lastPriceDown,lastPriceText:th.lastPriceText});c.setTheme({...th,lastPriceUp:EXT,lastPriceDown:EXT,lastPriceText:'#ffffff'});}
 else{const was=themed.get(c);if(!was)return;themed.delete(c);if(th.lastPriceUp===EXT)c.setTheme({...th,...was});}   // a theme set meanwhile is left alone
}
// 3.3.31 header day change, as a broker app shows it: "전일 대비 +3.91 (+0.59%)" in regular hours (against the previous close),
// "프리마켓 +0.05 (+1.80%)" / 애프터마켓 / 데이마켓 / 시간외 outside them (against the last regular close). Shown for every US / Korean stock
// chart, whatever the axis option; the base comes from the same verified source as the axis label, so an unknown base shows nothing.
const exchangeDay=(sym,now=Date.now())=>new Intl.DateTimeFormat('en-CA',{timeZone:isKorea(sym)?'Asia/Seoul':'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
export function formatChange(live,base,korea=false){
 if(!(live>0)||!(base>0))return null;const amt=live-base,pct=(live/base-1)*100,dir=Math.abs(amt)<1e-9?0:amt>0?1:-1,sign=dir>0?'+':dir<0?'-':'';
 const a=Math.abs(amt),num=korea?Math.round(a).toLocaleString('en-US'):a.toFixed(base<1?4:2);
 return {pct,amt,dir,text:sign+num+' ('+sign+Math.abs(pct).toFixed(2)+'%)'};
}
// which base and label: ph = phase() (null in regular hours), reg = lastSession {price, previousClose, day}
export function dayChange(sym,live,ph,reg,now=Date.now()){
 if(!(live>0)||!(reg?.price>0))return null;const korea=isKorea(sym);
 if(ph&&!samePrice(sym,live,reg.price)){const c=formatChange(live,reg.price,korea);return c&&{...c,label:'sessionPrice.hdr.'+ph,tip:'sessionPrice.vsRegularTip'};}
 // regular hours: lastSession is cached a few minutes, so right after the open it can still describe yesterday (its price then is the previous close)
 const base=!ph&&reg.day&&reg.day!==exchangeDay(sym,now)?reg.price:reg.previousClose;
 const c=formatChange(live,base,korea);return c&&{...c,label:'sessionPrice.vsPrev',tip:'sessionPrice.vsPrevTip'};
}
// "+2.30%" vs the regular close; null when either price is missing
export function regularChange(live,regularClose){if(!(live>0)||!(regularClose>0))return null;const pct=(live/regularClose-1)*100;return {pct,text:(pct>0?'+':pct<0?'-':'')+Math.abs(pct).toFixed(2)+'%',dir:pct>0?1:pct<0?-1:0};}
// The engine's own field (the bar's close against its open) had no name: next to "전일 대비 +1.01%" a flat last bar read as a day change of
// 0.00%. It is named, and terminal.css leaves it out while it is zero and the day change shows.
// While the day change is still on its way (.is-daywait: the first seconds after a start or a change of symbol) a zero is left out as well:
// alone, "봉 0.00 (0.00%)" read as the day change there. No day change to come (coins, macro, not known): it shows.
// "-0.00 (-0.00%)" (a difference below the shown digits) is zero too: is-nil follows the text, which also changes with the crosshair.
const nilWatched=new WeakSet();
function nameBarChange(line){
 const f=line?.querySelector('.oac-statusline__chg'),i=f?.querySelector('i');if(!i)return;const text=l10n('sessionPrice.bar');
 if(i.textContent!==text)i.textContent=text;f.title=l10n('sessionPrice.barTip');f.classList.add('is-named');
 if(!nilWatched.has(f)){nilWatched.add(f);const value=f.querySelector('b'),nil=()=>f.classList.toggle('is-nil',!/[1-9]/.test(value.textContent));new MutationObserver(nil).observe(value,{childList:true,characterData:true,subtree:true});nil();}
}
function headerField(w,change,waiting=false){
 const line=(w.root||w.element)?.querySelector?.('.oac-statusline');let f=line?.querySelector('.penny-regchg');nameBarChange(line);line?.classList.toggle('is-daywait',waiting&&!change);
 if(!change){if(f)f.hidden=true;return;}if(!line)return;
 if(!f){const doc=line.ownerDocument;f=doc.createElement('span');f.className='oac-statusline__field penny-regchg';f.append(doc.createElement('i'),doc.createElement('b'));
  // right after the close: in a narrow pane the fields past it (bar change, volume) are the ones that get cut off
  const close=line.querySelector('.oac-statusline__c');close?close.after(f):line.append(f);}
 const [i,b]=f.children,label=l10n(change.label);if(i.textContent!==label)i.textContent=label;if(b.textContent!==change.text)b.textContent=change.text;
 f.title=l10n(change.tip);f.classList.toggle('is-up',change.dir>0);f.classList.toggle('is-down',change.dir<0);f.hidden=false;
}
// Another symbol: its header must not carry the previous one's day change until the next tick. The change comes back with the first candles.
const watched=new WeakMap(),hasDay=w=>w.exchange?.()!=='MACRO'&&stock(String(w.symbol?.()||'').toUpperCase());
function follow(w){
 if(watched.has(w)||!w.on)return;const s={waiting:false};watched.set(w,s);
 w.on('symbol',()=>{s.waiting=true;headerField(w,null,hasDay(w));prims.get(w)?.set(null);queueMicrotask(tick);});
 w.on('data',()=>{if(s.waiting&&w.series?.getData?.().length){s.waiting=false;queueMicrotask(tick);}});
}
const shades=new WeakMap();
function shade(w,sym,on){
 let s=shades.get(w);const interval=String(w.interval?.()||''),mode=window.sessionView?.getMode?.()||'all';
 const want=on&&mode!=='regular'&&w.exchange?.()!=='MACRO'&&stock(sym)&&!isKorea(sym)&&isIntraday(interval);
 if(!want){s?.set(null);return;}
 if(!s){s=new SessionShade();w.chart.addPrimitive(s);shades.set(w,s);}
 s.set({symbol:sym,seconds:barSeconds(interval)});
}
function tick(){
 const on=enabled(),want=[];
 for(const c of window.grid?.cells?.()||[]){const w=c.widget;if(!w?.chart?.addPrimitive||w.isDestroyed)continue;follow(w);
  const sym=String(w.symbol?.()||'').toUpperCase(),isStock=w.exchange?.()!=='MACRO'&&stock(sym),sp=isStock?phase(sym):null,ph=on?sp:null;let p=prims.get(w);
  try{shade(w,sym,on);}catch(e){console.warn('session shade',e?.message);}
  const reg=isStock?regular.get(sym):null;if(isStock&&(!reg||Date.now()-reg.at>3*60e3))want.push(sym);
  const live=Number(w.series?.getData?.().at(-1)?.close);
  headerField(w,isStock?dayChange(sym,live,sp,reg):null,isStock&&(!reg||!(live>0)));
  if(!ph||!(live>0)){p?.set(null);recolor(w.chart,false);continue;}
  const same=reg?.price>0&&samePrice(sym,live,reg.price);
  recolor(w.chart,!same);
  if(!p){if(same)continue;p=new SessionPrice();w.chart.addPrimitive(p);prims.set(w,p);}
  p.set(same?null:{live,phase:ph,usd:!isKorea(sym),reg:reg?.price||0,up:!(reg?.previousClose>0)||reg.price>=reg.previousClose});
 }
 if(want.length)void ask([...new Set(want)].slice(0,100));
}
export function initSessionPrice(){setInterval(tick,1500);tick();window.sessionPrice={tick,forget:()=>regular.clear(),diag:w=>({regular:regular.get(String(w.symbol?.()||'').toUpperCase())?.price??null,live:Number(w.series?.getData?.().at(-1)?.close)||null,shade:shades.get(w)?.state||null,runs:shades.get(w)?.runs||[],header:(w.root||w.element)?.querySelector?.('.penny-regchg:not([hidden])')?.textContent||''})};}
// 옵션 › 차트: on / off
export function sessionPriceOption(panel){
 if(!panel||panel.querySelector('#sessionPriceOption'))return;
 const doc=panel.ownerDocument,mk=(t,c)=>{const e=doc.createElement(t);if(c)e.className=c;return e;};
 const sec=mk('section','op-sec'),h=mk('h3'),row=mk('div','op-row'),label=mk('span','op-label'),ctrl=mk('div','op-ctrl'),chk=mk('label','check op-check'),box=mk('input'),hint=mk('p','hint');
 h.textContent=l10n('sessionPrice.optTitle');label.textContent=l10n('sessionPrice.optLabel');box.type='checkbox';box.id='sessionPriceOption';box.checked=enabled();
 box.onchange=()=>{try{localStorage.setItem(KEY,box.checked?'1':'0');}catch{}tick();};
 chk.append(box,l10n('sessionPrice.optCheck'));ctrl.append(chk);row.append(label,ctrl);hint.textContent=l10n('sessionPrice.optHint');sec.append(h,row,hint);panel.append(sec);
}
