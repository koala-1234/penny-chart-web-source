// Indicator values are kept instead of recomputed over the whole history on every change.
// Each registered indicator's calc(bars, settings) is wrapped once at start-up:
//   - same input as last time → the stored result is returned (nothing is computed)
//   - window indicators (moving averages, RSI, MACD, bands …): stored values of bars that did not change are reused;
//     only the new / updated bars at the end (live ticks, new bars) and older bars loaded in front (history paging)
//     are computed, each on a short slice with enough warm-up bars (5× the longest length, at least 200)
//   - cumulative, session-anchored, path-dependent or forward-looking indicators (OBV, VWAP, SuperTrend, fractals …)
//     always compute in full, because a slice would change their values
// Stored entries are matched by the bars themselves (time + OHLCV), so different symbols / panes never mix.
import {registeredIndicators,getIndicator} from './vendor/openalgo-charts.mjs';
const INCREMENTAL=new Set(['sma','ema','wma','alma','dema','hma','tema','smma','zlema','lsma','vwma','kama','mcginley-dynamic','t3','vidya','ma-ribbon','ma-cross','ma-channel','hull-suite','envelope','bollinger','bollinger-percent-b','bollinger-bandwidth','bb-trend','donchian','keltner-channel','standard-deviation','standard-error','standard-error-bands','median','rsi','stochastic','stochastic-rsi','macd','ppo','pvo','trix','tsi','momentum','roc','cci','woodies-cci','williams-percent-r','atr','adx','aroon','aroon-oscillator','awesome-oscillator','chande-momentum','coppock-curve','fisher-transform','historical-volatility','chaikin-volatility','mfi','ultimate-oscillator','vortex','mass-index','ulcer-index','relative-vigor-index','relative-volatility-index','know-sure-thing','linreg-slope','choppiness-index','elder-ray','smi','smi-ergodic-indicator','smi-ergodic-oscillator','wavetrend','schaff-trend-cycle','connors-rsi','trend-strength-index','williams-vix-fix','average-daily-range','volatility-squeeze','chande-kroll-stop','dpo','balance-of-power','ease-of-movement','elder-force-index','chaikin-money-flow','chaikin-oscillator']);
// window-only: a value depends on the last `length` bars exactly, so a slice of length+2 bars reproduces it
const WINDOW=new Set(['sma','wma','lsma','vwma','donchian','standard-deviation','standard-error','standard-error-bands','bollinger','bollinger-percent-b','bollinger-bandwidth','momentum','roc','williams-percent-r','aroon','aroon-oscillator','linreg-slope','choppiness-index','historical-volatility','mfi']);
const warmOf=(def,settings)=>{const L=lengthOf(def,settings);if(WINDOW.has(def.id))return L+2;if(def.id==='ma-ribbon'&&[1,2,3,4].every(n=>['SMA','WMA','VWMA'].includes(String(settings?.['ma'+n+'Type']??'SMA'))))return L+2;return Math.max(400,L*10);};// recursive smoothing (EMA, Wilder): 10× the length settles to well below a visible difference
const PER_KEY=12,stats={calls:0,reused:0,partial:0,full:0,ms:0};
const same=(a,b)=>a===b||(a&&b&&a.time===b.time&&a.open===b.open&&a.high===b.high&&a.low===b.low&&a.close===b.close&&a.volume===b.volume);
const lengthOf=(def,settings)=>{let L=0;for(const input of def.inputs||[]){if(input.type!=='number')continue;const v=Number(settings?.[input.key]??input.default);if(Number.isFinite(v)&&v>0&&v<=5000)L=Math.max(L,v);}return L;};
function wrap(def){
 if(!def||typeof def.calc!=='function'||def.__pennyCache)return;
 const calc=def.calc,store=new Map(),incremental=INCREMENTAL.has(def.id);
 def.calc=function(bars,settings,state,context){
  stats.calls++;const t0=performance.now();
  try{
   if(!Array.isArray(bars)||bars.length<2)return calc.apply(this,arguments);
   const key=JSON.stringify(settings??null),list=store.get(key)||[];
   // 1) identical input: return what is stored
   for(const e of list)if(e.bars===bars||(e.bars.length===bars.length&&same(e.bars[0],bars[0])&&same(e.bars.at(-1),bars.at(-1))&&same(e.bars[bars.length>>1],bars[bars.length>>1]))){stats.reused++;return e.out;}
   let out=null;
   if(incremental&&!(def.inputs||[]).some(i=>/timeframe|interval/i.test(i.type+' '+i.key)&&settings?.[i.key]))out=partial(this,calc,def,bars,settings,list,context);
   if(!out){out=calc.apply(this,arguments);stats.full++;}else stats.partial++;
   const entry={bars:bars.slice(),out};list.unshift(entry);if(list.length>PER_KEY)list.length=PER_KEY;store.set(key,list);
   return out;
  }finally{stats.ms+=performance.now()-t0;}
 };
 def.__pennyCache=true;def.__pennyOriginal=calc;
}
// Reuse stored values of an entry whose bars line up with these (same times, same OHLCV) and compute only the edges.
function partial(self,calc,def,bars,settings,list,context){
 const n=bars.length,warm=warmOf(def,settings);
 for(const e of list){
  const old=e.bars,first=old[0].time,i0=bars.findIndex(b=>b.time===first);if(i0<0)continue;
  // every stored bar but the last (it may still be forming) must be unchanged and in the same place
  const m=old.length;if(i0+m-1>n)continue;let ok=true;for(let k=0;k<m-1;k++)if(!same(old[k],bars[i0+k])){ok=false;break;}if(!ok)continue;
  const keys=Object.keys(e.out);if(!keys.length||keys.some(k=>!Array.isArray(e.out[k])||e.out[k].length!==m))return null;// not a per-bar result: compute in full
  const tailStart=i0+m-1,headEnd=Math.min(n,i0+warm),result={};
  for(const k of keys){result[k]=new Array(n);const src=e.out[k];for(let j=0;j<m-1;j++)result[k][i0+j]=src[j];}
  // older bars loaded in front: compute the new bars plus the warm-up of the first stored ones (they had no history before)
  if(i0>0){const head=calc.call(self,bars.slice(0,headEnd),settings,{},context);if(!fits(head,keys,headEnd))return null;for(const k of keys)for(let j=0;j<headEnd;j++)result[k][j]=head[k][j];}
  // the last stored bar and everything after it (live ticks / new bars), on a warm-up slice
  const from=Math.max(0,tailStart-warm),tail=calc.call(self,bars.slice(from),settings,{},context);if(!fits(tail,keys,n-from))return null;
  for(const k of keys)for(let j=tailStart;j<n;j++)result[k][j]=tail[k][j-from];
  return result;
 }
 return null;
}
const fits=(r,keys,len)=>r&&keys.every(k=>Array.isArray(r[k])&&r[k].length===len);
export function installIndicatorCache(){for(const d of registeredIndicators())wrap(getIndicator(d.id));}
installIndicatorCache();
window.indicatorCache={stats:()=>({...stats,ms:Math.round(stats.ms*10)/10}),reset:()=>{for(const k of Object.keys(stats))stats[k]=0;},install:installIndicatorCache};
