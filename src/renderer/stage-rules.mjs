// 3.3.22: the Weinstein stage rules, for the 판정 tab.
// Same machine, bar for bar: the 30-week simple average and its slope, price against it, base-high breakouts and top-low breaks.
// tools/build-stage-zones.mjs checks that this file and the Pine script read the same stage on every bar; keep both in step.
// Plain OHLC in ({high, low, close}, oldest first), no DOM, no network.
// 3.3.24 (100 random real charts: a third of the stage stretches lasted under a week, 60 of 100 stocks sat in stage 4 while
// price was 10%+ over the average, and a crash under a still-rising average read "stage 1 base"):
//   - a cross of the average counts only when it is confirmed: a close past it by bufPct, or confirmWks of closes on that side
//   - stage 4 hands over to stage 1 once price is confirmed back over the average, even while the average still falls
//   - stage 4 never becomes stage 1 while the average is still rising (that is a fall after a top, not a base)
//   - every stage lasts at least confirmWks
//   - stage 1 / 3 turn into stage 2 on a confirmed close over a rising average, or over the range high on a flat one
//     (a base whose first weeks already spiked could otherwise never clear its own high)
// 3.3.25 strict mode ("원론"): Weinstein's book rules on weekly closes - 30-week average and its slope, a stage 2 breakout
// over the base high only with volume (the breakout week at least volMult x the average of the volWeeks before) and Mansfield
// relative strength over 0 (rsWeeks against the market index), stage 3 only once the average stops rising, stage 4 on a break
// of the top's support under an average that no longer rises, stage 1 only once the average stops falling. No fast-mode
// confirmations or shortcuts. A week is judged on its close: on daily bars the stage changes on the first bar of the next
// week, and the week in progress is only a pending reading (`pending`).
export const STAGE_RULES={mode:'fast',maWeeks:30,slopeWks:4,flatPct:1.0,minWeeks:4,confirmWks:1,bufPct:3,volMult:2,volWeeks:4,rsWeeks:52};
// Monday-based week of a unix-seconds time; +12h so a bar stamped 00:00 KST (15:00 UTC the day before) stays in its own week
export const weekKey=t=>Math.floor((t+43200+3*86400)/604800);

// weeks -> bars: daily (and intraday) 5 a week, weekly 1, monthly about 1/4, as the Pine script's `k`
export const barsPerWeek=interval=>{const s=String(interval||'1d').toLowerCase();return /^\d*(mo|mn|month)/.test(s)||s==='1m!'?0.25:/^\d*w/.test(s)?1:5;};

/** Every bar: {stage 0-4 (0 = not enough bars yet), held, ma, slope, rising, falling, above}. Returns {bars, last, since}. */
/** bench: the market index's bars ({time, close}, oldest first), used by strict mode for Mansfield RS; optional. */
export function stageRun(bars,perWeek=5,rules=STAGE_RULES,bench=null){
 const R={...STAGE_RULES,...rules},len=(w,lo)=>Math.max(lo,Math.round(w*perWeek));
 if(R.mode==='strict'&&perWeek>=1)return strictRun(bars||[],perWeek===1,R,bench);
 const maLen=len(R.maWeeks,6),slopeLen=len(R.slopeWks,1),minHold=len(R.minWeeks,1),confirm=len(R.confirmWks,1),buf=R.bufPct/100,n=(bars||[]).length;
 const C=bars.map(b=>+b.close),ma=Array(n).fill(null);let sum=0;
 for(let i=0;i<n;i++){sum+=C[i];if(i>=maLen)sum-=C[i-maLen];if(i>=maLen-1)ma[i]=sum/maLen;}
 const out=Array(n);let stage=0,held=0,rHi=null,rLo=null,since=-1,upN=0,dnN=0;
 for(let i=0;i<n;i++){
  held+=1;const b=bars[i],m=ma[i],back=i>=slopeLen?ma[i-slopeLen]:null;
  const slope=m!=null&&back!=null?(m-back)/back*100:null,rising=slope!=null&&slope>R.flatPct,falling=slope!=null&&slope<-R.flatPct,above=m!=null&&C[i]>m;
  upN=m!=null&&above?upN+1:0;dnN=m!=null&&!above?dnN+1:0;
  const over=m!=null&&(C[i]>m*(1+buf)||upN>=confirm),under=m!=null&&(C[i]<m*(1-buf)||dnN>=confirm);
  if(slope!=null){
   let next=stage;const up=held>=minHold&&over&&(rising||C[i]>rHi&&!falling);
   if(stage===0)next=rising&&above?2:falling&&!above?4:above?3:1;
   else if(stage===1)next=up?2:C[i]<rLo&&under&&!rising?4:1;
   else if(stage===2)next=under&&falling?4:under?3:2;
   else if(stage===3)next=under&&(C[i]<rLo||falling)?4:up?2:3;
   else if(stage===4)next=over&&rising?2:held>=minHold&&!rising&&(!falling||over)?1:4;
   if(stage&&held<confirm)next=stage;
   if(next!==stage){stage=next;held=0;rHi=+b.high;rLo=+b.low;since=i;}
   else{rHi=Math.max(rHi??+b.high,+b.high);rLo=Math.min(rLo??+b.low,+b.low);}
  }
  out[i]={stage,held,ma:m,slope,rising,falling,above};
 }
 return {bars:out,last:n?out[n-1]:null,since,maLen,perWeek};
}

