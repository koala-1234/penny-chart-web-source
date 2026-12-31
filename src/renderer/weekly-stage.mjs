// 3.2.87: 와인스타인 단계 점수 (주봉). Stan Weinstein's stage analysis on weekly bars, Penny's own rules (not a copy of any site's score):
// daily bars -> weeks, 10 / 30-week averages, Mansfield RS against the market index, ten checks (score 0-10) and a stage 1-4 for every week.
// Plain OHLCV in ({time: unix seconds, open, high, low, close, volume}), no DOM, no network. The index is optional (RS row stays empty).
export const WEEKLY_STAGE_RULES={ma:30,fast:10,slopeWeeks:4,flat:0.01,confirm:2,breakLow:13,rsLen:52,base:26,fresh:4,roc:13,rsi:14,volWeeks:10,overhead:104,overheadPct:0.85,subWeeks:4};
export const WEEKLY_ROWS=['breakout','aboveMa30','ma30Rising','ma10Above30','aboveMa10','mansfield','roc','rsi','volume','overhead'];

// Monday-based week key. +12h first, so a bar stamped 00:00 KST (15:00 UTC the day before) lands in its own trading week.
import {stageRun} from './stage-rules.mjs';

const weekKey=t=>Math.floor((t+43200+3*86400)/604800);

export function toWeekly(daily){
 const out=[];let cur=null;
 for(const b of daily||[]){
  if(!b||!Number.isFinite(b.close)||!Number.isFinite(b.time))continue;
  const k=weekKey(b.time),o=Number.isFinite(b.open)?b.open:b.close,h=Number.isFinite(b.high)?b.high:Math.max(o,b.close),l=Number.isFinite(b.low)?b.low:Math.min(o,b.close),v=Number.isFinite(b.volume)?b.volume:0;
  if(!cur||cur.key!==k){cur={key:k,time:b.time,open:o,high:h,low:l,close:b.close,volume:v};out.push(cur);}
  else{cur.high=Math.max(cur.high,h);cur.low=Math.min(cur.low,l);cur.close=b.close;cur.volume+=v;cur.end=b.time;}
 }
 for(const w of out)w.end=w.end||w.time;
 return out;
}
const sma=(a,n,i)=>{if(i<n-1)return null;let s=0;for(let k=i-n+1;k<=i;k++){if(a[k]==null)return null;s+=a[k];}return s/n;};
function rsiSeries(c,n){
 const out=new Array(c.length).fill(null);if(c.length<=n)return out;
 let up=0,dn=0;for(let i=1;i<=n;i++){const d=c[i]-c[i-1];if(d>0)up+=d;else dn-=d;}up/=n;dn/=n;
 out[n]=dn===0?100:100-100/(1+up/dn);
 for(let i=n+1;i<c.length;i++){const d=c[i]-c[i-1];up=(up*(n-1)+Math.max(d,0))/n;dn=(dn*(n-1)+Math.max(-d,0))/n;out[i]=dn===0?100:100-100/(1+up/dn);}
 return out;
}

/** Every week: averages, Mansfield RS, the ten checks, score and stage. Returns {weeks, last, prev, change} (last = null with too few weeks). */
export function weeklyStage(daily,benchDaily=null,rules=WEEKLY_STAGE_RULES){
 const R={...WEEKLY_STAGE_RULES,...rules},W=toWeekly(daily),n=W.length,c=W.map(w=>w.close);
 const bench=new Map(toWeekly(benchDaily||[]).map(w=>[w.key,w.close]));
 let lastB=null;const rsd=W.map(w=>{const b=bench.get(w.key);if(Number.isFinite(b)&&b>0)lastB=b;return lastB?w.close/lastB:null;});
 const rsi=rsiSeries(c,R.rsi);const hasVol=W.some(w=>w.volume>0);
 for(let i=0;i<n;i++){
  const w=W[i];
  w.ma10=sma(c,R.fast,i);w.ma30=sma(c,R.ma,i);
  const rsAvg=sma(rsd,R.rsLen,i);w.mrs=rsd[i]!=null&&rsAvg?(rsd[i]/rsAvg-1)*100:null;
  const back=i>=R.slopeWeeks?W[i-R.slopeWeeks].ma30:null;w.slope=w.ma30&&back?w.ma30/back-1:null;
  // the ten checks: true / false, null = not enough data yet (counts as no point)
  const rows={};
  {let hit=null;if(i>=R.base){hit=false;for(let j=Math.max(R.base,i-R.fresh+1);j<=i;j++){let top=-Infinity;for(let k=j-R.base;k<j;k++)top=Math.max(top,W[k].high);if(W[j].close>top&&w.close>top*0.95){hit=true;break;}}}rows.breakout=hit;}
  rows.aboveMa30=w.ma30==null?null:w.close>w.ma30;
  rows.ma30Rising=w.slope==null?null:w.slope>0;
  rows.ma10Above30=w.ma10==null||w.ma30==null?null:w.ma10>w.ma30;
  rows.aboveMa10=w.ma10==null?null:w.close>w.ma10;
  rows.mansfield=w.mrs==null?null:w.mrs>0;
  rows.roc=i>=R.roc?w.close>W[i-R.roc].close:null;
  rows.rsi=rsi[i]==null?null:rsi[i]>50;
  if(hasVol&&i>=R.volWeeks){let us=0,un=0,ds=0,dn=0;for(let k=i-R.volWeeks+1;k<=i;k++){if(W[k].close>=W[k-1].close){us+=W[k].volume;un++;}else{ds+=W[k].volume;dn++;}}rows.volume=un===0?false:dn===0?true:us/un>ds/dn;}else rows.volume=null;
  {let top=-Infinity;for(let k=Math.max(0,i-R.overhead+1);k<=i;k++)top=Math.max(top,W[k].high);rows.overhead=i>=R.base?w.close>=top*R.overheadPct:null;}
  w.rows=rows;w.score=WEEKLY_ROWS.reduce((s,k)=>s+(rows[k]===true?1:0),0);w.rsi=rsi[i];
 }
 // 3.3.22: the stage of every week comes from the 스테이지 단계 박스 rules (stage-rules.mjs) on these weekly bars, the same reading
 // as that indicator on a weekly chart: 30-week line and its 4-week slope, price against it, base-high breakouts, top-low breaks.
 const run=stageRun(W,1,{maWeeks:R.ma,slopeWks:R.slopeWeeks,flatPct:R.flat*100});
 for(let i=0;i<n;i++){const s=run.bars[i],w=W[i];if(!s.stage){w.stage=null;continue;}w.stage=s.stage;w.weeksIn=s.held+1;w.sub=w.weeksIn<=R.subWeeks?'A':'';}
 const ok=W.filter(w=>w.stage!=null),last=ok.at(-1)||null,prev=ok.at(-2)||null;
 return {weeks:W,last,prev,change:last&&prev?last.score-prev.score:0,rules:R,hasBench:rsd.some(v=>v!=null)};
}
