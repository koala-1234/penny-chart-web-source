import {t as l10n} from "./i18n.mjs";
// Penny formula: one JSON expression tree shared by the screener, alerts and the backtester.
// AI translates natural language into this tree; Penny validates and computes it. Only whitelisted nodes run, never code.
//
// value node : number | {field,back?} | {ind,period,of?,back?} | {fn,of,bars} | {math,left,right}
// boolean node: {op:'> < >= <= == !=',left,right} | {op:'crossAbove|crossBelow',left,right}
//               {op:'and|or',args:[...]} | {op:'not',arg} | {op:'consecutive|within',arg,bars}
export const FIELDS=['open','high','low','close','volume','hl2','hlc3','ohlc4'];
export const INDICATORS={sma:l10n("ui.0aa26227b1e2"),ema:l10n("ui.ae21118a803e"),rsi:'RSI',stdev:l10n("ui.d408ee92285e"),highest:l10n("ui.81a1dc26b9f0"),lowest:l10n("ui.a216da946986"),roc:l10n("ui.2efa5673b8b0"),atr:'ATR',bbUpper:l10n("ui.636d7a90adb9"),bbLower:l10n("ui.4957b13526eb"),macd:'MACD',macdSignal:l10n("ui.8b9ca00c6654")};
export const FUNCTIONS={avg:l10n("menus.99420e35a0a5"),max:l10n("ui.869e9feb1bb3"),min:l10n("ui.db9adb8ff1f4"),sum:l10n("ui.3dcb27eda186"),change:l10n("ui.2efa5673b8b0")};
const COMPARE=['>','<','>=','<=','==','!='],CROSS=['crossAbove','crossBelow'],LOGIC=['and','or'],MATH=['+','-','*','/'],EVENTS=['consecutive','within'];
export const LIMITS={depth:12,nodes:200,period:1000,bars:1000};
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const only=(node,keys,path,errs)=>{for(const k of Object.keys(node))if(!keys.includes(k))errs.push({path:path+'.'+k,message:l10n("ui.47839fceeab1"),allowed:keys});};
const int=(v,max)=>Number.isInteger(v)&&v>=1&&v<=max;

