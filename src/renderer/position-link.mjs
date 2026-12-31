import {uiLocale} from './i18n.mjs';
import {t as l10n,language} from "./i18n.mjs";
// Chart "Long / Short Position" drawing -> order form. Place the box (entry, target, stop) and the numbers appear in the order panel:
// symbol, buy/sell, entry price, quantity (from the drawing's account size x risk %), plus 손절가 / 익절가 and the resulting ratio and amounts.
// Nothing is sent: you still press "주문 내용 확인" and decide. The fields are rewritten only when the drawing's numbers change, so your edits stay.
import {positionInfo,isPosition,signature} from './position-math.mjs';
import {getDrawingTool,sanitizeDrawing} from './vendor/openalgo-charts.draw.mjs';
const $=s=>document.querySelector(s);
const money=(n,kr)=>n==null?'—':n.toLocaleString(uiLocale(),{maximumFractionDigits:kr?0:2})+(kr?l10n("ui.0c456318d14c"):' USD');
function pick(w){
 const all=w.draw.drawings().filter(isPosition);if(!all.length)return null;
 const sel=new Set(w.draw.selection?.()||[]);return all.find(d=>sel.has(d.id))||all.at(-1);
}
function describe(info,symbol){
 const kr=/^\d[0-9A-Z]{5}$/.test(symbol),t=info.text,sign=n=>(n>0?'+':'')+n;
 const parts=[(info.direction==='long'?l10n("ui.5b26e8f289e2"):l10n("ui.7aa20f0c3beb"))+l10n("ui.2b81e0824e0f")+t.entry,l10n("ui.cb2e03e1b4aa")+t.target+' ('+sign(info.targetPct)+'%)',l10n("ui.c7936898d675")+t.stop+' ('+sign(info.stopPct)+'%)',l10n("ui.62d85edde332")+info.rr];
 if(info.qty)parts.push(l10n("ui.1626a6a02769")+info.riskMoney.toLocaleString(uiLocale())+(kr?l10n("ui.21ba070b23b6"):' USD')+l10n("menus.4f22920bae20")+info.qty+l10n("ui.51a6063069e8")+money(info.maxLoss,kr)+l10n("ui.0a47df0ac2da")+money(info.maxGain,kr));
 return parts.join(' · ');
}
// ---- the order tab in cards (account / order / chart position / orders) and the button that takes the chart's box into the form.
// The existing elements are moved, not rebuilt, so every id and handler (desk.mjs, broker-order-ui.mjs) keeps working.
const OT={ko:{account:'계좌',order:'주문 내용',position:'차트 롱·숏 포지션',history:'주문 내역',long:'롱',short:'숏',longHint:'선택한 차트의 현재가에 롱 박스를 바로 그리고(손절 1.5 ATR, 목표 2배), 진입·손절·익절을 아래 칸에 넣습니다.',shortHint:'선택한 차트의 현재가에 숏 박스를 바로 그리고(손절 1.5 ATR, 목표 2배), 진입·손절·익절을 아래 칸에 넣습니다.',placed:s=>`현재가에 ${s} 박스를 그렸습니다. 차트에서 박스를 끌어 진입·손절·목표를 고치면 아래 숫자도 따라 바뀝니다.`,noBars:'차트 데이터가 아직 없습니다.',noChart:'차트를 먼저 선택하세요.',coin:'코인 차트는 이 패널(증권사 주문)에서 주문할 수 없습니다.'},
 en:{account:'Account',order:'Order',position:'Chart long / short position',history:'Orders',long:'Long',short:'Short',longHint:'Draws a long box at the current price on the selected chart (stop 1.5 ATR, target 2x) and puts the entry, stop and target into the fields below.',shortHint:'Draws a short box at the current price on the selected chart (stop 1.5 ATR, target 2x) and puts the entry, stop and target into the fields below.',placed:s=>`Drew a ${s.toLowerCase()} box at the current price. Drag it on the chart to change the entry, stop or target; the numbers below follow.`,noBars:'The chart has no data yet.',noChart:'Select a chart first.',coin:'Crypto charts cannot be ordered from this (broker) panel.'}};
