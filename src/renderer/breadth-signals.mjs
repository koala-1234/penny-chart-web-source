// 3.3.40 (user): market breadth signals for the 시장 폭 신호 panel (breadth-panel.mjs). Pure functions, so tools/test-breadth-signals.mjs
// runs them in Node. Input: the daily counts of breadth-universe.cjs, [[day, advancing, declining, unchanged, new highs, new lows, SPY close]].
// The published rules were written for NYSE issues; the counts here are S&P 1500 stocks, so every level is a ratio of the counted stocks
// (the McClellan oscillator is the ratio-adjusted one: (A-D)/(A+D) x 1000), and the results can differ from the NYSE signals.
export const ZBT={emaLen:10,low:0.40,high:0.615,window:10};
export const HO={share:0.022,ratio:2,trend:50,active:30,confirm:36};
export const TITANIC={year:252,within:7};
export const DIVERGENCE={look:63,minGap:10,rearm:21};
export const NHNL={avg:10};
// (new highs / lows can be null on the oldest days: no 52-week look-back there; those days are skipped)
// Pine's ta.ema: na for the first n-1 values, seeded with their simple average
const emaOf=(values,n)=>{const k=2/(n+1),out=[];let e=null,s=0;values.forEach((v,i)=>{if(i<n-1){s+=v;out.push(null);return;}if(i===n-1){s+=v;e=s/n;}else e=e+k*(v-e);out.push(e);});return out;};
const smaOf=(values,n)=>{const out=[];let s=0,gap=-1;for(let i=0;i<values.length;i++){if(values[i]===null){gap=i;s=0;out.push(null);continue;}s+=values[i];if(i-n>gap)s-=values[i-n];out.push(i-gap>=n?s/n:null);}return out;};
const maxBack=(a,i,n)=>{let m=-Infinity;for(let k=Math.max(0,i-n+1);k<=i;k++)if(a[k]!==null&&a[k]>m)m=a[k];return m;};
const argMaxBack=(a,i,n)=>{let m=-Infinity,at=-1;for(let k=Math.max(0,i-n+1);k<=i;k++)if(a[k]!==null&&a[k]>=m){m=a[k];at=k;}return at;};

