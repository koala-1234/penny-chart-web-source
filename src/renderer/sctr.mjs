// 3.3.29 Trend rank (추세 순위). Pure module: used by the screener (renderer), by sctr-universe.cjs (main, via import())
// and by tools/qa-sctr.cjs (node). No DOM, no i18n.
//
// Penny Chart's multi-horizon trend score: long-term trend weighs most, then mid, then short:
//   long 60%  : % above 200-day EMA x30%, 125-day ROC x30%
//   mid 30%   : % above 50-day EMA x15%, 20-day ROC x15%
//   short 10% : 3-day slope of the PPO(12,26,9) histogram x5%, RSI(14) x5%
// PPO-histogram slope: slope = (hist[today] - hist[3 days ago]) / 3 and the component
// (already weighted, 0..5) = slope > 1 ? 5 : slope < -1 ? 0 : (slope + 1) * 2.5. It is not a linear-regression slope.
// The raw score is unbounded; the trend rank itself is the percentile rank of the raw score inside a universe, 0 (weakest) .. 99.9 (strongest).
export const SCTR_MIN_BARS=250;      // EMA 200 plus warm-up
// Only the newest SCTR_WINDOW closes are used: EMAs depend on how much history precedes them, so a fixed window keeps the
// screener (which fetches this many bars) and the stored-bar universe ranking (sctr-universe.cjs) on the same numbers.
export const SCTR_WINDOW=300;
export const SCTR_FETCH_BARS=SCTR_WINDOW;    // what callers should request

const closeOf=b=>typeof b==='number'?b:Number(b?.close??b?.closePrice);
function emaSeries(values,n){const out=new Array(values.length).fill(null);if(values.length<n)return out;let v=0;for(let i=0;i<n;i++)v+=values[i]/n;out[n-1]=v;const k=2/(n+1);for(let i=n;i<values.length;i++){v+=(values[i]-v)*k;out[i]=v;}return out;}
export function ema(values,n){return emaSeries(values,n).at(-1)??null;}
// Wilder RSI, seeded with the simple average of the first n changes (same as the screener's rsi field)
export function rsi(closes,n=14){if(closes.length<=n)return null;let gain=0,loss=0;for(let i=1;i<=n;i++){const d=closes[i]-closes[i-1];gain+=Math.max(d,0)/n;loss+=Math.max(-d,0)/n;}
 for(let i=n+1;i<closes.length;i++){const d=closes[i]-closes[i-1];gain=(gain*(n-1)+Math.max(d,0))/n;loss=(loss*(n-1)+Math.max(-d,0))/n;}return loss?100-100/(1+gain/loss):gain?100:50;}
export const roc=(closes,n)=>closes.length>n&&closes.at(-n-1)>0?(closes.at(-1)/closes.at(-n-1)-1)*100:null;
// PPO(12,26,9) histogram series: PPO = (EMA12-EMA26)/EMA26*100, signal = EMA9 of PPO, histogram = PPO - signal
export function ppoHistogram(closes,fast=12,slow=26,signal=9){const f=emaSeries(closes,fast),s=emaSeries(closes,slow),ppo=[];for(let i=0;i<closes.length;i++)if(f[i]!==null&&s[i]!==null&&s[i]!==0)ppo.push((f[i]-s[i])/s[i]*100);
 const sig=emaSeries(ppo,signal);return ppo.map((p,i)=>sig[i]===null?null:p-sig[i]).filter(v=>v!==null);}
export function ppoSlopePart(hist){if(hist.length<4)return null;const slope=(hist.at(-1)-hist.at(-4))/3;return slope>1?5:slope<-1?0:(slope+1)*2.5;}

// bars: oldest first, {close} or {closePrice} objects (or plain numbers); only the last SCTR_WINDOW are used. null when fewer than SCTR_MIN_BARS valid closes.
export function sctrRaw(bars){
 const closes=(Array.isArray(bars)?bars:[]).map(closeOf).filter(v=>Number.isFinite(v)&&v>0).slice(-SCTR_WINDOW);
 if(closes.length<SCTR_MIN_BARS)return null;
 const price=closes.at(-1),e200=ema(closes,200),e50=ema(closes,50),hist=ppoHistogram(closes),r=rsi(closes,14);
 const parts={aboveEma200:(price/e200-1)*100,roc125:roc(closes,125),aboveEma50:(price/e50-1)*100,roc20:roc(closes,20),ppoSlope:ppoSlopePart(hist),rsi14:r};
 if(!Object.values(parts).every(Number.isFinite))return null;
 const weighted={long:parts.aboveEma200*0.3+parts.roc125*0.3,mid:parts.aboveEma50*0.15+parts.roc20*0.15,short:parts.ppoSlope+parts.rsi14*0.05};
 return {raw:weighted.long+weighted.mid+weighted.short,parts:{...parts,...weighted}};
}

// Percentile of one raw score inside peers (raw values; include the symbol itself). Ties count half. 0 .. 99.9, null below 2 peers.
export function sctrPercentile(raw,peers){const valid=peers.filter(Number.isFinite);if(!Number.isFinite(raw)||valid.length<2)return null;
 const lower=valid.filter(v=>v<raw).length,tied=Math.max(1,valid.filter(v=>v===raw).length);return Math.round(999*(lower+(tied-1)/2)/(valid.length-1))/10;}
// Ranks of a whole list, same order as the input; non-finite entries stay null.
export function sctrRank(rawList){const valid=rawList.filter(Number.isFinite);return rawList.map(v=>Number.isFinite(v)?sctrPercentile(v,valid):null);}
