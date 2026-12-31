import {t as l10n} from './i18n.mjs';
// Penny backtest lab: many symbols, one indicator's buy / sell signals.
// Pure functions (no DOM): per-symbol trade simulation, a shared-capital portfolio, an equal-weight buy & hold benchmark and the stats.
// Same honesty rules as backtest.mjs: a signal is read on a bar's CLOSE and filled on the NEXT bar's open (fill:'nextOpen', default),
// costs are charged on both sides, long only, one position per symbol. A stop and a take-profit hit in the same bar count as the stop.
export const LAB_DEFAULTS={fill:'nextOpen',side:'long',feePct:0.015,slippagePct:0.05,stopLossPct:0,takeProfitPct:0,maxHoldBars:0,capital:10000000,maxPositions:10,weightPct:10};
const DAY=86400;

// 3.2.84: answers the engine's request.security for daily bars of another symbol (RS.HI / RS.BO divide by the benchmark) from stored bars,
// for headless runs that may not fetch. load(symbol) -> bars ({time,open,high,low,close,volume}); intraday timeframes are left unanswered.
// 3.2.84b: weekly / monthly / N-day requests (e.g. 52 Week High/Low: request.security(.., "1W", ta.highest(high, 52))) are built from the
// same daily bars. Before, they came back empty, so such indicators never fired in backtests.
const tfUnit=tf=>{const m=/^(\d*)([DWM])$/i.exec(String(tf||'D').trim());if(!m)return null;const n=m[1]===''?1:+m[1],u=m[2].toUpperCase();
 if(!(n>0))return null;if(u==='D')return {u,n};return n===1?{u,n}:null;};
export function aggregateDaily(b,tf){const k=tfUnit(tf);if(!k)return null;if(k.u==='D'&&k.n===1)return b;
 const key=t=>{const d=new Date((t+43200)*1000);   // noon UTC of the bar's day, safe for midnight stamps in any US / KR zone
  if(k.u==='M')return d.getUTCFullYear()*12+d.getUTCMonth();const day=Math.floor(d.getTime()/86400000);
  if(k.u==='W')return Math.floor((day+3)/7);       // weeks start on Monday (1970-01-01 was a Thursday)
  return Math.floor(day/k.n);};
 const out=[];let g=null,gk=null;for(const x of b){const q=key(x.time);
  if(!g||q!==gk){g={time:x.time,open:x.open,high:x.high,low:x.low,close:x.close,volume:x.volume||0};gk=q;out.push(g);}
  else{g.high=Math.max(g.high,x.high);g.low=Math.min(g.low,x.low);g.close=x.close;g.volume+=x.volume||0;}}
 return out;}
export const dailySecurity=load=>async(sym,tf)=>{
 if(!tfUnit(tf))return null;
 const d=await load(String(sym).split(':').pop().toUpperCase());if(!d?.length)return null;const b=aggregateDaily(d,tf);if(!b?.length)return null;
 return {time:b.map(x=>x.time),open:b.map(x=>x.open),high:b.map(x=>x.high),low:b.map(x=>x.low),close:b.map(x=>x.close),volume:b.map(x=>x.volume||0)};};
// stored candles ({timestamp, openPrice, ...} with string numbers) -> chart bars in seconds, oldest first, bad rows dropped
export function toBars(candles){
 const out=[];for(const c of candles||[]){const t=Math.floor(Date.parse(c.timestamp)/1000),o=+c.openPrice,h=+c.highPrice,l=+c.lowPrice,cl=+c.closePrice,v=+c.volume||0;
  if(Number.isFinite(t)&&o>0&&h>0&&l>0&&cl>0)out.push({time:t,open:o,high:h,low:l,close:cl,volume:v});}
 out.sort((a,b)=>a.time-b.time);const uniq=[];for(const b of out)if(!uniq.length||uniq.at(-1).time!==b.time)uniq.push(b);return uniq;
}
// first index with time >= t (bars sorted)
export function indexAtOrAfter(bars,t){let lo=0,hi=bars.length;while(lo<hi){const m=(lo+hi)>>1;if(bars[m].time<t)lo=m+1;else hi=m;}return lo;}
// the bars an indicator needs: the test range plus `warmup` earlier bars so slow averages are settled when the range starts
export function windowFor(bars,from,to,warmup=500){const a=indexAtOrAfter(bars,from),b=indexAtOrAfter(bars,to+1);return {start:Math.max(0,a-warmup),first:a,end:b};}