// -> {asOf, rows:{ratio, ema, mco, msi, net, netAvg}, signals:[{id, tone, active, since, value, events:[{date, kind}]}]}
export function computeBreadthSignals(days){
 const rows=(days||[]).filter(r=>Array.isArray(r)&&r[1]+r[2]>0);
 const n=rows.length,date=rows.map(r=>r[0]),adv=rows.map(r=>r[1]),dec=rows.map(r=>r[2]),unch=rows.map(r=>r[3]||0),nh=rows.map(r=>Number.isFinite(r[4])?r[4]:null),nl=rows.map(r=>Number.isFinite(r[5])?r[5]:null),spy=rows.map(r=>Number.isFinite(r[6])?r[6]:null);
 const ratio=rows.map((r,i)=>adv[i]/(adv[i]+dec[i])),ema=emaOf(ratio,ZBT.emaLen);
 const rana=rows.map((r,i)=>1000*(adv[i]-dec[i])/(adv[i]+dec[i])),e19=emaOf(rana,19),e39=emaOf(rana,39),mco=rana.map((_,i)=>e39[i]===null?null:e19[i]-e39[i]);
 const msi=[];mco.reduce((s,v,i)=>(msi[i]=s+(v??0)),0);
 const adl=[];adv.reduce((s,a,i)=>(adl[i]=s+a-dec[i]),0);
 const net=nh.map((h,i)=>h===null||nl[i]===null?null:h-nl[i]),netAvg=smaOf(net,NHNL.avg);
 const ev={zbt:[],mco:[],ho:[],titanic:[],div:[],nhnl:[]};
 // ZBT: the EMA crosses the thrust level, was at or below the oversold level within the window, and that low came after the previous crossing
 let lastLow=-1,lastCross=-1;
 for(let i=0;i<n;i++){if(ema[i]===null)continue;if(ema[i]<=ZBT.low)lastLow=i;if(i&&ema[i-1]!==null&&ema[i]>=ZBT.high&&ema[i-1]<ZBT.high){if(lastLow>=0&&i-lastLow<=ZBT.window&&lastLow>lastCross)ev.zbt.push({i,kind:'bull'});lastCross=i;}}
 // McClellan oscillator zero crossings (after the first 39 sessions)
 for(let i=40;i<n;i++){if(mco[i-1]<=0&&mco[i]>0)ev.mco.push({i,kind:'bull'});else if(mco[i-1]>=0&&mco[i]<0)ev.mco.push({i,kind:'bear'});}
 // Hindenburg Omen: many new highs and many new lows on the same day, highs not more than twice the lows, SPY above its close 50 sessions ago,
 // McClellan negative. A trigger starts a 30-session warning; a second trigger within 36 sessions marks it confirmed.
 const hoDays=[];for(let i=HO.trend;i<n;i++){const total=adv[i]+dec[i]+unch[i];if(!total||nh[i]===null||nl[i]===null||spy[i]===null||spy[i-HO.trend]===null)continue;
  if(nh[i]/total>=HO.share&&nl[i]/total>=HO.share&&nh[i]<=HO.ratio*nl[i]&&spy[i]>spy[i-HO.trend]&&mco[i]!==null&&mco[i]<0)hoDays.push(i);}
 for(let k=0;k<hoDays.length;k++){const i=hoDays[k],prev=hoDays[k-1];if(prev!==undefined&&i-prev<=HO.active)continue;const confirmed=hoDays.some(j=>j>i&&j-i<=HO.confirm);ev.ho.push({i,kind:'bear',confirmed});}
 // Titanic syndrome: new lows outnumber new highs within 7 sessions after SPY's 52-week closing high (once per run of highs)
 let lastHigh=-1,firedFor=-1;
 for(let i=0;i<n;i++){if(spy[i]!==null&&i>=TITANIC.year-1&&spy[i]>=maxBack(spy,i,TITANIC.year))lastHigh=i;
  if(lastHigh>=0&&i-lastHigh<=TITANIC.within&&nl[i]!==null&&nh[i]!==null&&nl[i]>nh[i]&&firedFor!==lastHigh){ev.titanic.push({i,kind:'bear'});firedFor=lastHigh;}}
 // A/D line divergence: SPY closes at a 3-month high while the A/D line stays under its own 3-month high, set at least 10 sessions earlier
 let lastDiv=-Infinity;
 for(let i=DIVERGENCE.look;i<n;i++){if(spy[i]===null||spy[i]<maxBack(spy,i,DIVERGENCE.look))continue;const at=argMaxBack(adl,i,DIVERGENCE.look);
  if(adl[i]<adl[at]&&i-at>=DIVERGENCE.minGap&&i-lastDiv>DIVERGENCE.rearm){ev.div.push({i,kind:'bear'});lastDiv=i;}}
 // net new highs (10-session average) changing sign
 for(let i=1;i<n;i++){const a=netAvg[i-1],b=netAvg[i];if(a===null||b===null)continue;if(a<=0&&b>0)ev.nhnl.push({i,kind:'bull'});else if(a>=0&&b<0)ev.nhnl.push({i,kind:'bear'});}
 const last=n-1,out=(id,list,extra)=>{const events=list.map(e=>({date:date[e.i],kind:e.kind,...(e.confirmed!==undefined?{confirmed:e.confirmed}:{})}));return {id,events,latest:events.at(-1)||null,fresh:!!list.length&&list.at(-1).i===last,...extra};};
 const hoLast=ev.ho.at(-1),hoTrig=hoDays.at(-1);
 const hlLast=lastHigh,titanicLast=ev.titanic.at(-1);
 const signals=n?[
  out('zbt',ev.zbt,{tone:ev.zbt.at(-1)&&last-ev.zbt.at(-1).i<=20?'bull':'neutral',value:{ema:ema[last],low:ZBT.low,high:ZBT.high,armed:lastLow>lastCross&&last-lastLow<ZBT.window,left:lastLow>=0?ZBT.window-(last-lastLow):null}}),
  out('mco',ev.mco,{tone:mco[last]===null?'neutral':mco[last]>0?'bull':'bear',value:{mco:mco[last],msi:msi[last]}}),
  out('ho',ev.ho,{tone:hoTrig!==undefined&&last-hoTrig<=HO.active?'bear':'neutral',value:{active:hoTrig!==undefined&&last-hoTrig<=HO.active,until:hoTrig!==undefined?date[Math.min(n-1,hoTrig+HO.active)]:null,confirmed:!!hoLast?.confirmed,lastTrigger:hoTrig!==undefined?date[hoTrig]:null,nh:nh[last],nl:nl[last]}}),
  out('titanic',ev.titanic,{tone:titanicLast&&last-titanicLast.i<=HO.active?'bear':'neutral',value:{watching:hlLast>=0&&last-hlLast<=TITANIC.within,sinceHigh:hlLast>=0?last-hlLast:null,nh:nh[last],nl:nl[last]}}),
  out('div',ev.div,{tone:ev.div.at(-1)&&last-ev.div.at(-1).i<=DIVERGENCE.rearm?'bear':'neutral',value:{adlOff:adl[last]-adl[argMaxBack(adl,last,DIVERGENCE.look)],spyAtHigh:spy[last]!==null&&spy[last]>=maxBack(spy,last,DIVERGENCE.look)}}),
  out('nhnl',ev.nhnl,{tone:netAvg[last]>0?'bull':netAvg[last]<0?'bear':'neutral',value:{net:net[last],avg:netAvg[last],nh:nh[last],nl:nl[last]}})
 ]:[];
 // per-session Hindenburg Omen series for the chart indicator (PENNY:BREADTH_HO_*, script-security.mjs): new highs / lows as a share of the
 // counted stocks, a qualifying day, the trigger (1, or 2 when confirmed) and the 30-session warning after it
 const hoSeries=rows.map((r,i)=>{const total=adv[i]+dec[i]+unch[i];return {date:date[i],nh:total&&nh[i]!==null?nh[i]/total:null,nl:total&&nl[i]!==null?nl[i]/total:null,qual:0,trig:0,warn:0};});
 for(const i of hoDays)hoSeries[i].qual=1;
 for(const e of ev.ho){hoSeries[e.i].trig=e.confirmed?2:1;for(let k=e.i;k<=Math.min(n-1,e.i+HO.active);k++)hoSeries[k].warn=1;}
 return {asOf:date[last]||null,count:n,signals,hoSeries};
}