// ---- validation: returns [{path,message,allowed?}] (empty = valid) --------------------------------
export function validate(node,kind='bool'){
 const errs=[];let count=0;
 const value=(n,path,depth)=>{
  if(++count>LIMITS.nodes){errs.push({path,message:l10n("ui.8da871ddf1c0")});return;}
  if(depth>LIMITS.depth){errs.push({path,message:l10n("ui.d51d4b788d6d")});return;}
  if(typeof n==='number'){if(!Number.isFinite(n))errs.push({path,message:l10n("ui.2be78af190e9")});return;}
  if(!isObj(n)){errs.push({path,message:l10n("ui.5a571ea7767d")});return;}
  if('field' in n){only(n,['field','back'],path,errs);if(!FIELDS.includes(n.field))errs.push({path:path+'.field',message:l10n("ui.19ef94b70f5b"),allowed:FIELDS});if(n.back!==undefined&&!(Number.isInteger(n.back)&&n.back>=0&&n.back<=LIMITS.bars))errs.push({path:path+'.back',message:'0~'+LIMITS.bars+l10n("ui.4a2b840bfeef")});return;}
  if('ind' in n){only(n,['ind','period','of','back','mult','fast','slow','signal'],path,errs);if(!(n.ind in INDICATORS))errs.push({path:path+'.ind',message:l10n("ui.4ea34d20ae86"),allowed:Object.keys(INDICATORS)});
   if(n.ind==='macd'||n.ind==='macdSignal'){for(const k of ['fast','slow','signal'])if(n[k]!==undefined&&!int(n[k],LIMITS.period))errs.push({path:path+'.'+k,message:'1~'+LIMITS.period+l10n("ui.4a2b840bfeef")});}
   else if(!int(n.period,LIMITS.period))errs.push({path:path+'.period',message:l10n("ui.4ed04760447d")+LIMITS.period+l10n("ui.4a2b840bfeef")});
   if(n.mult!==undefined&&!(typeof n.mult==='number'&&n.mult>0&&n.mult<=10))errs.push({path:path+'.mult',message:l10n("ui.7f67b89e8ec2")});
   if(n.of!==undefined){if(n.ind==='atr')errs.push({path:path+'.of',message:l10n("ui.961d8c733011")});else value(n.of,path+'.of',depth+1);}
   if(n.back!==undefined&&!(Number.isInteger(n.back)&&n.back>=0&&n.back<=LIMITS.bars))errs.push({path:path+'.back',message:'0~'+LIMITS.bars+l10n("ui.4a2b840bfeef")});return;}
  if('fn' in n){only(n,['fn','of','bars','back'],path,errs);if(!(n.fn in FUNCTIONS))errs.push({path:path+'.fn',message:l10n("ui.a85bb3df1e7e"),allowed:Object.keys(FUNCTIONS)});if(!int(n.bars,LIMITS.bars))errs.push({path:path+'.bars',message:l10n("ui.cf613f907c07")+LIMITS.bars+l10n("ui.4a2b840bfeef")});if(n.of===undefined)errs.push({path:path+'.of',message:l10n("ui.ad3125c727f0")});else value(n.of,path+'.of',depth+1);return;}
  if('math' in n){only(n,['math','left','right'],path,errs);if(!MATH.includes(n.math))errs.push({path:path+'.math',message:l10n("ui.02d065cb7fe3"),allowed:MATH});value(n.left,path+'.left',depth+1);value(n.right,path+'.right',depth+1);return;}
  errs.push({path,message:l10n("ui.8ca017b7c49f")});
 };
 const bool=(n,path,depth)=>{
  if(++count>LIMITS.nodes){errs.push({path,message:l10n("ui.8da871ddf1c0")});return;}
  if(depth>LIMITS.depth){errs.push({path,message:l10n("ui.d51d4b788d6d")});return;}
  if(!isObj(n)||typeof n.op!=='string'){errs.push({path,message:l10n("ui.c5f88012dae5")});return;}
  if(COMPARE.includes(n.op)||CROSS.includes(n.op)){only(n,['op','left','right'],path,errs);value(n.left,path+'.left',depth+1);value(n.right,path+'.right',depth+1);return;}
  if(LOGIC.includes(n.op)){only(n,['op','args'],path,errs);if(!Array.isArray(n.args)||n.args.length<1||n.args.length>30){errs.push({path:path+'.args',message:l10n("ui.74664999aa8b")});return;}n.args.forEach((a,i)=>bool(a,path+'.args['+i+']',depth+1));return;}
  if(n.op==='not'){only(n,['op','arg'],path,errs);bool(n.arg,path+'.arg',depth+1);return;}
  if(EVENTS.includes(n.op)){only(n,['op','arg','bars'],path,errs);if(!int(n.bars,LIMITS.bars))errs.push({path:path+'.bars',message:l10n("ui.cf613f907c07")+LIMITS.bars+l10n("ui.4a2b840bfeef")});bool(n.arg,path+'.arg',depth+1);return;}
  errs.push({path:path+'.op',message:l10n("ui.1f9d5bd9a376"),allowed:[...COMPARE,...CROSS,...LOGIC,'not',...EVENTS]});
 };
 if(kind==='value')value(node,'$',0);else bool(node,'$',0);
 return errs;
}