const opts=o=>({...LAB_DEFAULTS,...Object.fromEntries(Object.entries(o||{}).filter(([,v])=>v!==undefined&&v!==null&&v!==''))});

// One symbol. entry / exit: boolean arrays aligned with bars. from / to: seconds (inclusive), the part that is traded.
// 3.3.23 side:'short' (short strategies): entry sells short, exit covers; stop above / take-profit below the entry;
// the position is worth units × (2 × entry − price) (the short's proceeds held as collateral, no borrow cost, floored at 0). Long runs are unchanged.
// qty (optional): the strategy's remaining position size per bar (1 = size at entry). A change while holding is an add-on (+) or a scale-out (-),
// read on a bar's close and filled on the next open like every signal; the trade keeps them as legs for the portfolio.
export function simulateSymbol(bars,entry,exit,o={},from=-Infinity,to=Infinity,qty=null){
 o=opts(o);const fee=o.feePct/100,slip=o.slippagePct/100,stop=o.stopLossPct/100,take=o.takeProfitPct/100,hold=Math.max(0,Math.floor(o.maxHoldBars)),nextOpen=o.fill!=='close',short=o.side==='short';
 const first=indexAtOrAfter(bars,from),last=indexAtOrAfter(bars,to+1)-1,trades=[],curve=[];
 if(last<first)return {trades,curve,stats:symbolStats([],[],bars,first,last)};
 let pos=null,pendingIn=-1,pendingOut=null,eq=1,inBars=0;
 const worth=px=>{const p=px*(1+slip);return Math.max(0,pos.units*(2*pos.entryPrice-p)-pos.units*p*fee);};   // a short covered at px (raw)
 const open=(i,px,sig)=>{const p=short?px*(1-slip):px*(1+slip);pos={entryIndex:i,entryTime:bars[i].time,entryPrice:p,signalIndex:sig,units:eq*(1-fee)/p,legs:[]};};
 const close=(i,px,reason)=>{const p=short?px*(1+slip):px*(1-slip),value=short?worth(px):pos.units*p*(1-fee),ret=value/eq-1;
  trades.push({entryTime:pos.entryTime,entryPrice:pos.entryPrice,entryIndex:pos.entryIndex,exitTime:bars[i].time,exitPrice:p,exitIndex:i,bars:i-pos.entryIndex+1,ret,reason,signalIndex:pos.signalIndex,...(pos.legs.length?{legs:pos.legs}:{}),liquidity:bars[pos.signalIndex]?bars[pos.signalIndex].close*bars[pos.signalIndex].volume:0,...(short?{side:'short'}:{})});
  eq=value;pos=null;};
 for(let i=first;i<=last;i++){const b=bars[i];
  if(qty&&nextOpen&&pos&&i>pos.entryIndex&&i-1>pos.signalIndex){const q1=qty[i-1]||0,q0=qty[i-2]||0;if(q1>0&&q0>0&&Math.abs(q1-q0)>1e-9)pos.legs.push({time:b.time,index:i,d:q1-q0,q:q1,open:b.open});}   // read on the close, filled at this open
  if(pendingOut&&pos){close(i,b.open,pendingOut);}pendingOut=null;
  if(pendingIn>=0&&!pos){open(i,b.open,pendingIn);}pendingIn=-1;
  if(pos){ // intrabar stop / take (also on the entry bar, after the open)
   if(short){const sp=stop?pos.entryPrice*(1+stop)/(1-slip):0,tp=take?pos.entryPrice*(1-take)/(1-slip):0;
    if(stop&&b.high>=sp)close(i,Math.max(b.open,sp),l10n('backtestLab.208'));
    else if(take&&b.low<=tp)close(i,Math.min(b.open,tp),l10n('backtestLab.209'));}
   else{const sp=stop?pos.entryPrice*(1-stop)/(1+slip):0,tp=take?pos.entryPrice*(1+take)/(1+slip):0;
   if(stop&&b.low<=sp)close(i,Math.min(b.open,sp),l10n('backtestLab.208'));
   else if(take&&b.high>=tp)close(i,Math.max(b.open,tp),l10n('backtestLab.209'));}
  }
  if(qty&&!nextOpen&&pos&&i>pos.entryIndex){const q1=qty[i]||0,q0=qty[i-1]||0;if(q1>0&&q0>0&&Math.abs(q1-q0)>1e-9)pos.legs.push({time:b.time,index:i,d:q1-q0,q:q1,open:b.close});}   // close fills: the change is filled at the same bar's close
  if(pos){
   if(exit?.[i]){if(nextOpen&&i<last)pendingOut=l10n('backtestLab.210');else close(i,b.close,l10n('backtestLab.210'));}
   else if(hold&&i-pos.entryIndex+1>=hold){close(i,b.close,l10n('backtestLab.211'));}
  }else if(entry?.[i]&&i<last+(nextOpen?0:1)){if(nextOpen){if(i<last)pendingIn=i;}else open(i,b.close,i);}
  if(pos)inBars++;
  curve.push([b.time,pos?(short?worth(b.close):pos.units*b.close*(1-slip)*(1-fee)):eq]);
 }
 if(pos){close(last,bars[last].close,l10n('backtestLab.212'));trades.at(-1).open=true;}
 return {trades,curve,stats:symbolStats(trades,curve,bars,first,last,inBars)};
}
export function maxDrawdown(values){let peak=-Infinity,dd=0;for(const v of values){if(v>peak)peak=v;if(peak>0)dd=Math.min(dd,v/peak-1);}return dd;}
function symbolStats(trades,curve,bars,first,last,inBars=0){
 const wins=trades.filter(t=>t.ret>0),losses=trades.filter(t=>t.ret<=0),gain=wins.reduce((s,t)=>s+t.ret,0),loss=-losses.reduce((s,t)=>s+t.ret,0);
 const span=last>=first?last-first+1:0;
 return {trades:trades.length,winRate:trades.length?wins.length/trades.length:null,totalReturn:curve.length?curve.at(-1)[1]-1:0,avgReturn:trades.length?trades.reduce((s,t)=>s+t.ret,0)/trades.length:null,
  profitFactor:loss>0?gain/loss:(gain>0?Infinity:null),maxDrawdown:maxDrawdown(curve.map(c=>c[1])),avgBars:trades.length?trades.reduce((s,t)=>s+t.bars,0)/trades.length:null,
  exposure:span?inBars/span:0,buyHold:span?bars[last].close/bars[first].close-1:null,bars:span,lastSignalTime:null};
}

