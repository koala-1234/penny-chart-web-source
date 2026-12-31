import {t as l10n} from './i18n.mjs';
// 3.2.15 매매 표시: your filled buys / sells drawn on the candle they happened on — a big "B" / "S" with a line through it at the
// filled price (3.2.16). (Replaces the 3.2.14 average-price line.)
//   · fills come from the Toss account's closed orders (every linked Toss account, all pages; read again every 10 minutes)
//   · clicking a mark opens 계좌 › 주문내역 on that order
//   · one switch, three places: the top bar icon, the 계좌 tab header and 옵션 › 차트 (event "penny:tradeMarks")
import {tradeMarksOn,saveTradeMarks,tradeMarkStyle,setTradeMarkStyle,paperMarksOn} from './trade-mark-settings.mjs';
import {TradeMarkerPrimitive} from './trade-marker-primitive.mjs';
export {tradeMarksOn};
export function setTradeMarks(on){saveTradeMarks(on);paint(true);if(on&&!fills.length)void load();}
const norm=s=>String(s||'').trim().toUpperCase().replace(/^A(\d{6})$/,'$1').replace(/^[A-Z]+:/,'');
const BUY='#2f8cff',SELL='#ff9800';

let fills=[];
// 4.0.14: fills of the paper account (모의투자, paper-trading.mjs), marked like the Toss ones; a click opens the order tab
let paperFills=[];
export function setPaperFills(list){const next=(list||[]).map(f=>({key:'paper-'+f.id,accountSeq:'PAPER',orderId:f.orderId,symbol:norm(f.symbol),side:f.side==='SELL'?'sell':'buy',price:f.price,qty:f.qty,time:Math.floor(f.at/1000),paper:true}));
 if(next.length===paperFills.length&&next.at(-1)?.key===paperFills.at(-1)?.key)return;paperFills=next;paint(true);}   // {key, accountSeq, orderId, symbol, side:'buy'|'sell', price, qty, time (seconds)}
// last bar starting at or before the fill time (so a fill during a daily candle lands on that candle, not the next one)
function barAt(layer,sec){const n=layer.length;if(!n)return;let lo=0,hi=n-1;if(!(layer.indexToTime(0)<=sec))return;
 while(lo<hi){const m=lo+hi+1>>1,t=layer.indexToTime(m);if(t!==undefined&&t<=sec)lo=m;else hi=m-1;}return lo;}
