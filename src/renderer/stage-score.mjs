// 3.2.87: Penny Stage Score, the judgement side. Same rules as builtins/penny-stage.pine (the chart indicator); keep both in step.
// Stan Weinstein's stage-analysis checklist on daily bars: ten rows, each +1 / 0 / -1, score = number of positive rows (0-10),
// and a stage (1 basing, 2 advancing, 3 topping, 4 declining) from the smoothed score and the breakout row.
// Plain OHLCV in, no DOM, no network. The benchmark (for Mansfield RS) is optional: without it that row stays neutral.
export const STAGE_DEFAULTS={rsLen:260,longLen:150,shortLen:50,slopeLen:10,flatPct:.3,nearPct:1,baseLen:130,holdBars:15,rocLen:65,rsiLen:14,volLen:50,hiLen:260,nearHi:15,farHi:35,smoothLen:10,minHold:10};
export const STAGE_ROWS=['r10','r9','r8','r7','r6','r5','r4','r3','r2','r1'];

const NA=null,ok=x=>x!=null&&Number.isFinite(x);
function sma(v,n){const o=Array(v.length).fill(NA);let s=0,c=0;for(let i=0;i<v.length;i++){if(ok(v[i])){s+=v[i];c++;}if(i>=n&&ok(v[i-n])){s-=v[i-n];c--;}if(i>=n-1&&c===n)o[i]=s/n;}return o;}
// Wilder RSI seeded with the simple average of the first n changes (as Pine's ta.rsi)
function rsi(c,n){const o=Array(c.length).fill(NA);let g=0,l=0;for(let i=1;i<c.length;i++){const d=c[i]-c[i-1],up=Math.max(d,0),dn=Math.max(-d,0);if(i<=n){g+=up;l+=dn;if(i===n){g/=n;l/=n;o[i]=l===0?100:100-100/(1+g/l);}}else{g=(g*(n-1)+up)/n;l=(l*(n-1)+dn)/n;o[i]=l===0?100:100-100/(1+g/l);}}return o;}
// highest / lowest of the n bars ending at i (na until n bars exist)
const highest=(v,n,i)=>i<n-1?NA:Math.max(...v.slice(i-n+1,i+1));
const lowest=(v,n,i)=>i<n-1?NA:Math.min(...v.slice(i-n+1,i+1));
// benchmark closes on the stock's dates (the last benchmark close on or before each bar)
function alignBench(bars,bench){
 if(!Array.isArray(bench)||!bench.length)return null;
 const b=bench.filter(x=>x&&ok(+x.close)&&ok(+x.time)).map(x=>({t:+x.time,c:+x.close})).sort((p,q)=>p.t-q.t),out=Array(bars.length).fill(NA);
 let j=-1;for(let i=0;i<bars.length;i++){while(j+1<b.length&&b[j+1].t<=bars[i].time)j++;if(j>=0)out[i]=b[j].c;}
 return out.some(ok)?out:null;
}

