// 3.2.94 (user request): spread symbols like TradingView - "SPY/QQQ", "AAPL*2", "XLK-XLU". The chart asks for one symbol;
// this module splits it into its legs, asks the normal feed for each leg and combines the bars of the same time.
//   • '/' and '*' always work ("SPY/QQQ", "spy / qqq"). '+' and '-' need spaces ("XLK - XLU") because tickers such as
//     BRK-B or KRW-BTC contain a dash. A leg can also be a number ("SPY*10", "1/VIX").
//   • Each bar is computed field by field (open/open, close/close, ...); high/low are then widened to contain open and close.
//   • Live: every leg tick rebuilds the newest bar from the latest bar of each leg.
const LEG=/^(?:[A-Z0-9][A-Z0-9.^:]*(?:-[A-Z0-9]+)?|\d+(?:\.\d+)?)$/;
const OPS={'/':(a,b)=>b?a/b:NaN,'*':(a,b)=>a*b,'+':(a,b)=>a+b,'-':(a,b)=>a-b};
const NAMES={'/':'÷','*':'×','+':'+','-':'−'};
/** {a,b,op,symbol} for a spread expression, or null for an ordinary symbol. */
export function parseSpread(text){
 const s=String(text||'').trim().toUpperCase();if(!s||s.length>41)return null;
 let m=/^(.+?)\s*([/*])\s*(.+)$/.exec(s)||/^(.+?)\s+([+-])\s+(.+)$/.exec(s);if(!m)return null;
 const a=m[1].trim(),b=m[3].trim(),op=m[2];
 if(!LEG.test(a)||!LEG.test(b)||isNum(a)&&isNum(b))return null;
 return {a,b,op,symbol:a+(op==='/'||op==='*'?op:' '+op+' ')+b};
}
const isNum=x=>/^\d+(?:\.\d+)?$/.test(x);
export const spreadName=p=>p?p.a+' '+NAMES[p.op]+' '+p.b:'';
const exchangeOf=(leg,fallback)=>/^\d[0-9A-Z]{5}$/.test(leg)||/^KOS(PI|DAQ)$/.test(leg)?'KRX':/^KRW-/.test(leg)?'UPBIT':/USDT$/.test(leg)?'BINANCE':fallback&&fallback!=='KRX'?fallback:'US';
function bar(x,y,op){
 const f=OPS[op],o=f(x.open,y.open),c=f(x.close,y.close);let h=f(x.high,y.high),l=f(x.low,y.low);
 if(![o,c].every(Number.isFinite))return null;if(!Number.isFinite(h))h=Math.max(o,c);if(!Number.isFinite(l))l=Math.min(o,c);
 if(h<l)[h,l]=[l,h];const r=v=>+v.toPrecision(6);   // 1.10019 instead of 1.1001932 on the price axis
 return {time:x.time??y.time,open:r(o),high:r(Math.max(h,o,c)),low:r(Math.min(l,o,c)),close:r(c),volume:0};
}
const constant=(v,time)=>({time,open:v,high:v,low:v,close:v,volume:0});
/** Combined bars: one per time both legs have (a number leg matches every bar). */
export function combineBars(a,b,op){
 const A=Array.isArray(a)?a:[],B=Array.isArray(b)?b:[];
 if(typeof a==='number')return B.map(y=>bar(constant(a,y.time),y,op)).filter(Boolean);
 if(typeof b==='number')return A.map(x=>bar(x,constant(b,x.time),op)).filter(Boolean);
 const byTime=new Map(B.map(y=>[y.time,y]));const out=[];
 for(const x of A){const y=byTime.get(x.time);if(!y)continue;const r=bar(x,y,op);if(r)out.push(r);}
 return out.sort((p,q)=>p.time-q.time);
}
const rows=r=>Array.isArray(r)?r:r?.bars||[];
export class SpreadFeed{
 /** route(req) gives the feed for one leg's request. */
 constructor(route){this.route=route;this.last=new Map();}
 legs(req,p){return [p.a,p.b].map(leg=>isNum(leg)?Number(leg):{...req,symbol:leg,exchange:exchangeOf(leg,req.exchange)});}
 remember(req,p,A,B){const k=p.symbol+'|'+req.interval;const e=this.last.get(k)||{};if(Array.isArray(A)&&A.length)e.a=A.at(-1);if(Array.isArray(B)&&B.length)e.b=B.at(-1);this.last.set(k,e);}
 async getBars(req){const p=parseSpread(req.symbol);const [la,lb]=this.legs(req,p);
  const [A,B]=await Promise.all([la,lb].map(l=>typeof l==='number'?l:this.route(l).getBars(l).then(rows)));
  this.remember(req,p,A,B);const out=combineBars(A,B,p.op);if(!out.length)throw Error(spreadName(p)+': 두 종목의 같은 시간 봉이 없습니다.');return out;}
 async getBarsPage(req){const p=parseSpread(req.symbol);const [la,lb]=this.legs(req,p);
  const page=l=>{if(typeof l==='number')return Promise.resolve({bars:l,hasMore:true});const f=this.route(l);return f.getBarsPage?f.getBarsPage(l):f.getBars(l).then(r=>({bars:rows(r),hasMore:false}));};
  const [A,B]=await Promise.all([page(la),page(lb)]);const bars=combineBars(A.bars,B.bars,p.op);
  return {bars,hasMore:!!(A.hasMore&&B.hasMore)&&bars.length>0,nextBefore:bars[0]?.time};}
 subscribeBars(req,onBar,opts={}){const p=parseSpread(req.symbol),k=p.symbol+'|'+req.interval,[la,lb]=this.legs(req,p),offs=[];
  const emit=()=>{const e=this.last.get(k)||{};const x=typeof la==='number'?la:e.a,y=typeof lb==='number'?lb:e.b;if(x===undefined||y===undefined)return;
   const t=Math.max(typeof x==='number'?-Infinity:x.time,typeof y==='number'?-Infinity:y.time);
   // a leg that has not ticked in the newest bucket counts with its last close
   const X=typeof x==='number'?constant(x,t):x.time===t?x:constant(x.close,t),Y=typeof y==='number'?constant(y,t):y.time===t?y:constant(y.close,t);
   const r=bar(X,Y,p.op);if(r)onBar(r);};
  for(const [l,side] of [[la,'a'],[lb,'b']]){if(typeof l==='number')continue;
   offs.push(this.route(l).subscribeBars(l,b=>{const e=this.last.get(k)||{};e[side]=b;this.last.set(k,e);emit();},{onResync:opts.onResync}));}
  return ()=>{for(const off of offs)try{off?.();}catch{}};}
}