// ---- series evaluation ------------------------------------------------------------------------------
const NA=NaN;
function field(bars,name){return bars.map(b=>name==='hl2'?(b.high+b.low)/2:name==='hlc3'?(b.high+b.low+b.close)/3:name==='ohlc4'?(b.open+b.high+b.low+b.close)/4:Number(b[name]));}
const shift=(a,n)=>n?a.map((_,i)=>i-n>=0?a[i-n]:NA):a;
function sma(a,p){const out=new Array(a.length).fill(NA);let sum=0,bad=0;for(let i=0;i<a.length;i++){const v=a[i];if(Number.isFinite(v))sum+=v;else bad++;if(i>=p){const o=a[i-p];if(Number.isFinite(o))sum-=o;else bad--;}if(i>=p-1&&!bad)out[i]=sum/p;}return out;}
function ema(a,p){const out=new Array(a.length).fill(NA),k=2/(p+1);let prev=NA,start=a.findIndex(Number.isFinite);if(start<0)return out;let seed=0,n=0;for(let i=start;i<a.length;i++){const v=a[i];if(!Number.isFinite(v)){continue;}if(n<p){seed+=v;n++;if(n===p){prev=seed/p;out[i]=prev;}}else{prev=prev+(v-prev)*k;out[i]=prev;}}return out;}
function rsi(a,p){const out=new Array(a.length).fill(NA);if(a.length<=p)return out;let g=0,l=0;for(let i=1;i<=p;i++){const d=a[i]-a[i-1];g+=Math.max(d,0);l+=Math.max(-d,0);}g/=p;l/=p;out[p]=l?100-100/(1+g/l):g?100:50;for(let i=p+1;i<a.length;i++){const d=a[i]-a[i-1];g=(g*(p-1)+Math.max(d,0))/p;l=(l*(p-1)+Math.max(-d,0))/p;out[i]=l?100-100/(1+g/l):g?100:50;}return out;}
function windowed(a,p,fn){const out=new Array(a.length).fill(NA);for(let i=p-1;i<a.length;i++){const w=a.slice(i-p+1,i+1);if(w.every(Number.isFinite))out[i]=fn(w);}return out;}
const stdev=(a,p)=>windowed(a,p,w=>{const m=w.reduce((s,x)=>s+x,0)/w.length;return Math.sqrt(w.reduce((s,x)=>s+(x-m)**2,0)/w.length);});
function atr(bars,p){const tr=bars.map((b,i)=>i?Math.max(b.high-b.low,Math.abs(b.high-bars[i-1].close),Math.abs(b.low-bars[i-1].close)):b.high-b.low),out=new Array(bars.length).fill(NA);if(bars.length<p)return out;let a=tr.slice(0,p).reduce((s,x)=>s+x,0)/p;out[p-1]=a;for(let i=p;i<bars.length;i++){a=(a*(p-1)+tr[i])/p;out[i]=a;}return out;}
const FN={avg:(a,p)=>sma(a,p),max:(a,p)=>windowed(a,p,w=>Math.max(...w)),min:(a,p)=>windowed(a,p,w=>Math.min(...w)),sum:(a,p)=>windowed(a,p,w=>w.reduce((s,x)=>s+x,0)),change:(a,p)=>a.map((v,i)=>i>=p&&a[i-p]?(v/a[i-p]-1)*100:NA)};
const num=(a,b,f)=>a.map((x,i)=>f(x,b[i]));