// strict mode (see STAGE_RULES). weekBars: every bar is a whole week (a weekly chart), judged on its own close.
// Same steps as the Pine script's strict block (no helper may change state there), so keep the two in step.
function strictRun(bars,weekBars,R,bench){
 const n=bars.length,B=Array(n).fill(null);
 if(bench?.length){let j=-1;for(let i=0;i<n;i++){while(j+1<bench.length&&+bench[j+1].time<=+bars[i].time)j++;const v=j>=0?+bench[j].close:NaN;B[i]=v>0?v:null;}}
 const wC=[],wV=[],wR=[],out=Array(n);
 let stage=0,held=0,rHi=null,rLo=null,prevWk=null,cH=0,cL=0,cV=0,cC=0,cB=null,cand=0,candOk=false,startOk=false,shown=0,shownHeld=0,since=-1;
 const commit=()=>{wC.push(cC);wV.push(cV);wR.push(cB?cC/cB:null);
  if(cand!==stage){stage=cand;held=1;rHi=cH;rLo=cL;startOk=candOk;}else{held+=1;rHi=rHi==null?cH:Math.max(rHi,cH);rLo=rLo==null?cL:Math.min(rLo,cL);}};
 for(let i=0;i<n;i++){
  const b=bars[i],wk=weekKey(+b.time),fresh=i===0||weekBars||wk!==prevWk;
  if(fresh&&i>0)commit();   // the week before is over: its last reading becomes the stage
  if(fresh){cH=+b.high;cL=+b.low;cV=+b.volume||0;cB=null;}else{cH=Math.max(cH,+b.high);cL=Math.min(cL,+b.low);cV+=+b.volume||0;}
  cC=+b.close;if(B[i]!=null)cB=B[i];prevWk=wk;
  // this week's reading: completed weeks plus the week so far
  const m=wC.length,cl=k=>k<m?wC[k]:cC,rr=k=>k<m?wR[k]:cB?cC/cB:null;
  const avg=(f,L,end)=>{if(end-L+1<0)return null;let s=0;for(let k=end-L+1;k<=end;k++){const v=f(k);if(v==null)return null;s+=v;}return s/L;};
  const ma=avg(cl,R.maWeeks,m),back=avg(cl,R.maWeeks,m-R.slopeWks),slope=ma!=null&&back!=null?(ma-back)/back*100:null;
  const rising=slope!=null&&slope>R.flatPct,falling=slope!=null&&slope<-R.flatPct,above=ma!=null&&cC>ma;
  const vAvg=avg(k=>wV[k],R.volWeeks,m-1),volOk=vAvg==null?false:vAvg<=0?true:cV>=R.volMult*vAvg;
  const rAvg=avg(rr,R.rsWeeks,m),mrs=rAvg&&rr(m)!=null?(rr(m)/rAvg-1)*100:null,rsOk=mrs==null||mrs>0;
  cand=stage;
  if(slope!=null){
   // breakout: over the range high with volume and RS (a confirmed buy signal); turn: the average has turned up under price
   // with RS over 0 (stage 2 by definition, the volume never came)
   const breakout=held>=R.minWeeks&&rHi!=null&&cC>rHi&&above&&!falling&&volOk&&rsOk,turn=held>=R.minWeeks&&above&&rising&&rsOk;
   if(stage===0)cand=rising&&above?2:falling&&!above?4:above?3:1;
   else if(stage===1)cand=breakout||turn?2:cC<rLo&&!above&&!rising?4:1;
   else if(stage===2)cand=!above&&falling?4:!above&&!rising?3:2;
   else if(stage===3)cand=cC<rLo&&!above&&!rising?4:breakout||turn?2:3;
   else if(stage===4)cand=!falling&&above&&held>=R.minWeeks?1:4;
  }
  // a stage 2 start through the volume + RS breakout (startOk on the bars of that stage 2), not just the average turning
  candOk=cand===2&&stage!==2&&held>=R.minWeeks&&rHi!=null&&cC>rHi&&volOk&&rsOk;
  // daily bars show the stage of the last finished week; a weekly chart's bar is a whole week, so it shows its own reading
  const st=weekBars?cand:stage,ok=st===2&&(weekBars&&cand!==stage?candOk:startOk);
  if(st!==shown){shown=st;shownHeld=0;since=i;}else shownHeld+=1;
  out[i]={stage:st,held:shownHeld,ma,slope,rising,falling,above,pending:cand,mrs,volOk,rsOk,rsKnown:mrs!=null,confirmed:ok};
 }
 return {bars:out,last:n?out[n-1]:null,since,maLen:R.maWeeks,perWeek:weekBars?1:5,strict:true};
}
