import {t as l10n,uiLocale} from './i18n.mjs';
import {call} from './toss-feed.mjs';
import {setPaperFills} from './trade-marks.mjs';
// 4.0.14 (user): 모의투자 in the order tab. The ledger lives in the host (paper_trading.rs, userData/paper-account.json); this file
// shows it, sends the form there and, every 2 s while the app runs, pushes the prices the paper orders need (the chart's last price
// first, else Toss quotes every 15 s) so limit / stop / target orders fill. Nothing fills while the app is closed.
const $=s=>document.querySelector(s);
const kr=s=>/^\d[0-9A-Z]{5}$/.test(s);
let on=false,state=null,rev=0,busy=false,ticking=false,tossAt=0,resetArmed=0;
const toss=new Map();   // symbol -> {price, at}

const money=(v,cur,sign=false)=>{if(!Number.isFinite(v))return '—';const s=Math.abs(v).toLocaleString(uiLocale(),{minimumFractionDigits:cur==='KRW'?0:2,maximumFractionDigits:cur==='KRW'?0:2});return (v<0?'−':sign&&v>0?'+':'')+(cur==='KRW'?s+l10n('paper.won'):'$'+s);};
const price=(v,cur)=>!Number.isFinite(v)?'—':cur==='KRW'?Math.round(v).toLocaleString(uiLocale()):v.toLocaleString(uiLocale(),{minimumFractionDigits:2,maximumFractionDigits:v>=1?2:4});
const pct=v=>Number.isFinite(v)?(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(2)+'%':'—';
const tone=v=>v>0?'up':v<0?'down':'';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const sideText=s=>s==='BUY'?l10n('ui.31e4d31e38e4'):l10n('ui.62a65c169fe6');
const say=text=>{const e=$('#orderResult');if(e)e.textContent=text;};

// Sample (mock) mode: Toss quotes and Toss-mode charts are made up, so they never price a paper order.
let mock=true,mockAt=0;
async function readMock(){if(Date.now()-mockAt<30000)return mock;mockAt=Date.now();try{mock=!!(await call('getSettings')).mockMode;}catch{mock=true;}return mock;}
const chartUsable=()=>!(mock&&(document.querySelector('#mode')?.value||'toss')==='toss');
function chartPrices(){const m=new Map();if(!chartUsable())return m;for(const c of window.grid?.cells?.()||[]){try{const w=c.widget,s=String(w?.symbol?.()||'').toUpperCase(),last=w?.series?.getData?.().at(-1)?.close;if(s&&!m.has(s)&&Number.isFinite(last)&&last>0)m.set(s,last);}catch{/* a chart still loading */}}return m;}
async function tossQuotes(symbols,force=false){
 const want=symbols.filter(s=>s&&!/USDT$|^KRW-/.test(s)).slice(0,50);if(!want.length||(!force&&Date.now()-tossAt<15000))return;tossAt=Date.now();if(await readMock())return;
 try{const rows=await call('getQuotes',{symbols:want});for(const q of rows||[]){const p=Number(q.lastPrice);if(p>0)toss.set(String(q.symbol).toUpperCase(),{price:p,at:Date.now()});}}catch{/* Toss not connected: chart prices only */}
}
/** The price a paper order uses now: the chart's last price, else a Toss quote of the last 60 s. */
export async function currentPrice(symbol){
 await readMock();const s=String(symbol||'').toUpperCase(),c=chartPrices().get(s);if(c)return c;
 let q=toss.get(s);if(!q||Date.now()-q.at>60000){await tossQuotes([s],true);q=toss.get(s);}
 return q&&Date.now()-q.at<=60000?q.price:null;
}

function wanted(){const s=new Set();for(const p of state?.positions||[])s.add(p.symbol);for(const o of state?.orders||[])if(o.status==='OPEN')s.add(o.symbol);return [...s];}
async function tick(){
 if(ticking||!window.tossDesk?.paperTick)return;ticking=true;
 try{await readMock();const want=wanted(),charts=chartPrices(),missing=want.filter(s=>!charts.has(s));if(missing.length)await tossQuotes(missing);
  const quotes=[];for(const s of want){const p=charts.get(s)??(Date.now()-(toss.get(s)?.at||0)<=60000?toss.get(s).price:null);if(p)quotes.push({symbol:s,price:p});}
  const r=await call('paperTick',{quotes});
  if(r.fills?.length)say(l10n('paper.tickFilled',{n:r.fills.length,text:r.fills.map(fillLine).join(' · ')}));
  if(r.rev!==rev)await refresh();
 }catch{/* next tick */}finally{ticking=false;}
}
const fillLine=f=>l10n('paper.fillShort',{symbol:f.symbol,side:sideText(f.side),qty:f.qty,price:price(f.price,f.currency)})+(f.role==='stop'?' ('+l10n('paper.role.stop')+')':f.role==='target'?' ('+l10n('paper.role.target')+')':'');

export async function refresh(){
 try{state=await call('paperState');rev=state.rev;setPaperFills(state.fills||[]);if(on)paint();}catch(e){if(on)say(e.message);}
}

function summary(){
 const box=$('#paperSum');if(!box||!state)return;box.replaceChildren();
 const rows=[['equity','paper.equity','paper.equityHint'],['cash','paper.cash','paper.cashHint'],['free','paper.free','paper.freeHint'],['unrealized','paper.unrealized','paper.unrealizedHint',true],['realized','paper.realized','paper.realizedHint',true],['costs','paper.costs','paper.costsHint']];
 const table=el('table','paper-sum'),head=el('tr');head.append(el('th'),el('th','',l10n('paper.usd')),el('th','',l10n('paper.krw')));table.append(head);
 for(const [k,label,hint,signed] of rows){const tr=el('tr'),th=el('th','',l10n(label));tr.title=l10n(hint);tr.append(th);for(const cur of ['USD','KRW']){const v=state.summary[cur][k];tr.append(el('td',signed?tone(v):'',money(v,cur,signed)));}table.append(tr);}
 const tr=el('tr');tr.title=l10n('paper.returnHint');tr.append(el('th','',l10n('paper.return')));for(const cur of ['USD','KRW']){const v=state.summary[cur].returnPct;tr.append(el('td',tone(v),pct(v)));}table.append(tr);
 box.append(table);
}
function positions(){
 const box=$('#paperPos');if(!box)return;box.replaceChildren();const list=state?.positions||[];
 if(!list.length){box.append(el('p','hint',l10n('paper.noPositions')));return;}
 for(const p of list){const row=el('div','paper-row'),info=el('div','paper-info'),long=p.qty>0;
  const top=el('div');top.append(el('b','',p.symbol+' '),el('span',long?'paper-long':'paper-short',(long?l10n('paper.long'):l10n('paper.short'))+' '+Math.abs(p.qty)+l10n('paper.shares')));
  const sub=el('div','paper-sub',l10n('paper.avg')+' '+price(p.avg,p.currency)+' · '+l10n('paper.last')+' '+price(p.last,p.currency)+' · ');sub.append(el('span',tone(p.unrealized),money(p.unrealized,p.currency,true)+' ('+pct(p.pct)+')'));
  info.append(top,sub);info.title=l10n('paper.posHint');
  const close=el('button','paper-btn',l10n('paper.close'));close.type='button';close.title=l10n('paper.closeHint');
  close.onclick=()=>submit({symbol:p.symbol,side:long?'SELL':'BUY',orderType:'MARKET',quantity:Math.abs(p.qty)});
  row.append(info,close);box.append(row);}
}
function orderLabel(o){const kind=o.role==='stop'?l10n('paper.role.stop'):o.role==='target'?l10n('paper.role.target'):l10n('paper.kind.'+o.kind);
 return o.symbol+' '+sideText(o.side)+' '+o.qty+l10n('paper.shares')+' · '+kind+(o.price?' '+price(o.price,o.currency):'')+(o.stop||o.target?' · '+l10n('paper.bracketTag',{stop:o.stop?price(o.stop,o.currency):'—',target:o.target?price(o.target,o.currency):'—'}):'')+(o.source==='AI'?' · AI':'');}
function openOrders(){
 const box=$('#paperOpen');if(!box)return;box.replaceChildren();const list=(state?.orders||[]).filter(o=>o.status==='OPEN').reverse();
 if(!list.length){box.append(el('p','hint',l10n('paper.noOrders')));return;}
 for(const o of list){const row=el('div','paper-row'),info=el('div','paper-info',orderLabel(o)),cancel=el('button','paper-btn',l10n('paper.cancel'));cancel.type='button';
  info.title=o.role==='entry'?l10n('paper.openHint'):l10n('paper.legHint');
  cancel.onclick=async()=>{if(busy)return;busy=true;cancel.disabled=true;try{await call('paperCancel',{orderId:o.id});say(l10n('paper.cancelled'));await refresh();}catch(e){say(e.message);}finally{busy=false;}};
  row.append(info,cancel);box.append(row);}
}
function fills(){
 const box=$('#paperFills');if(!box)return;box.replaceChildren();const list=(state?.fills||[]).slice(-50).reverse();
 const closed=(state?.orders||[]).filter(o=>o.status==='CANCELLED'||o.status==='REJECTED').slice(-10).reverse();
 if(!list.length&&!closed.length){box.append(el('p','hint',l10n('paper.noFills')));return;}
 for(const f of list){const row=el('div','paper-fill'),d=new Date(f.at),when=d.toLocaleString(uiLocale(),{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
  row.append(el('span','paper-when',when+' '),el('span','',fillLine(f)));const cost=f.fee+f.tax,gross=f.realized+cost;
  const sub=el('div','paper-sub',l10n('paper.costOf',{v:money(cost,f.currency)}));if(Math.abs(gross)>1e-9)sub.append(' · ',el('span',tone(f.realized),l10n('paper.pnlOf',{v:money(f.realized,f.currency,true)})));
  row.append(sub);row.title=l10n('paper.fillHint',{fee:money(f.fee,f.currency),tax:money(f.tax,f.currency)});box.append(row);}
 for(const o of closed)box.append(el('div','paper-fill paper-gone',(o.status==='REJECTED'?l10n('paper.rejected'):l10n('paper.cancelledTag'))+' · '+orderLabel(o)+(o.reason?' · '+o.reason:'')));
}
function settings(){
 if(!state)return;const usd=$('#paperStartUsd'),krw=$('#paperStartKrw'),ai=$('#paperAi');
 if(usd&&document.activeElement!==usd)usd.value=state.summary.USD.start;if(krw&&document.activeElement!==krw)krw.value=state.summary.KRW.start;if(ai)ai.checked=!!state.aiAllowed;
}
function paint(){summary();positions();openOrders();fills();settings();}

/** The order form (or a position's 청산) to the paper ledger. */
export async function submit(input){
 if(busy)return;busy=true;const button=$('#submitOrder');if(button)button.disabled=true;
 try{const symbol=String(input?.symbol??$('#orderSymbol').value).trim().toUpperCase();
  const order=input||{symbol,side:$('#orderSide').value,orderType:$('#orderType').value,quantity:$('#orderQty').value,price:$('#orderType').value==='MARKET'?undefined:$('#orderPrice').value,stop:$('#orderStop')?.value||undefined,target:$('#orderTarget')?.value||undefined};
  order.symbol=symbol;if(/USDT$|^KRW-/.test(symbol))throw Error(l10n('paper.err.coin'));
  const quote=await currentPrice(symbol);
  const r=await call('paperPlace',{...order,quote});
  const f=r.fills?.[0];say(f?l10n('paper.filled',{text:fillLine(f),cost:money(f.fee+f.tax,f.currency)}):l10n('paper.placed',{price:price(r.order?.price,r.order?.currency)}));
  await refresh();
 }catch(e){say(e.message);}finally{busy=false;if(button)button.disabled=false;}
}

function build(){
 if($('#paperTop'))return;
 const mode=$('#orderMode'),rows=$('#orderRows');if(!mode||!rows)return;
 const top=el('div');top.id='paperTop';top.hidden=true;
 const note=el('p','hint paper-note',l10n('paper.notice'));note.title=l10n('paper.hint');
 const sum=el('div');sum.id='paperSum';top.append(note,sum);mode.after(top);
 const box=el('div');box.id='paperBox';box.hidden=true;
 const section=(id,title,hint)=>{const h=el('div','paper-h',title);if(hint)h.title=hint;const b=el('div');b.id=id;box.append(h,b);};
 section('paperPos',l10n('paper.positions'),l10n('paper.posHint'));section('paperOpen',l10n('paper.openOrders'),l10n('paper.openHint'));
 const fd=el('details','paper-details'),fs=el('summary','',l10n('paper.fills'));fs.title=l10n('paper.fillsHint');const fb=el('div');fb.id='paperFills';fd.append(fs,fb);box.append(fd);
 const sd=el('details','paper-details'),ss=el('summary','',l10n('paper.settings'));sd.append(ss);
 const field=(id,label,step)=>{const l=el('label','paper-field',label);const i=el('input');i.id=id;i.type='number';i.min='0';i.step=step;l.append(i);return l;};
 const pair=el('div','row ot-pair');pair.append(field('paperStartUsd',l10n('paper.startUsd'),'100'),field('paperStartKrw',l10n('paper.startKrw'),'100000'));
 const reset=el('button','paper-btn paper-reset',l10n('paper.reset'));reset.type='button';reset.id='paperReset';reset.title=l10n('paper.resetHint');
 reset.onclick=async()=>{if(Date.now()-resetArmed>4000){resetArmed=Date.now();reset.textContent=l10n('paper.resetConfirm');setTimeout(()=>{if(Date.now()-resetArmed>=4000)reset.textContent=l10n('paper.reset');},4100);return;}
  resetArmed=0;reset.textContent=l10n('paper.reset');try{await call('paperReset',{usd:Number($('#paperStartUsd').value),krw:Number($('#paperStartKrw').value)});say(l10n('paper.resetDone'));await refresh();}catch(e){say(e.message);}};
 const aiLabel=el('label','check paper-ai'),ai=el('input');ai.type='checkbox';ai.id='paperAi';aiLabel.title=l10n('paper.aiHint');aiLabel.append(ai,l10n('paper.ai'));
 ai.onchange=async()=>{try{await call('paperSettings',{aiAllowed:ai.checked});say(ai.checked?l10n('paper.aiOn'):l10n('paper.aiOff'));await refresh();}catch(e){say(e.message);ai.checked=!ai.checked;}};
 const resetHint=el('p','hint',l10n('paper.resetHint'));
 sd.append(pair,reset,resetHint,aiLabel);box.append(sd);
 rows.parentElement.append(box);
 const st=el('style');st.textContent=`#orderTab .paper-note{margin:0 0 8px;padding:6px 8px;border:1px solid #2f4a63;border-radius:7px;color:#9cc3ea;cursor:help}
#orderTab table.paper-sum{width:100%;border-collapse:collapse;font-size:12px}#orderTab .paper-sum th,#orderTab .paper-sum td{padding:3px 4px;text-align:right;font-weight:normal;white-space:nowrap}
#orderTab .paper-sum tr>th:first-child{text-align:left;color:#9a9a9a}#orderTab .paper-sum tr:first-child th{color:#8a8a8a;font-size:11px}#orderTab .paper-sum tr{cursor:help}
#orderTab .paper-h{margin:10px 0 4px;color:#a8a8a8;font-size:12px;font-weight:600;cursor:help}#orderTab #paperBox>.paper-h:first-child{margin-top:0}
#orderTab .paper-row{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #2c2c2c;font-size:12px;line-height:1.6}#orderTab .paper-info{flex:1;min-width:0;cursor:help}
#orderTab .paper-sub{color:#9a9a9a;font-size:11.5px}#orderTab .paper-long{color:#4fc39a}#orderTab .paper-short{color:#ef8990}
#orderTab .up{color:#4fc39a}#orderTab .down{color:#ef8990}
#orderTab .paper-btn{flex:0 0 auto;padding:4px 10px;border:1px solid #3a3a3a;border-radius:7px;background:#232323;background-image:none;color:#d6d6d6;font-size:12px;cursor:pointer}#orderTab .paper-btn:hover{background:#2e2e2e;color:#fff}
#orderTab .paper-reset{margin:4px 0}#orderTab .paper-details{margin-top:10px}#orderTab .paper-details>summary{color:#a8a8a8;font-size:12px;font-weight:600;cursor:pointer}
#orderTab .paper-fill{padding:5px 0;border-bottom:1px solid #2a2a2a;font-size:12px;line-height:1.55;cursor:help}#orderTab .paper-when{color:#8a8a8a}#orderTab .paper-gone{color:#8a8a8a}
#orderTab .paper-field{font-size:12px}#orderTab .paper-ai{margin-top:8px;font-size:12px}`;
 document.head.append(st);
}

export function paperActive(){return on;}
/** The order broker select chose 모의투자 (or left it). */
export function setPaperActive(v){on=!!v;build();for(const id of ['#paperTop','#paperBox'])if($(id))$(id).hidden=!on;if(on){paint();void refresh();}}
export function initPaperTrading(){
 if(!$('#orderTab')||!window.tossDesk?.paperState||window.desktopWindow?.panelOnly)return;
 build();window.paperTrading={active:paperActive,refresh,submit,currentPrice,tick};
 window.tossDesk.onPaperChanged?.(()=>void refresh());
 void refresh();setInterval(tick,2000);
}