// Shared capital: at most maxPositions open, each new one gets weightPct of the current equity (or the cash left).
// Signals on the same day are taken in order of the signal bar's traded value (close × volume), biggest first.
// 3.3.15: the day loop reads prepared lists (closes of the day, exits and legs keyed by their day) instead of scanning every symbol and every
// held leg each day; same order of operations, so the curve and trades are bit-identical (tools/test-backtest-lab-engine.mjs).
export function simulatePortfolio(results,o={},from=-Infinity,to=Infinity){
 o=opts(o);const fee=o.feePct/100,weight=Math.min(1,Math.max(0.01,o.weightPct/100)),maxPos=Math.max(1,Math.floor(o.maxPositions));
 const days=new Set(),bySym=new Map(),closesOn=new Map(),entriesOn=new Map(),exitsOn=new Map(),legsOn=new Map();
 const push=(m,k,v)=>{let l=m.get(k);if(!l)m.set(k,l=[]);l.push(v);};
 for(const r of results){for(const b of r.bars)if(b.time>=from&&b.time<=to)days.add(b.time);bySym.set(r.symbol,r);   // a repeated symbol: its last result gives the closes
  for(const t of r.trades)push(entriesOn,t.entryTime,{symbol:r.symbol,t});}
 for(const [sym,r] of bySym)for(const b of r.bars)if(b.time>=from&&b.time<=to){const l=closesOn.get(b.time);if(l&&l[l.length-2]===sym)l[l.length-1]=b.close;else push(closesOn,b.time,sym),closesOn.get(b.time).push(b.close);}
 const slipP=o.slippagePct/100,sorted=[...days].sort((a,b)=>a-b),held=new Map(),lastClose=new Map(),taken=[],curve=[];let cash=o.capital,skipped=0,equity=o.capital;
 // 3.3.23 a short trade (t.side 'short'): worth units × (2 × average entry − price), floored at 0; avg follows its add-ons
 const shortWorth=(h,px,f)=>Math.max(0,h.units*(2*h.avg-px)-(f?h.units*px*fee:0));
 const sell=(sym,h)=>{const value=h.short?shortWorth(h,h.t.exitPrice,true):h.units*h.t.exitPrice*(1-fee);cash+=value;const tot=value+(h.proceeds||0);taken.push({symbol:sym,...h.t,alloc:h.alloc,pnl:tot-h.alloc,ret:tot/h.alloc-1});held.delete(sym);};
 for(const d of sorted){
  // add-ons and scale-outs of the strategy's management parts (legs), at the open of their day, before any exit of that day
  const legs=legsOn.get(d);if(legs){legsOn.delete(d);for(const [h,lg] of legs)if(held.get(h.sym)===h){
   // POLICY (position sizing): the series is the TARGET size (1 = size at entry). Each change trades toward the target with the cash that is there:
   // an add the cash cannot pay in full is bought only in part, and when the target later comes back down only what is really held above it is sold.
   const want=lg.q*h.u0;
   if(h.short){   // add: sell more short with cash as collateral; cut: cover part of it
    if(want>h.units+1e-9){const px=lg.open*(1-slipP),spend=Math.min(cash,(want-h.units)*px);if(spend>1){const du=spend*(1-fee)/px;h.avg=(h.avg*h.units+px*du)/(h.units+du);h.units+=du;h.alloc+=spend;cash-=spend;}}
    else if(want<h.units-1e-9){const u=h.units-want,px=lg.open*(1+slipP),v=Math.max(0,u*(2*h.avg-px)-u*px*fee);h.units-=u;cash+=v;h.proceeds=(h.proceeds||0)+v;}
    continue;}
   if(want>h.units+1e-9){const px=lg.open*(1+slipP),spend=Math.min(cash,(want-h.units)*px);if(spend>1){h.units+=spend*(1-fee)/px;h.alloc+=spend;cash-=spend;}}
   else if(want<h.units-1e-9){const u=h.units-want,px=lg.open*(1-slipP),v=u*px*(1-fee);h.units-=u;cash+=v;h.proceeds=(h.proceeds||0)+v;}}}
  const out=exitsOn.get(d);if(out){exitsOn.delete(d);for(const h of out)if(held.get(h.sym)===h)sell(h.sym,h);}
  const cands=(entriesOn.get(d)||[]).filter(c=>!held.has(c.symbol)).sort((a,b)=>b.t.liquidity-a.t.liquidity),sameDay=[];
  for(const c of cands){if(held.size>=maxPos||cash<=1){skipped++;continue;}const alloc=Math.min(cash,equity*weight),units=alloc*(1-fee)/c.t.entryPrice;cash-=alloc;
   const h={sym:c.symbol,t:c.t,units,u0:units,alloc,proceeds:0,...(c.t.side==='short'?{short:true,avg:c.t.entryPrice}:{})};held.set(c.symbol,h);
   if(c.t.exitTime===d)sameDay.push(h);else push(exitsOn,c.t.exitTime,h);
   for(const lg of c.t.legs||[])if(lg.time>d)push(legsOn,lg.time,[h,lg]);}
  for(const h of sameDay)sell(h.sym,h);
  const cl=closesOn.get(d);if(cl)for(let i=0;i<cl.length;i+=2)lastClose.set(cl[i],cl[i+1]);
  equity=cash;for(const [sym,h] of held)equity+=h.short?shortWorth(h,lastClose.get(sym)??h.t.entryPrice):h.units*(lastClose.get(sym)??h.t.entryPrice);
  curve.push([d,equity]);
 }
 for(const [sym,h] of [...held]){const px=lastClose.get(sym)??h.t.exitPrice,value=h.short?shortWorth(h,px,true):h.units*px*(1-fee),tot=value+(h.proceeds||0);taken.push({symbol:sym,...h.t,exitPrice:px,alloc:h.alloc,pnl:tot-h.alloc,ret:tot/h.alloc-1,open:true});cash+=value;held.delete(sym);}
 return {curve,trades:taken.sort((a,b)=>a.entryTime-b.entryTime),skipped,stats:portfolioStats(curve,taken,o.capital)};
}
// Equal-weight buy & hold of every symbol that has a bar on (or right after) the first day; the yardstick for the portfolio.
// 3.3.15: each symbol walks its own in-range bars with a pointer (the days are sorted), no per-day Map lookups; same sums in the same order.
export function buyAndHold(results,capital,from=-Infinity,to=Infinity){
 const legs=[],days=new Set();for(const r of results){const a=indexAtOrAfter(r.bars,from);if(a>=r.bars.length||r.bars[a].time>to)continue;
  const t=[],c=[];for(const b of r.bars)if(b.time>=from&&b.time<=to){t.push(b.time);c.push(b.close);}legs.push({t,c,p:0,px:undefined,base:r.bars[a].close});}
 for(const r of results)for(const b of r.bars)if(b.time>=from&&b.time<=to)days.add(b.time);
 if(!legs.length)return {curve:[],stats:null};const each=capital/legs.length,curve=[];
 for(const d of [...days].sort((x,y)=>x-y)){let eq=0;for(const l of legs){while(l.p<l.t.length&&l.t[l.p]===d){l.px=l.c[l.p];l.p++;}const px=l.px;eq+=px?each*px/l.base:each;}curve.push([d,eq]);}
 return {curve,stats:portfolioStats(curve,[],capital)};
}
function portfolioStats(curve,trades,capital){
 const end=curve.length?curve.at(-1)[1]:capital,years=curve.length>1?(curve.at(-1)[0]-curve[0][0])/(365.25*DAY):0,wins=trades.filter(t=>t.ret>0),gain=wins.reduce((s,t)=>s+t.pnl,0),loss=-trades.filter(t=>t.ret<=0).reduce((s,t)=>s+t.pnl,0);
 return {start:capital,end,totalReturn:end/capital-1,cagr:years>0.05&&end>0?Math.pow(end/capital,1/years)-1:null,maxDrawdown:maxDrawdown(curve.map(c=>c[1])),trades:trades.length,
  winRate:trades.length?wins.length/trades.length:null,profitFactor:loss>0?gain/loss:(gain>0?Infinity:null),avgReturn:trades.length?trades.reduce((s,t)=>s+t.ret,0)/trades.length:null,years};
}
// signals of a run (OR of the chosen alert titles) as one boolean array
export function combine(alerts,titles,length){const out=new Array(length).fill(false);for(const a of alerts||[])if(titles.includes(a.title))for(let i=0;i<length&&i<a.series.length;i++)if(a.series[i])out[i]=true;return out;}
