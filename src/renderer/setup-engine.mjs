import {t as l10n} from "./i18n.mjs";
// Penny "자리 판정" engine: score + grade + current setup state, computed from plain OHLCV bars (no DOM, no network).
//   preset (weights)  ->  six component scores (0-100)  ->  weighted score / grade  ->  state ("눌림 진입", "돌파 준비" ...)
// Score and state are separate on purpose: the same 82 points can be a pullback entry or an overheated breakout.
// Anything that cannot be computed from the given bars is returned as null / "데이터 부족" - never guessed.
import {evaluate as evalFormula,validate as validateFormula} from './formula.mjs';
import {stageScore} from './stage-score.mjs';
export const MAX_EXTRAS=8;
// 3.2.87: 'stage' (Penny Stage Score, stage-score.mjs) is a seventh component. Every preset carries it (0 in the old four) so
// the weight sliders and sanitize() keep it; the stage preset scores with it alone and reports the Weinstein stage as the state.
export const PRESETS={
 elite:{name:l10n("ui.7ca1e33257b3"),weights:{trend:25,mtf:20,momentum:15,volume:15,structure:15,volatility:10,stage:0}},
 minervini:{name:l10n("ui.62456ce62951"),weights:{trend:30,mtf:10,momentum:10,volume:20,structure:20,volatility:10,stage:0}},
 momentum:{name:l10n("ui.75db87a05fa8"),weights:{trend:20,mtf:15,momentum:30,volume:15,structure:10,volatility:10,stage:0}},
 swing:{name:l10n("ui.25a5439e5f25"),weights:{trend:25,mtf:15,momentum:15,volume:10,structure:25,volatility:10,stage:0}},
 stage:{name:l10n('setup.preset.stage'),kind:'stage',weights:{trend:0,mtf:0,momentum:0,volume:0,structure:0,volatility:0,stage:100}}
};
// a Weinstein stage as one of the existing state codes, so the 종합판정 entry scores (judge-engine.mjs) read it unchanged
const STAGE_CODE={1:'base',2:'trend',3:'weakening',4:'downtrend'};
function stageState(st){
 const code=st.stage===2&&st.freshBreakout?'breakout':st.stage===4&&st.freshBreakdown?'breakdown':STAGE_CODE[st.stage]||'range';
 const mark=v=>v>0?'✓':v<0?'✗':'·';
 const reasons=[l10n('setup.stage.'+st.stage)+' · '+st.score+'/10 · '+st.stageBars+l10n('setup.stage.bars'),...st.rows.map(r=>mark(r.value)+' '+l10n('setup.stage.row.'+r.key))];
 if(!st.hasBench)reasons.push(l10n('setup.stage.noBench'));
 return {state:l10n('setup.stage.'+st.stage),code,reasons};
}
export const DEFAULT_GRADES=[85,70,55,40]; // lower bounds of S, A, B, C (everything below is D)
export const gradeOf=(score,cuts=DEFAULT_GRADES)=>score>=cuts[0]?'S':score>=cuts[1]?'A':score>=cuts[2]?'B':score>=cuts[3]?'C':'D';
// Thresholds of the 자리 판정 rules. Every one of them can be changed in Options > 자리 판정.
export const DEFAULT_THRESHOLDS={lookback:40,volBreak:1.3,rsiHot:75,stretchHot:3,pullbackTouch:1.2,pullbackRsiLow:38,pullbackRsiHigh:62,nearHigh:4,contraction:.85,vcpContraction:.7,breakdownBars:3};
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const last=a=>a[a.length-1];
export function sma(v,n){const o=Array(v.length).fill(null);let s=0;for(let i=0;i<v.length;i++){s+=v[i];if(i>=n)s-=v[i-n];if(i>=n-1)o[i]=s/n;}return o;}
export function ema(v,n){const o=Array(v.length).fill(null),k=2/(n+1);let p=null;for(let i=0;i<v.length;i++){if(i===n-1){p=v.slice(0,n).reduce((a,b)=>a+b,0)/n;o[i]=p;}else if(i>=n){p=v[i]*k+p*(1-k);o[i]=p;}}return o;}
export function rsi(c,n=14){const o=Array(c.length).fill(null);let g=0,l=0;for(let i=1;i<c.length;i++){const d=c[i]-c[i-1],up=Math.max(d,0),dn=Math.max(-d,0);if(i<=n){g+=up;l+=dn;if(i===n){g/=n;l/=n;o[i]=l===0?100:100-100/(1+g/l);}}else{g=(g*(n-1)+up)/n;l=(l*(n-1)+dn)/n;o[i]=l===0?100:100-100/(1+g/l);}}return o;}
export function atr(b,n=14){const tr=b.map((x,i)=>i?Math.max(x.high-x.low,Math.abs(x.high-b[i-1].close),Math.abs(x.low-b[i-1].close)):x.high-x.low);return ema(tr,n);}
const slope=(a,n=10)=>{const e=a.length-1;return a[e]!=null&&a[e-n]!=null&&a[e-n]!==0?(a[e]-a[e-n])/Math.abs(a[e-n]):null;};
const hi=(b,from,to)=>Math.max(...b.slice(from,to).map(x=>x.high)),lo=(b,from,to)=>Math.min(...b.slice(from,to).map(x=>x.low));
// swing pivots: a bar whose high/low is the extreme of +-w neighbours
export function pivots(b,w=3){const H=[],L=[];for(let i=w;i<b.length-w;i++){let h=true,l=true;for(let k=1;k<=w;k++){if(b[i].high<=b[i-k].high||b[i].high<b[i+k].high)h=false;if(b[i].low>=b[i-k].low||b[i].low>b[i+k].low)l=false;}if(h)H.push({i,price:b[i].high,time:b[i].time});if(l)L.push({i,price:b[i].low,time:b[i].time});}return {highs:H,lows:L};}
function aggregate(b,k){const o=[];for(let i=b.length%k;i+k<=b.length;i+=k){const g=b.slice(i,i+k);o.push({time:g[0].time,open:g[0].open,high:Math.max(...g.map(x=>x.high)),low:Math.min(...g.map(x=>x.low)),close:last(g).close,volume:g.reduce((s,x)=>s+(x.volume||0),0)});}return o;}
// volume by price ("매물대"): each bar spreads its volume over the price bins its range touches
export function volumeProfile(b,{lookback=120,bins=24}={}){
 const s=b.slice(-lookback);if(s.length<20)return null;const min=Math.min(...s.map(x=>x.low)),max=Math.max(...s.map(x=>x.high));if(!(max>min))return null;
 const step=(max-min)/bins,vol=Array(bins).fill(0);
 for(const x of s){const a=Math.min(bins-1,Math.floor((x.low-min)/step)),z=Math.min(bins-1,Math.floor((x.high-min)/step)),n=z-a+1;for(let i=a;i<=z;i++)vol[i]+=(x.volume||0)/n;}
 const total=vol.reduce((p,q)=>p+q,0)||1,center=i=>min+step*(i+.5),order=vol.map((v,i)=>i).sort((p,q)=>vol[q]-vol[p]),poc=order[0];
 // value area = the busiest bins that hold 70% of the volume, grown outward from the POC
 let acc=vol[poc],loI=poc,hiI=poc;while(acc/total<.7&&(loI>0||hiI<bins-1)){const dn=loI>0?vol[loI-1]:-1,up=hiI<bins-1?vol[hiI+1]:-1;if(up>=dn){hiI++;acc+=vol[hiI];}else{loI--;acc+=vol[loI];}}
 const price=last(b).close,nodes=order.filter(i=>vol[i]>=vol[poc]*.6).slice(0,4).map(i=>({price:+center(i).toFixed(4),share:+(vol[i]/total*100).toFixed(1)})).sort((p,q)=>q.price-p.price);
 const above=nodes.filter(n=>n.price>price).at(-1)||null,below=nodes.find(n=>n.price<=price)||null;
 return {poc:+center(poc).toFixed(4),valueAreaHigh:+(min+step*(hiI+1)).toFixed(4),valueAreaLow:+(min+step*loI).toFixed(4),nodes,nearestAbove:above,nearestBelow:below,lookbackBars:s.length,priceInValueArea:price>=min+step*loI&&price<=min+step*(hiI+1)};
}
// Minervini "trend template": 7 checks computable from price alone (relative strength needs an index series, reported as unavailable)
export function trendTemplate(b){
 if(b.length<200)return {available:false,reason:l10n("ui.ee6849bc51e0")+b.length+l10n("ui.6add0290e54a")};
 const c=b.map(x=>x.close),s50=sma(c,50),s150=sma(c,150),s200=sma(c,200),e=c.length-1,p=last(c),yr=b.slice(-252),lo52=Math.min(...yr.map(x=>x.low)),hi52=Math.max(...yr.map(x=>x.high));
 const checks=[[l10n("ui.7844edfbb97f"),p>s150[e]&&p>s200[e]],[l10n("ui.9b4705cd3489"),s150[e]>s200[e]],[l10n("ui.5976b8a17e1e"),s200[e-20]!=null&&s200[e]>s200[e-20]],[l10n("ui.35af848ae01a"),s50[e]>s150[e]&&s150[e]>s200[e]],[l10n("ui.f14cab66921a"),p>s50[e]],[l10n("ui.f15a231c8299"),p>=lo52*1.3],[l10n("ui.c69a03895c15"),p>=hi52*.75]];
 return {available:true,passed:checks.filter(x=>x[1]).length,total:checks.length,checks:checks.map(([name,ok])=>({name,ok})),high52:hi52,low52:lo52,values:{price:p,sma50:s50[e],sma150:s150[e],sma200:s200[e],sma200Month:s200[e-20],sma200Months5:e>=300?s200[e-100]:null},relativeStrength:l10n("ui.a82264e1bf56"),shortHistory:b.length<252};
}
function scoreParts(b){
 const c=b.map(x=>x.close),v=b.map(x=>x.volume||0),e=c.length-1,p=c[e],e20=ema(c,20),e50=ema(c,50),s200=sma(c,200),r=rsi(c),a=atr(b),parts={},why=[];
 // trend: alignment + slope
 {let sc=0,max=0;const add=(w,ok)=>{max+=w;if(ok)sc+=w;};if(e20[e]!=null&&e50[e]!=null){add(20,p>e20[e]);add(25,e20[e]>e50[e]);add(15,p>e50[e]);add(15,slope(e20,5)>0);add(10,slope(e50,10)>0);if(s200[e]!=null){add(15,e50[e]>s200[e]);}parts.trend=Math.round(sc/max*100);why.push(l10n("ui.c4a3b40e1335")+(parts.trend>=70?l10n("ui.df696ec4df03"):parts.trend>=40?l10n("ui.2741fc029984"):l10n("ui.24bb15fe9196")));}else parts.trend=null;}
 // multi-scale direction: 1x, 5x, 20x bars each judged by their own EMA10 vs EMA20 and close vs EMA20
 {let agree=0,n=0;for(const k of [1,5,20]){const g=k===1?b:aggregate(b,k);if(g.length<25)continue;const cc=g.map(x=>x.close),f=ema(cc,10),s=ema(cc,20),q=cc.length-1;n++;if(f[q]>s[q]&&cc[q]>s[q])agree++;}parts.mtf=n?Math.round(agree/n*100):null;parts.mtfText=n?agree+'/'+n+l10n("ui.bd0ac8fdbcf6"):null;}
 // momentum
 {if(r[e]!=null){const R=r[e];let sc=R>=50&&R<=70?85:R>70?(R>80?45:65):R>=40?55:25;const m=macd(c);if(m){sc+=(m.hist>0?8:-8)+(m.rising?7:-7);}const roc=c[e-20]?c[e]/c[e-20]-1:0;sc+=roc>0?5:-5;parts.momentum=clamp(Math.round(sc));parts.rsi=Math.round(R);}else parts.momentum=null;}
 // volume: accumulation (up-volume vs down-volume, last 20) + recent activity vs 50-bar average
 {if(b.length>=50){const w=b.slice(-20);let up=0,dn=0;for(const x of w){if(x.close>=x.open)up+=x.volume||0;else dn+=x.volume||0;}const ratio=up/Math.max(1,up+dn),avg5=v.slice(-5).reduce((s,x)=>s+x,0)/5,avg50=v.slice(-50).reduce((s,x)=>s+x,0)/50,act=avg50?avg5/avg50:1;parts.volume=clamp(Math.round(ratio*70+Math.min(act,1.8)/1.8*30));parts.volumeRatio=+act.toFixed(2);parts.upDownVolume=+ratio.toFixed(2);}else parts.volume=null;}
 // structure: higher highs / higher lows among the last swing pivots
 {const pv=pivots(b,3),H=pv.highs.slice(-3),L=pv.lows.slice(-3);if(H.length>=2&&L.length>=2){const hh=H.every((x,i)=>!i||x.price>H[i-1].price),hl=L.every((x,i)=>!i||x.price>L[i-1].price),lh=H.every((x,i)=>!i||x.price<H[i-1].price),ll=L.every((x,i)=>!i||x.price<L[i-1].price);let sc=50+(hh?20:0)+(hl?25:0)-(lh?20:0)-(ll?25:0);if(p>last(H).price)sc+=10;if(p<last(L).price)sc-=15;parts.structure=clamp(sc);parts.swing={higherHighs:hh,higherLows:hl,lastHigh:last(H).price,lastLow:last(L).price};}else parts.structure=null;}
 // volatility: contraction before expansion is good, being stretched far above the 20 EMA is not
 {if(a[e]!=null&&e20[e]!=null&&b.length>=40){const rangeNow=avgRange(b.slice(-10)),rangePrev=avgRange(b.slice(-30,-10)),contraction=rangePrev?rangeNow/rangePrev:1,stretch=(p-e20[e])/a[e];let sc=70+(contraction<.8?15:contraction>1.3?-15:0)-(stretch>3?35:stretch>2?15:0)-(stretch<-2?10:0);parts.volatility=clamp(Math.round(sc));parts.atrPercent=+(a[e]/p*100).toFixed(2);parts.contraction=+contraction.toFixed(2);parts.stretchAtr=+stretch.toFixed(2);}else parts.volatility=null;}
 return parts;
}
const avgRange=s=>s.reduce((t,x)=>t+(x.high-x.low),0)/Math.max(1,s.length);
function macd(c){const f=ema(c,12),s=ema(c,26),m=c.map((_,i)=>f[i]!=null&&s[i]!=null?f[i]-s[i]:null),idx=m.findIndex(x=>x!=null);if(idx<0)return null;const sig=ema(m.slice(idx),9),h=m.map((_,i)=>i>=idx&&sig[i-idx]!=null?m[i]-sig[i-idx]:null),e=c.length-1;return h[e]==null||h[e-1]==null?null:{hist:h[e],rising:h[e]>h[e-1]};}
// the current "자리": one label with the reasons that produced it
export function classify(b,parts,T=DEFAULT_THRESHOLDS){
 const c=b.map(x=>x.close),e=c.length-1,p=c[e],e20=ema(c,20),e50=ema(c,50),r=rsi(c),a=atr(b),v=b.map(x=>x.volume||0);
 if(b.length<60||e20[e]==null||e50[e]==null)return {state:l10n("ui.0bafa3ac42e3"),code:'insufficient',reasons:[l10n("ui.2326c4982f58")+b.length+l10n("ui.d469e7f03261")]};
 const prior=Math.min(T.lookback,b.length-2),resistance=hi(b,e-prior,e),support=lo(b,e-prior,e),avgV=v.slice(-21,-1).reduce((s,x)=>s+x,0)/20||1,recentV=Math.max(...v.slice(-3))/avgV,distHigh=(resistance-p)/resistance;
 const up=e20[e]>e50[e]&&p>e50[e],downTrend=p<e50[e]&&e20[e]<e50[e],stretch=a[e]?(p-e20[e])/a[e]:0,touched=b.slice(-3).some(x=>x.low<=e20[e]*(1+T.pullbackTouch/100)&&x.close>=e20[e]*.99),contraction=parts.contraction??1;
 const R=r[e];
 let state,code;const reasons=[];
 if(p<e50[e]&&b.slice(-T.breakdownBars).every(x=>x.close<e50[e])&&e50[e]<(e50[e-5]??e50[e])){state=l10n("ui.8a90fd1b3fe8");code='breakdown';reasons.push(l10n("ui.8803fabd2dbc")+T.breakdownBars+l10n("ui.90d83ab4876c"));}
 else if(p>resistance&&recentV>=T.volBreak&&up){state=l10n("ui.9021bdf792c0");code='breakout';reasons.push(l10n("ui.ec40a76f8a90")+prior+l10n("ui.81a2f1d4f46e")+fmt(resistance)+l10n("ui.04d3b2396b33"),l10n("ui.a7731ceb9a22")+recentV.toFixed(1)+l10n("ui.61569786dba5"));}
 else if((R>T.rsiHot||stretch>T.stretchHot)&&up){state=l10n("ui.1c9ca0ede7c0");code='overheated';reasons.push(R>T.rsiHot?'RSI '+Math.round(R)+' ('+T.rsiHot+l10n("ui.4dc452e54667"):l10n("ui.1b16ce403ad6")+stretch.toFixed(1)+l10n("ui.4d20bac829db"));}
 else if(up&&touched&&p>=e20[e]*.99&&R>=T.pullbackRsiLow&&R<=T.pullbackRsiHigh){state=l10n("ui.e4bbfeddba27");code='pullback';reasons.push(l10n("ui.f6696eef4fc4"),'RSI '+Math.round(R)+l10n("ui.634efca5e5e3"));}
 else if(up&&distHigh<=T.nearHigh/100&&contraction<T.contraction){const vcp=parts.structure>=60&&contraction<T.vcpContraction;state=vcp?l10n("ui.65577d5e61aa"):l10n("ui.4b749735e396");code=vcp?'base':'setup';reasons.push(l10n("ui.83193f4764bb")+(distHigh*100).toFixed(1)+'%',l10n("ui.ef62e19d63b1")+Math.round(contraction*100)+l10n("ui.951d494eb8b1"));}
 else if(up&&p>=e20[e]&&slope(e20,5)>0){state=l10n("ui.6b12b7422c2f");code='trend';reasons.push(l10n("ui.68252a075886"));}
 else if(p<e20[e]&&e20[e]>e50[e]){state=l10n("ui.7fb0824bd1f8");code='weakening';reasons.push(l10n("ui.c51f42fe702d"));}
 else if(downTrend){state=l10n("ui.8162aeb29e0a");code='downtrend';reasons.push(l10n("ui.6dc264b2ac3d"));}
 else{state=l10n("ui.81ac12306f9f");code='range';reasons.push(l10n("ui.3a3db7bfe73c"));}
 return {state,code,reasons,levels:{resistance:+resistance.toFixed(4),support:+support.toFixed(4),ema20:+e20[e].toFixed(4),ema50:+e50[e].toFixed(4),invalidation:+(code==='pullback'?Math.min(e50[e],lo(b,e-5,e+1)):support).toFixed(4)}};
}
const fmt=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
export function evaluate(bars,{preset='elite',weights,thresholds,grades,extras,bench}={}){
 const b=(bars||[]).filter(x=>x&&Number.isFinite(x.close)).map(x=>({time:x.time,open:+x.open,high:+x.high,low:+x.low,close:+x.close,volume:+x.volume||0}));
 const P=PRESETS[preset]||PRESETS.elite,W={...P.weights,...(weights||{})},custom=(Array.isArray(extras)?extras:[]).slice(0,MAX_EXTRAS);
 for(const x of custom)if(!(x.id in W))W[x.id]=0;
 if(b.length<30)return {ok:false,reason:l10n("ui.c186ecf09e14")+b.length+l10n("ui.d469e7f03261")};
 const T={...DEFAULT_THRESHOLDS,...(thresholds||{})},cuts=Array.isArray(grades)&&grades.length===4?grades:DEFAULT_GRADES,parts=scoreParts(b),extraNotes={};
 for(const x of custom){ // custom items: a Penny-formula condition, scored by how many of the last N bars satisfy it
  try{const errs=validateFormula(x.formula,'bool');if(errs.length)throw Error(errs[0].path+' '+errs[0].message);const s=evalFormula(x.formula,b,'bool'),k=Math.min(Math.max(1,Math.round(x.lookback)||1),s.length);let hits=0;for(let i=s.length-k;i<s.length;i++)if(s[i])hits++;parts[x.id]=Math.round(hits/k*100);}catch(e){parts[x.id]=null;extraNotes[x.id]=e.message;}
 }
 // stage: only computed when it counts (weight > 0) or the stage preset is on; bench = benchmark daily bars for Mansfield RS (optional)
 let stage=null;if(W.stage>0||P.kind==='stage'){stage=stageScore(b,{bench});parts.stage=stage.ok?stage.score*10:null;}else parts.stage=null;
 const used=Object.keys(W).filter(k=>parts[k]!=null&&W[k]>0),total=used.reduce((s,k)=>s+W[k],0);
 const score=total?Math.round(used.reduce((s,k)=>s+parts[k]*W[k],0)/total):null,grade=score==null?null:gradeOf(score,cuts),base=classify(b,parts,T);
 const state=P.kind==='stage'&&stage?.ok&&base.code!=='insufficient'?{...base,...stageState(stage)}:base;
 const missing=Object.keys(W).filter(k=>parts[k]==null&&!(k==='stage'&&!(W.stage>0)));
 return {ok:true,settings:{preset,weights:W,thresholds:T,grades:cuts},preset,presetName:P.name,bars:b.length,lastTime:last(b).time,price:last(b).close,score,grade,bull:score,bear:score==null?null:100-score,components:Object.fromEntries(Object.keys(W).map(k=>{const x=custom.find(c=>c.id===k);return [k,x?{weight:W[k],score:parts[k],name:x.name,custom:true,lookback:x.lookback||1,...(extraNotes[k]?{error:extraNotes[k]}:{})}:{weight:W[k],score:parts[k]}];})),details:{rsi:parts.rsi,multiScale:parts.mtfText,volumeVsAvg:parts.volumeRatio,upDownVolume:parts.upDownVolume,atrPercent:parts.atrPercent,contraction:parts.contraction,stretchAtr:parts.stretchAtr,swing:parts.swing},missingComponents:missing,state:state.state,stateCode:state.code,stateReasons:state.reasons,levels:state.levels||null,volumeProfile:volumeProfile(b),trendTemplate:trendTemplate(b),stage,summary:(grade?grade+l10n("ui.f3479ed4be94")+score+l10n("menus.13b99d486a74"):'')+state.state};
}
