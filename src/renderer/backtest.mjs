import {t as l10n} from "./i18n.mjs";
// Penny Backtester: Data (local OHLCV) -> formula signals -> simulator -> report.
// Rules that keep results honest: a signal is decided on a bar's CLOSE and filled on the NEXT bar's open (fill:'nextOpen', default).
// Costs are explicit and echoed in the report. Long-only, one position at a time.
import {evaluate,validate,describe} from './formula.mjs';
export const DEFAULTS={fill:'nextOpen',feePct:0.015,slippagePct:0.05,sizePct:100,capital:1000000,stopLossPct:0,takeProfitPct:0};
const clampNum=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.min(max,Math.max(min,Number(v))):fallback;
export function backtest(bars,{entry,exit,...opt}={}){
 const notes=[],errs=[...validate(entry,'bool').map(e=>'entry '+e.path+' '+e.message),...(exit?validate(exit,'bool').map(e=>'exit '+e.path+' '+e.message):[])];
 if(errs.length)throw Object.assign(Error(l10n("ui.baa6f54cc15e")+errs[0]),{errors:errs});
 if(!Array.isArray(bars)||bars.length<30)throw Error(l10n("ui.08a939eb2d0d")+(bars?.length||0)+l10n("ui.6add0290e54a"));
 const s={fill:opt.fill==='close'?'close':'nextOpen',feePct:clampNum(opt.feePct,0,5,DEFAULTS.feePct),slippagePct:clampNum(opt.slippagePct,0,5,DEFAULTS.slippagePct),sizePct:clampNum(opt.sizePct,1,100,DEFAULTS.sizePct),capital:clampNum(opt.capital,1,1e12,DEFAULTS.capital),stopLossPct:clampNum(opt.stopLossPct,0,100,0),takeProfitPct:clampNum(opt.takeProfitPct,0,1000,0)};
 // Calculate indicators with the loaded history before narrowing the trading
 // period, so the chart and the backtest share the same indicator warm-up.
 const history=bars,from=opt.from??-Infinity,to=opt.to??Infinity;
 if(from>to)throw Error(l10n("ui.8f84948cb950"));
 const indices=history.map((b,i)=>({b,i})).filter(({b})=>b.time>=from&&b.time<=to);
 const allEnter=evaluate(entry,history),allLeave=exit?evaluate(exit,history):null;
 bars=indices.map(({b})=>b);
 if(bars.length<30)throw Error(l10n("ui.08a939eb2d0d")+bars.length+l10n("ui.6add0290e54a"));
 const enter=indices.map(({i})=>allEnter[i]),leave=allLeave?indices.map(({i})=>allLeave[i]):null;
 if(!exit&&!s.stopLossPct&&!s.takeProfitPct)notes.push(l10n("ui.36070f839492"));
 const slip=s.slippagePct/100,fee=s.feePct/100;let cash=s.capital,pos=null;const trades=[],equity=[];
 const open=(i,price)=>{const px=price*(1+slip),budget=cash*s.sizePct/100,qty=Math.floor(budget/(px*(1+fee))*1e8)/1e8;if(qty<=0)return;const cost=qty*px,f=cost*fee;cash-=cost+f;pos={qty,entryPx:px,entryTime:bars[i].time,entryIndex:i,fees:f};};
 const close=(i,price,reason)=>{const px=price*(1-slip),proceeds=px*pos.qty,f=proceeds*fee;cash+=proceeds-f;const pnl=proceeds-f-(pos.qty*pos.entryPx+pos.fees);trades.push({entryTime:pos.entryTime,exitTime:bars[i].time,entryPrice:pos.entryPx,exitPrice:px,qty:pos.qty,pnl,returnPct:pnl/(pos.qty*pos.entryPx+pos.fees)*100,bars:i-pos.entryIndex,reason});pos=null;};
 for(let i=0;i<bars.length;i++){
  const b=bars[i];
  if(pos&&i>pos.entryIndex){ // protective exits inside this bar (stop first when both could trigger)
   const stop=s.stopLossPct?pos.entryPx*(1-s.stopLossPct/100):0,take=s.takeProfitPct?pos.entryPx*(1+s.takeProfitPct/100):Infinity;
   if(stop&&b.low<=stop)close(i,Math.min(stop,b.open),l10n("ui.1e38a37e6ea7"));else if(take<Infinity&&b.high>=take)close(i,Math.max(take,b.open),l10n("ui.5e09975c0099"));
  }
  if(pos&&i>0&&leave&&leave[i-1]&&s.fill==='nextOpen'&&i>pos.entryIndex)close(i,b.open,l10n("ui.ef71dbc0b9f7"));
  if(!pos&&i>0&&s.fill==='nextOpen'&&enter[i-1]&&!(i-1<0))open(i,b.open);
  if(s.fill==='close'){if(pos&&leave?.[i]&&i>pos.entryIndex)close(i,b.close,l10n("ui.ef71dbc0b9f7"));if(!pos&&enter[i])open(i,b.close);}
  equity.push({time:b.time,value:cash+(pos?pos.qty*b.close:0)});
 }
 let openTrade=null;if(pos){const last=bars.at(-1);openTrade={entryTime:pos.entryTime,entryPrice:pos.entryPx,qty:pos.qty,markPrice:last.close,unrealizedPct:(last.close/pos.entryPx-1)*100};notes.push(l10n("ui.9c5cfda171d1"));}
 const wins=trades.filter(t=>t.pnl>0),losses=trades.filter(t=>t.pnl<=0),sum=a=>a.reduce((x,y)=>x+y,0);
 let peak=-Infinity,mdd=0;for(const e of equity){peak=Math.max(peak,e.value);mdd=Math.max(mdd,(peak-e.value)/peak*100);}
 const finalValue=equity.at(-1).value,first=bars.find(b=>b.open>0)||bars[0],hold=(bars.at(-1).close/first.open-1)*100;
 const exposure=trades.reduce((x,t)=>x+t.bars,0)/bars.length*100;
 const stats={trades:trades.length,wins:wins.length,losses:losses.length,winRatePct:trades.length?wins.length/trades.length*100:0,totalReturnPct:(finalValue/s.capital-1)*100,buyHoldReturnPct:hold,maxDrawdownPct:mdd,avgWinPct:wins.length?sum(wins.map(t=>t.returnPct))/wins.length:0,avgLossPct:losses.length?sum(losses.map(t=>t.returnPct))/losses.length:0,profitFactor:sum(losses.map(t=>-t.pnl))>0?sum(wins.map(t=>t.pnl))/sum(losses.map(t=>-t.pnl)):null,avgHoldBars:trades.length?sum(trades.map(t=>t.bars))/trades.length:0,exposurePct:Math.min(100,exposure),finalValue};
 if(!trades.length)notes.push(l10n("ui.2533c43beec7"));
 return {settings:s,entry:describe(entry),exit:exit?describe(exit):null,formula:{entry,exit:exit||null},range:{from:bars[0].time,to:bars.at(-1).time,bars:bars.length},trades,openTrade,equity,stats,notes};
}