class Marks extends TradeMarkerPrimitive{
 constructor(){super({prefix:'trademark:',style:tradeMarkStyle,groups:t=>this.list.flatMap(f=>{const i=barAt(t.dataLayer,f.time);return i===undefined?[]:[{key:f.key,time:t.dataLayer.indexToTime(i),bar:this.getBars?.().find(b=>b.time===t.dataLayer.indexToTime(i)),price:f.price,side:f.side.toUpperCase(),paper:!!f.paper,records:[{id:f.key}]}];})});this.list=[];}
 set(list,getBars){this.list=list;this.getBars=getBars;this.refresh();}
}
const marks=new WeakMap(),painted=new WeakMap();
function paint(force){
 const on=tradeMarksOn();
 for(const c of window.grid?.cells?.()||[]){const w=c.widget;if(!w?.chart?.addPrimitive||w.isDestroyed)continue;
  const sym=norm(w.symbol?.()),list=on&&w.exchange?.()!=='MACRO'?fills.concat(paperMarksOn()?paperFills:[]).filter(f=>f.symbol===sym&&!(window.tradeJournal?.rows?.()||[]).some(r=>!r.superseded&&!r.demo&&r.orderId===f.orderId&&norm(r.symbol)===sym&&r.side.toLowerCase()===f.side)):[];
  let m=marks.get(w);
  if(!m){if(!list.length)continue;m=new Marks();w.chart.addPrimitive(m);marks.set(w,m);
   try{w.chart.on('click',e=>{const id=String(e?.id||'');if(!id.startsWith('trademark:'))return;const f=fills.concat(paperFills).find(f=>f.key===id.slice(10));if(f?.paper)void window.desk?.selectTab?.('order');else if(f)void window.accountPanel?.showOrder?.({accountSeq:f.accountSeq,orderId:f.orderId});});}catch{/* older engine */}}
  const sig=sym+'|'+list.length+'|'+(list.at(-1)?.key||'');if(!force&&painted.get(w)===sig)continue;painted.set(w,sig);m.set(list,()=>w.series.getData());
 }
}
let loading=false,lastLoad=0;
async function load(){
 if(loading||!tradeMarksOn()||!window.tossDesk?.getAccounts)return;loading=true;
 try{const a=await window.tossDesk.getAccounts();if(!a?.ok)return;const out=[];
  for(const row of a.data||[]){const seq=String(row.accountSeq),snap=window.accountPanel?.snapshot?.();
   let d=snap&&String(snap.accountSeq)===seq?snap.sections?.closedOrders?.data:null;
   if(!d){const r=await window.tossDesk.getAccountOverview({accountSeq:seq});if(!r?.ok)continue;d=r.data?.sections?.closedOrders?.data;}
   const orders=[...(d?.orders||[])];let cur=d?.nextCursor,pages=0;
   while(cur&&pages++<20){const r=await window.tossDesk.getAccountOverview({accountSeq:seq,section:'closedOrders',cursor:cur});if(!r?.ok)break;orders.push(...(r.data?.data?.orders||[]));cur=r.data?.data?.nextCursor;}
   for(const o of orders){const ex=o.execution,qty=Number(ex?.filledQuantity),price=Number(ex?.averageFilledPrice),ms=Date.parse(ex?.filledAt||o.orderedAt||'');
    if(!(qty>0)||!(price>0)||!Number.isFinite(ms)||!o.orderId)continue;
    out.push({key:seq+'-'+o.orderId,accountSeq:seq,orderId:o.orderId,symbol:norm(o.symbol),side:o.side==='SELL'?'sell':'buy',price,qty,time:Math.floor(ms/1000)});}
  }
  fills=out.sort((x,y)=>x.time-y.time);lastLoad=Date.now();paint(true);
 }catch{/* no Toss key or offline: nothing to draw */}finally{loading=false;}
}
// the same on/off switch the 판정 tab uses, here in the 계좌 tab header
function accountSwitch(){
 const head=document.querySelector('#accountTab .ai-head');if(!head||head.querySelector('.tm-switch'))return;
 const b=document.createElement('button');b.type='button';b.className='tm-switch';b.append(document.createElement('i'),Object.assign(document.createElement('span'),{textContent:l10n('tradeMarks.label')}));
 const sync=()=>{const on=tradeMarksOn();b.setAttribute('aria-pressed',String(on));b.title=on?l10n('tradeMarks.hide'):l10n('tradeMarks.show');};
 b.onclick=()=>setTradeMarks(!tradeMarksOn());addEventListener('penny:tradeMarks',sync);sync();
 head.insertBefore(b,head.querySelector('#refreshAccount'));
}
export function initTradeMarks(){
 window.tradeMarks={get visible(){return tradeMarksOn();},setVisible:setTradeMarks,toggleVisible:()=>setTradeMarks(!tradeMarksOn()),get style(){return tradeMarkStyle();},setStyle:setTradeMarkStyle,reload:load};
 accountSwitch();addEventListener('penny:tradeMarksStyle',()=>paint(true));addEventListener('penny:paperMarks',()=>paint(true));addEventListener('penny:tradeJournal',()=>paint(true));setInterval(paint,3000);setTimeout(()=>void load(),15000);setInterval(()=>{if(Date.now()-lastLoad>=10*60e3)void load();},60e3);
}
// 옵션 › 차트: on / off (same look as the drawing alert option)
export function tradeMarksOption(panel){
 if(!panel||panel.querySelector('#tradeMarksOption'))return;
 const doc=panel.ownerDocument,mk=(t,c)=>{const e=doc.createElement(t);if(c)e.className=c;return e;};
 const sec=mk('section','op-sec'),h=mk('h3'),row=mk('div','op-row'),label=mk('span','op-label'),ctrl=mk('div','op-ctrl'),chk=mk('label','check op-check'),box=mk('input'),hint=mk('p','hint');
 h.textContent=l10n('tradeMarks.optTitle');label.textContent=l10n('tradeMarks.optLabel');box.type='checkbox';box.id='tradeMarksOption';box.checked=tradeMarksOn();
 box.onchange=()=>setTradeMarks(box.checked);addEventListener('penny:tradeMarks',()=>{box.checked=tradeMarksOn();});
 chk.append(box,l10n('tradeMarks.optCheck'));ctrl.append(chk);row.append(label,ctrl);hint.textContent=l10n('tradeMarks.optHint');const styleRow=mk('div','op-row'),styleLabel=mk('label','op-label'),styleCtrl=mk('div','op-ctrl'),select=mk('select');
 select.id='tradeMarksStyle';styleLabel.htmlFor=select.id;styleLabel.textContent=l10n('tradeMarks.styleLabel');
 for(const [value,key]of [['arrows','tradeMarks.styleArrows'],['letters','tradeMarks.styleLetters'],['small','tradeMarks.styleSmall'],['line','tradeMarks.styleLine']]){const option=mk('option');option.value=value;option.textContent=l10n(key);select.append(option);}
 select.value=tradeMarkStyle();select.onchange=()=>setTradeMarkStyle(select.value);addEventListener('penny:tradeMarksStyle',()=>{select.value=tradeMarkStyle();});
 styleCtrl.append(select);styleRow.append(styleLabel,styleCtrl);sec.append(h,row,styleRow,hint);panel.append(sec);
}