const ot=()=>OT[language==='en'?'en':'ko'];
const OT_STYLE=`#orderTab .ot-card{margin:10px 0;padding:10px 12px;border:1px solid #2c2c2c;border-radius:10px;background:rgba(255,255,255,.025)}
#orderTab .ot-h{display:flex;align-items:center;gap:8px;margin:0 0 8px;color:#a8a8a8;font-size:12px;font-weight:600;letter-spacing:.02em}
#orderTab .ot-h .ot-sp{flex:1}
#orderTab .ot-card>label,#orderTab .ot-card>.row,#orderTab .ot-card>p{margin-top:0;margin-bottom:8px}
#orderTab .ot-card>:last-child{margin-bottom:0}
#orderTab .ot-pair{gap:8px;align-items:flex-end}
#orderTab .ot-pair>label{flex:1;min-width:0}
#orderTab .ot-pair input{width:100%}
#orderTab #orderBracket.ot-card{border-style:solid}
#orderTab .ot-tool{min-width:52px;padding:4px 12px;border:1px solid;border-radius:7px;background-image:none;color:#fff;font-size:12px;font-weight:700;cursor:pointer}
#orderTab .ot-tool.long{border-color:#1f8f6a;background:#146b4f}#orderTab .ot-tool.long:hover{background:#198060}
#orderTab .ot-tool.short{border-color:#b34a4a;background:#8a3030}#orderTab .ot-tool.short:hover{background:#a03838}
#orderTab #loadAccounts,#orderTab #useActive,#orderTab #refreshOrders{flex:0 0 auto;padding:6px 11px;border:1px solid #3a3a3a;border-radius:7px;background:#232323;background-image:none;color:#d6d6d6;font-size:12px;white-space:nowrap;cursor:pointer}
#orderTab #loadAccounts:hover,#orderTab #useActive:hover,#orderTab #refreshOrders:hover{background:#2e2e2e;color:#fff}
#orderTab .ot-msg{min-height:0;margin:6px 0 0;color:#8fb3e8;font-size:12px}
#orderTab .ot-msg:empty{display:none}
#orderTab #submitOrder{margin:4px 0 2px;padding:9px 12px;border-radius:9px;font-weight:700}
#orderTab #orderIntro{margin:2px 0 6px;font-size:12px}`;
function layoutOrderTab(arm){
 const tab=$('#orderTab'),form=$('#orderForm');if(!tab||!form||tab.dataset.cards)return;tab.dataset.cards='1';
 const T=ot(),st=document.createElement('style');st.textContent=OT_STYLE;document.head.append(st);
 const card=(title,...extra)=>{const c=document.createElement('div');c.className='ot-card';const h=document.createElement('div');h.className='ot-h';h.append(Object.assign(document.createElement('span'),{textContent:title}));if(extra.length)h.append(Object.assign(document.createElement('span'),{className:'ot-sp'}),...extra);c.append(h);return c;};
 const put=(c,...els)=>{for(const e of els)if(e)c.append(e);return c;};
 // 1. account: broker, the real-order switch and the account
 $('#orderIntro')?.after(put(card(T.account),tab.querySelector('label.order-broker'),$('#brokerOrderBox'),$('#orderMode'),$('#orderAccount')?.closest('.row'),$('#liveOrders')?.closest('label')));
 // 2. the order: symbol, side and type, quantity and price side by side, the estimate
 const pair=document.createElement('div');pair.className='row ot-pair';put(pair,$('#orderQty')?.closest('label'),$('#orderPrice')?.closest('label'));
 form.prepend(put(card(T.order),$('#orderSymbol')?.closest('label'),$('#orderSide')?.closest('.row'),pair,$('#orderEstimate')));
 // 3. the chart position: 롱 / 숏 buttons that pick the chart's position tool (one click on the chart places the box, and the
 //    link below fills the fields), then the link switch, stop / target and what they mean
 const br=$('#orderBracket');if(br){const tool=(dir,label,hint)=>{const b=document.createElement('button');b.type='button';b.className='ot-tool '+dir;b.textContent=label;b.title=hint;b.onclick=()=>arm(dir);return b;};
  const h=card(T.position,tool('long',T.long,T.longHint),tool('short',T.short,T.shortHint)).firstChild;br.classList.add('ot-card');br.prepend(h);const msg=document.createElement('p');msg.className='ot-msg';msg.id='orderPullMsg';br.append(msg);}
 // 4. orders: open / done list, broker open orders
 $('#orderResult')?.after(put(card(T.history),$('#orderHistory')?.closest('.row'),$('#orderRows'),$('#brokerOpenBox')));
}
export function initPositionLink(){
 if(window.orderPositionLink)return window.orderPositionLink;
 let last='';
 const fields=()=>({symbol:$('#orderSymbol'),side:$('#orderSide'),type:$('#orderType'),price:$('#orderPrice'),qty:$('#orderQty'),stop:$('#orderStop'),target:$('#orderTarget'),info:$('#orderBracketInfo'),link:$('#positionLink')});
 // numbers typed by hand: show what they mean (ratio, % from entry) without touching the drawing
 function recompute(){
  const f=fields();if(!f.info)return;const entry=Number(f.price.value),stop=Number(f.stop.value),target=Number(f.target.value),qty=Number(f.qty.value);
  if(!(entry>0)||!(stop>0)&&!(target>0)){f.info.textContent='';return;}
  const parts=[];if(stop>0)parts.push(l10n("ui.c7936898d675")+((stop-entry)/entry*100).toFixed(2)+'%'+(qty>0?l10n("ui.107f9f273ea2")+Math.abs((entry-stop)*qty).toLocaleString(uiLocale(),{maximumFractionDigits:2}):''));
  if(target>0)parts.push(l10n("ui.cb2e03e1b4aa")+((target-entry)/entry*100>0?'+':'')+((target-entry)/entry*100).toFixed(2)+'%'+(qty>0?l10n("ui.0a47df0ac2da")+Math.abs((target-entry)*qty).toLocaleString(uiLocale(),{maximumFractionDigits:2}):''));
  if(stop>0&&target>0&&entry!==stop)parts.push(l10n("ui.62d85edde332")+(Math.abs(target-entry)/Math.abs(entry-stop)).toFixed(2));
  f.info.textContent=parts.join(' · ')+l10n("ui.633ec0c38574");
 }
 function sync(force=false,any=false){
  if(window.leverageOrderProjection)return window.leverageOrderProjection.sync();
  const f=fields();if(!f.symbol||!any&&!f.link?.checked)return null;
  const w=window.grid?.active?.()?.widget;if(!w||w.isDestroyed)return null;
  const symbol=w.symbol?.()||'';if(/USDT$/.test(symbol)||symbol.startsWith('KRW-'))return null;
  const d=pick(w);if(!d)return null;const sig=signature(d,symbol);if(!sig)return null;if(!force&&sig===last)return null;
  const info=positionInfo(d,symbol);last=sig;
  f.symbol.value=symbol;f.side.value=info.side;f.type.value='LIMIT';f.price.value=info.text.entry;
  if(info.qty)f.qty.value=String(info.qty);f.stop.value=info.text.stop;f.target.value=info.text.target;
  for(const el of [f.price,f.qty])el.dispatchEvent(new Event('input',{bubbles:true}));
  f.info.textContent=describe(info,symbol)+l10n("ui.1deb9e6ab551");
  return info;
 }
 // 롱 / 숏: put a long or short box on the selected chart at the current price right away (stop 1.5 ATR away, target 3 ATR = 2R),
 // turn the link on and fill the form; the box is then moved or resized by hand and the form follows
 function arm(dir){
  const T=ot(),say=t=>{const m=$('#orderPullMsg');if(m)m.textContent=t;},w=window.grid?.active?.()?.widget;
  if(!w?.draw||w.isDestroyed){say(T.noChart);return;}const symbol=w.symbol?.()||'';if(/USDT$/.test(symbol)||symbol.startsWith('KRW-')){say(T.coin);return;}
  const bars=w.series?.getData?.()||[],b=bars.at(-1);if(!b||!(b.close>0)){say(T.noBars);return;}
  const k=bars.slice(-15),atr=k.length>1?k.slice(1).reduce((s,x,i)=>s+Math.max(x.high-x.low,Math.abs(x.high-k[i].close),Math.abs(x.low-k[i].close)),0)/(k.length-1):b.close*.02,r=(atr||b.close*.02)*1.5;
  const long=dir==='long',entry=b.close,stop=long?entry-r:entry+r,target=long?entry+2*r:entry-2*r;
  const step=bars.length>6?Math.min(...bars.slice(-6).map((x,i,a)=>i?x.time-a[i-1].time:Infinity)):86400,t1=b.time+Math.max(60,step)*20;
  const tool=long?'long-position':'short-position',def=getDrawingTool(tool);
  const d=sanitizeDrawing({tool,points:[{time:b.time,price:entry},{time:t1,price:target},{time:t1,price:stop}],paneIndex:0,style:{...(def?.defaultStyle||{})}});
  if(!d){say(T.noBars);return;}w.draw.setTool?.(null);
  for(const o of w.draw.drawings().filter(o=>String(o.id).startsWith('order-')))w.draw.remove(o.id);// one box from these buttons at a time: pressing again replaces it
  w.draw.add({...d,id:'order-'+crypto.randomUUID()});
  // the box reaches 20 bars ahead: slide the view so it is on screen (same zoom)
  try{const v=w.chart.getVisibleLogicalRange(),end=bars.length-1+24;if(v&&v.to<end)w.chart.setVisibleLogicalRange({from:end-Math.max(v.to-v.from,80),to:end});}catch{}
  window.desktopUI?.save?.();
  const f=fields();if(f.link&&!f.link.checked){f.link.checked=true;f.link.dispatchEvent(new Event('change',{bubbles:true}));}
  last='';sync(true,true);say(T.placed(long?T.long:T.short));
 }
 layoutOrderTab(arm);
 const timer=setInterval(()=>{if(window.backgroundRendering?.sleeping||document.hidden)return;try{sync();}catch{}},600);
 document.addEventListener('input',e=>{if(e.target?.matches?.('#orderStop,#orderTarget,#orderQty,#orderPrice'))recompute();});
 window.orderPositionLink={sync:force=>sync(force!==false),recompute,reset:()=>{last='';},stop:()=>clearInterval(timer)};
 return window.orderPositionLink;
}