export function evaluate(node,bars,kind='bool'){
 const errs=validate(node,kind);if(errs.length)throw Object.assign(Error(l10n("ui.baa6f54cc15e")+errs[0].path+' '+errs[0].message),{errors:errs});
 const memo=new Map();
 const val=n=>{
  if(typeof n==='number')return new Array(bars.length).fill(n);
  const key=JSON.stringify(n);if(memo.has(key))return memo.get(key);let out;
  if('field' in n)out=shift(field(bars,n.field),n.back||0);
  else if('ind' in n){const base=n.of===undefined?field(bars,'close'):val(n.of),p=n.period;
   out=n.ind==='sma'?sma(base,p):n.ind==='ema'?ema(base,p):n.ind==='rsi'?rsi(base,p):n.ind==='stdev'?stdev(base,p):n.ind==='highest'?FN.max(n.of===undefined?field(bars,'high'):base,p):n.ind==='lowest'?FN.min(n.of===undefined?field(bars,'low'):base,p):n.ind==='roc'?FN.change(base,p):n.ind==='atr'?atr(bars,p)
    :n.ind==='bbUpper'||n.ind==='bbLower'?num(sma(base,p),stdev(base,p),(m,s)=>n.ind==='bbUpper'?m+(n.mult||2)*s:m-(n.mult||2)*s)
    :(()=>{const f=ema(base,n.fast||12),s=ema(base,n.slow||26),line=num(f,s,(x,y)=>x-y);return n.ind==='macd'?line:ema(line,n.signal||9);})();
   out=shift(out,n.back||0);}
  else if('fn' in n)out=shift(FN[n.fn](val(n.of),n.bars),n.back||0);
  else{const l=val(n.left),r=val(n.right);out=num(l,r,n.math==='+'?(x,y)=>x+y:n.math==='-'?(x,y)=>x-y:n.math==='*'?(x,y)=>x*y:(x,y)=>y?x/y:NA);}
  memo.set(key,out);return out;
 };
 const bool=n=>{
  const key='B'+JSON.stringify(n);if(memo.has(key))return memo.get(key);let out;
  if(COMPARE.includes(n.op)){const l=val(n.left),r=val(n.right);out=num(l,r,(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&(n.op==='>'?x>y:n.op==='<'?x<y:n.op==='>='?x>=y:n.op==='<='?x<=y:n.op==='=='?x===y:x!==y));}
  else if(CROSS.includes(n.op)){const l=val(n.left),r=val(n.right);out=l.map((x,i)=>i>0&&[x,r[i],l[i-1],r[i-1]].every(Number.isFinite)&&(n.op==='crossAbove'?l[i-1]<=r[i-1]&&x>r[i]:l[i-1]>=r[i-1]&&x<r[i]));}
  else if(n.op==='and'){const parts=n.args.map(bool);out=bars.map((_,i)=>parts.every(p=>p[i]));}
  else if(n.op==='or'){const parts=n.args.map(bool);out=bars.map((_,i)=>parts.some(p=>p[i]));}
  else if(n.op==='not'){out=bool(n.arg).map(v=>!v);}
  else{const a=bool(n.arg);out=a.map((_,i)=>{if(i<n.bars-1&&n.op==='consecutive')return false;let hit=n.op==='consecutive';for(let j=Math.max(0,i-n.bars+1);j<=i;j++){if(n.op==='consecutive'&&!a[j]){hit=false;break;}if(n.op==='within'&&a[j]){hit=true;break;}}return hit;});}
  memo.set(key,out);return out;
 };
 return kind==='value'?val(node):bool(node);
}
// Last-bar result (screener use).
export const test=(node,bars)=>{const s=evaluate(node,bars,'bool');return !!s[s.length-1];};
export const describe=node=>{
 const v=n=>typeof n==='number'?String(n):'field' in n?n.field+(n.back?'['+n.back+']':''):'ind' in n?n.ind.toUpperCase()+(n.period?'('+n.period+')':''):'fn' in n?n.fn+'('+v(n.of)+','+n.bars+')':'('+v(n.left)+' '+n.math+' '+v(n.right)+')';
 const b=n=>COMPARE.includes(n.op)||CROSS.includes(n.op)?v(n.left)+' '+n.op+' '+v(n.right):LOGIC.includes(n.op)?'('+n.args.map(b).join(n.op==='and'?' AND ':' OR ')+')':n.op==='not'?'NOT '+b(n.arg):n.op+'('+b(n.arg)+','+n.bars+')';
 return b(node);
};
// The screener's classic {field,op,value|other} rows as a formula tree.
const CLASSIC={price:{field:'close'},change:{fn:'change',of:{field:'close'},bars:1},volume:{field:'volume'},avgVolume:{fn:'avg',of:{field:'volume'},bars:60},relativeVolume:{math:'/',left:{field:'volume'},right:{fn:'avg',of:{field:'volume'},bars:60}},turnover:{math:'*',left:{field:'close'},right:{field:'volume'}},
 ema10:{ind:'ema',period:10},ema20:{ind:'ema',period:20},ema50:{ind:'ema',period:50},rsi:{ind:'rsi',period:14},adr:{math:'*',left:{fn:'avg',of:{math:'/',left:{math:'-',left:{field:'high'},right:{field:'low'}},right:{field:'close'}},bars:20},right:100},
 perf5:{fn:'change',of:{field:'close'},bars:5},perf20:{fn:'change',of:{field:'close'},bars:20},bbUpper:{ind:'bbUpper',period:20},bbLower:{ind:'bbLower',period:20}};
export function classicToFormula(conditions,logic='and'){
 const rows=(conditions||[]).filter(c=>CLASSIC[c.field]).map(c=>({op:c.op==='='?'==':c.op,left:structuredClone(CLASSIC[c.field]),right:c.other&&CLASSIC[c.other]?structuredClone(CLASSIC[c.other]):Number(c.value)}));
 return rows.length===1?rows[0]:{op:logic==='or'?'or':'and',args:rows};
}
