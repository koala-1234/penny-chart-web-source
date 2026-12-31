import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
// Symbol details under the watchlist (TradingView-style): name, last price, change vs previous close, today's range.
import {lookupSymbol} from './universe.mjs';
import {marketClock,inRegularSession,isKorea} from './market-session.mjs';
const $=s=>document.querySelector(s);
const fmt=(v,symbol,digits)=>Number.isFinite(v)?v.toLocaleString(uiLocale(),{minimumFractionDigits:digits??(isKorea(symbol)?0:2),maximumFractionDigits:digits??(isKorea(symbol)?0:2)}):'—';
const volume=v=>!Number.isFinite(v)?'—':v>=1e8?(v/1e8).toFixed(2)+l10n("ui.ed3c743d9cc3"):v>=1e4?(v/1e4).toFixed(1)+l10n("ui.63948d05b106"):v.toLocaleString(uiLocale());
// Coins: the data provider decides the currency (Upbit = KRW, Binance = USDT ~ USD).
const cryptoCurrency=s=>/^KRW-[A-Z0-9]+$/.test(s)?'KRW':/^[A-Z0-9]+USDT$/.test(s)?'USDT':'';
// 3.2.11: world items (macro-world.json) carry their own unit: index points, a currency code, or US cents
const macroUnit=i=>!i?.world?'':i.unit==='index'||i.unit==='pt'?l10n("ui.765fdba1309b"):i.unit;
export function previousCloseFor(symbol){const d=window.desk?.quoteFor?.(symbol),q=d?.previousClose>0?d:window.macroBoard?.quote?.(symbol)||d;return Number.isFinite(q?.previousClose)&&q.previousClose>0?q.previousClose:null;}
export function changeFor(symbol,price){const prev=previousCloseFor(symbol);if(!prev||!Number.isFinite(price))return null;const change=price-prev;return {change,percent:change/prev*100,prev};}
// Plain numbers for the panel and for the AI / MCP bridge.
export function detailsOf(widget){
 const symbol=widget.symbol(),info=lookupSymbol(symbol),bars=widget.series.getData(),last=bars.at(-1);
 let open,high,low,vol=0;
 if(last){const day=marketClock(last.time,symbol).date;for(let i=bars.length-1;i>=0;i--){const b=bars[i];if(marketClock(b.time,symbol).date!==day)break;open=b.open;high=Math.max(high??b.high,b.high);low=Math.min(low??b.low,b.low);vol+=Number(b.volume)||0;}}
 const now=Date.now()/1000,clock=marketClock(now,symbol),regular=inRegularSession(now,symbol),delta=last?changeFor(symbol,last.close):null;
 return {symbol,name:info?.name&&info.name!==symbol?info.name:'',exchange:info?.exchange||widget.exchange?.()||'',currency:widget.exchange?.()==='MACRO'?(macroUnit(window.macroBoard?.info?.(symbol))||(/^(US|JP|KR)(5|10|30)Y$/.test(symbol)?'%':symbol==='VIX'?l10n("ui.765fdba1309b"):l10n("ui.17561df3f838"))):cryptoCurrency(symbol)||info?.currency||(info?.market==='KR'||isKorea(symbol)?'KRW':'USD'),interval:widget.interval(),
  last:last?.close??null,lastTime:last?new Date(last.time*1000).toISOString():null,previousClose:delta?.prev??null,change:delta?.change??null,changePercent:delta?.percent??null,
  dayOpen:open??null,dayHigh:high??null,dayLow:low??null,dayVolume:last?vol:null,session:info?.market==='CRYPTO'?'crypto-24h':clock.weekday===0||clock.weekday===6?'closed':regular?'regular':'extended-or-closed'};
}
// a quote (with the previous close) can land after the chart: repaint the panel when it is for the active symbol
document.addEventListener('watch:quote',e=>{const w=window.grid?.active?.()?.widget;if(w&&!w.isDestroyed&&w.symbol()===e.detail)renderSymbolDetails(w);});
export function renderSymbolDetails(widget){
 const host=$('#symbolDetails');if(!host||!widget)return;
 const d=detailsOf(widget),symbol=d.symbol;
 $('#sdSymbol').textContent=symbol;$('#sdName').textContent=d.name;$('#sdExchange').textContent=[d.exchange,d.currency].filter(Boolean).join(' · ');
 $('#sdPrice').textContent=fmt(d.last??NaN,symbol);
 const chg=$('#sdChange'),has=d.change!==null;chg.textContent=has?(d.change>0?'+':'')+fmt(d.change,symbol)+'  '+(d.change>0?'+':'')+d.changePercent.toFixed(2)+'%':l10n("ui.82a156c0555f");
 chg.classList.toggle('up',has&&d.change>0);chg.classList.toggle('down',has&&d.change<0);
 $('#sdOpen').textContent=fmt(d.dayOpen??NaN,symbol);$('#sdHigh').textContent=fmt(d.dayHigh??NaN,symbol);$('#sdLow').textContent=fmt(d.dayLow??NaN,symbol);$('#sdVolume').textContent=volume(d.dayVolume??NaN);
 $('#sdPrev').textContent=fmt(d.previousClose??NaN,symbol);
 const state=$('#sdSession');state.textContent={closed:l10n("ui.e7f7bad54bc8"),regular:l10n("menus.4ad32fcab4a2"),'crypto-24h':l10n("ui.a2323bb0dcd3")}[d.session]||l10n("ui.c68d85b8b026");state.classList.toggle('open',d.session==='regular'||d.session==='crypto-24h');
 $('#sdTime').textContent=d.lastTime?new Date(d.lastTime).toLocaleString(uiLocale(),{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})+l10n("ui.3dc5a32d773c"):'';
}