export function stageSeries(bars,{bench,...opts}={}){
 const P={...STAGE_DEFAULTS,...opts},n=bars.length,C=bars.map(x=>+x.close),H=bars.map(x=>+x.high),L=bars.map(x=>+x.low),V=bars.map(x=>+x.volume||0);
 const maL=sma(C,P.longLen),maS=sma(C,P.shortLen),R=rsi(C,P.rsiLen),B=alignBench(bars,bench);
 const ratio=B?C.map((c,i)=>ok(B[i])&&B[i]>0?c/B[i]:NA):null,ratioMa=ratio?sma(ratio,P.rsLen):null;
 const rows=STAGE_ROWS.map(()=>Array(n).fill(0)),score=Array(n).fill(0),mrs=Array(n).fill(NA);
 let lastUp=-1,lastDn=-1;
 for(let i=0;i<n;i++){
  const c=C[i],ml=maL[i],ms=maS[i];
  // 10 breakout / breakdown against the base of the previous baseLen bars, still fresh within holdBars
  const baseHi=i>=1?highest(H,P.baseLen,i-1):NA,baseLo=i>=1?lowest(L,P.baseLen,i-1):NA;
  if(ok(baseHi)&&c>baseHi)lastUp=i;if(ok(baseLo)&&c<baseLo)lastDn=i;
  const r10=lastUp>=0&&i-lastUp<=P.holdBars&&ok(ml)&&c>ml?1:lastDn>=0&&i-lastDn<=P.holdBars&&ok(ml)&&c<ml?-1:0;
  const band=ok(ml)?ml*P.nearPct/100:NA;
  const r9=ok(ml)?(c>ml+band?1:c<ml-band?-1:0):0;
  const prevL=i>=P.slopeLen?maL[i-P.slopeLen]:NA,slope=ok(ml)&&ok(prevL)?(ml-prevL)/prevL*100:NA;
  const r8=ok(slope)?(slope>P.flatPct?1:slope<-P.flatPct?-1:0):0;
  const r7=ok(ms)?(c>ms?1:c<ms?-1:0):0;
  const r6=ok(ms)&&ok(ml)?(ms>ml?1:ms<ml?-1:0):0;
  if(ratio&&ok(ratio[i])&&ok(ratioMa[i]))mrs[i]=(ratio[i]/ratioMa[i]-1)*100;
  const r5=!ok(mrs[i])?0:mrs[i]>0?1:mrs[i]<0&&i>=5&&ok(mrs[i-5])&&mrs[i]<mrs[i-5]?-1:0;
  const roc=i>=P.rocLen?(c/C[i-P.rocLen]-1)*100:NA;
  const r4=ok(roc)?(roc>0?1:roc<-5?-1:0):0;
  const r3=ok(R[i])?(R[i]>55?1:R[i]<45?-1:0):0;
  let up=0,dn=0,full=i>=P.volLen-1;if(full)for(let k=i-P.volLen+1;k<=i;k++){if(k<1)continue;if(C[k]>C[k-1])up+=V[k];else if(C[k]<C[k-1])dn+=V[k];}
  const vr=full&&dn>0?up/dn:NA,r2=ok(vr)?(vr>1.1?1:vr<.9?-1:0):0;
  const hh=highest(H,P.hiLen,i),off=ok(hh)?(1-c/hh)*100:NA,r1=ok(off)?(off<=P.nearHi?1:off>=P.farHi?-1:0):0;
  const vals=[r10,r9,r8,r7,r6,r5,r4,r3,r2,r1];vals.forEach((v,k)=>rows[k][i]=v);score[i]=vals.filter(v=>v>0).length;
 }
 const s=sma(score,P.smoothLen),stage=Array(n).fill(0);
 let st=0,held=0;
 for(let i=0;i<n;i++){held++;const x=s[i],r10=rows[0][i];
  if(ok(x)){let next=st;
   if(st===0)next=x>=6?2:x<=3?4:1;
   else if(st===1)next=r10>0&&x>=6?2:(r10<0&&x<=3)||x<=1.5?4:1;
   else if(st===2)next=r10<0||x<=2?4:x<5?3:2;
   else if(st===3)next=r10<0||x<=2?4:r10>0&&x>=8?2:3;
   else if(st===4)next=r10>0&&x>=6?2:x>=4?1:4;
   if(next!==st&&(st===0||held>=P.minHold||r10!==0)){st=next;held=0;}}
  stage[i]=st;}
 return {rows,score,smoothed:s,stage,mrs,hasBench:!!B};
}

// the last bar: score 0-10, stage, the ten rows, how long the stage has lasted
export function stageScore(bars,opts={}){
 const b=(bars||[]).filter(x=>x&&Number.isFinite(+x.close));
 if(b.length<60)return {ok:false,bars:b.length};
 const S=stageSeries(b,opts),e=b.length-1,stage=S.stage[e];
 let since=e;while(since>0&&S.stage[since-1]===stage)since--;
 return {ok:true,score:S.score[e],smoothed:S.smoothed[e],stage,stageBars:e-since+1,stageStart:b[since].time,
  rows:STAGE_ROWS.map((k,i)=>({key:k,value:S.rows[i][e]})),mansfield:S.mrs[e],hasBench:S.hasBench,
  freshBreakout:S.rows[0][e]>0,freshBreakdown:S.rows[0][e]<0,longEnough:b.length>=Math.max(STAGE_DEFAULTS.hiLen,STAGE_DEFAULTS.longLen+STAGE_DEFAULTS.slopeLen)};
}
