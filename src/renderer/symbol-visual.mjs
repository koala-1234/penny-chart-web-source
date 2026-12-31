// 3.2.92: round logo + small chart for the bookmark list and the symbol search (ported from Android 2.8.48 / 2.8.49 watch-row.mjs).
// Logos come from the main process (financial-data.cjs 'symbol:logos', cached on disk); the small chart uses only bars already stored on this PC.
import {call} from './toss-feed.mjs';
import {language} from './i18n.mjs';

/** What to ask for: {k:'crypto'|'stock', s} or null (indexes, futures, rates, currencies have no logo). */
export function logoSpec(symbol,{macro=false,market=''}={}){
 const s=String(symbol||'').toUpperCase();if(!s||macro||market==='MACRO')return null;
 let m=/^KRW-([A-Z0-9]{1,15})$/.exec(s)||/^([A-Z0-9]{2,15})USDT$/.exec(s)||/^([A-Z0-9]{2,10})-USD$/.exec(s);
 if(m)return {k:'crypto',s:m[1]};
 if(market==='CRYPTO')return /^[A-Z0-9]{1,15}$/.test(s)?{k:'crypto',s}:null;
 if(/^\d[0-9A-Z]{5}$/.test(s))return {k:'stock',s};
 if(/^[A-Z][A-Z0-9]{0,5}(?:\.[A-Z])?$/.test(s))return {k:'stock',s};
 return null;
}

/** One letter for the fallback circle: the ticker's first letter, or the name's when the ticker is a number (Korean codes). */
export function initialOf(symbol,name){
 const t=String(symbol||'').replace(/^KRW-/,'').replace(/USDT$/,''),n=String(name||'').trim();
 return (/^\d/.test(t)&&n?n:t||n||'?').slice(0,1).toUpperCase();
}

/** Closes of the last `limit` candles (needs 8) for the small chart; null when not enough is stored. */
export function sparkCloses(candles,limit=30){
 if(!Array.isArray(candles)||candles.length<8)return null;
 const out=candles.slice(-limit).map(c=>Number(c.close??c.closePrice)).filter(v=>Number.isFinite(v)&&v>0);
 return out.length>=8?out:null;
}

const SVG='http://www.w3.org/2000/svg';
/** The small chart as an SVG element (live price as the last point when given); null when it cannot be drawn. */
export function sparkSvg(closes,live,{w=46,h=18,pad=2}={}){
 const a=Array.isArray(closes)?closes.slice():[];if(Number.isFinite(live)&&live>0)a.push(live);if(a.length<2)return null;
 let min=Infinity,max=-Infinity;for(const v of a){if(v<min)min=v;if(v>max)max=v;}
 const span=max-min||1,step=(w-pad*2)/(a.length-1),pts=a.map((v,i)=>(pad+i*step).toFixed(1)+','+(h-pad-(v-min)/span*(h-pad*2)).toFixed(1)).join(' ');
 const svg=document.createElementNS(SVG,'svg');svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.setAttribute('class','sv-spark '+(a.at(-1)>=a[0]?'up':'down'));svg.setAttribute('aria-hidden','true');
 const line=document.createElementNS(SVG,'polyline');line.setAttribute('points',pts);svg.append(line);return svg;
}

// logos: one request per short burst of rows; answers (and "no logo") are kept for this run
const logos=new Map(),waiting=new Map();let queued=new Map(),timer=0;
const keyOf=spec=>spec.k+':'+spec.s;
function flush(){timer=0;const all=[...queued.values()];queued=new Map();for(let i=0;i<all.length;i+=6)ask(all.slice(i,i+6));}   // small batches: a slow logo host does not hold back the rest
function ask(batch){
 call('symbolLogos',{items:batch}).then(map=>{for(const spec of batch){const k=keyOf(spec),v=map?.[k];if(v!==undefined)logos.set(k,v);for(const cb of waiting.get(k)||[])cb(logos.get(k)||null);waiting.delete(k);}})
  .catch(()=>{for(const spec of batch)waiting.delete(keyOf(spec));});}
function logoFor(spec,cb){const k=keyOf(spec);if(logos.has(k)){cb(logos.get(k));return;}
 if(!waiting.has(k))waiting.set(k,[]);waiting.get(k).push(cb);if(!queued.has(k)&&waiting.get(k).length===1)queued.set(k,spec);if(!timer)timer=setTimeout(flush,40);}

/** A round icon: the logo when there is one, otherwise the initial on a grey circle. */
export function symbolIcon(symbol,name,opts={}){
 const el=document.createElement('span');el.className='sv-icon';el.textContent=initialOf(symbol,name);el.setAttribute('aria-hidden','true');
 const spec=logoSpec(symbol,opts);
 if(spec)logoFor(spec,uri=>{if(!uri)return;const img=new Image();img.alt='';img.decoding='async';img.onload=()=>{el.textContent='';el.classList.add('has-logo');if(spec.k==='stock'&&!/^\d/.test(spec.s))el.classList.add('plain');el.append(img);opts.onLogo?.(el);};img.src=uri;});
 return el;
}

// small charts: stored daily bars only (no network), kept 10 minutes per symbol
const sparks=new Map(),SPARK_TTL=600000;
export function sparkFor(symbol,cb){
 const hit=sparks.get(symbol);if(hit&&Date.now()-hit.at<SPARK_TTL){if(hit.closes!==undefined)cb(hit.closes);else hit.cbs.push(cb);return;}
 const entry={at:Date.now(),closes:undefined,cbs:[cb]};sparks.set(symbol,entry);
 call('getCachedHistory',{symbol,interval:'1d',limit:40,count:40,adjusted:true,background:true}).then(d=>sparkCloses(d?.candles||[])).catch(()=>null)
  .then(closes=>{entry.closes=closes;for(const f of entry.cbs)f(closes);entry.cbs=[];});
}

// 3.2.92: trading value and market cap for the symbol search, fetched ahead for the rows on screen.
// trading value = latest daily candle (Toss /api/v1/candles, stored bars as fallback) close x volume;
// market cap = shares outstanding (Toss /api/v1/stocks, 200 a call, cached 7 days in the main process) x that close,
// or the stored company data when Toss has no shares. Kept 10 minutes per symbol here.
const facts=new Map(),isKr=s=>/^\d[0-9A-Z]{5}$/.test(s);
function batcher(method,key,size){const wait=new Map();let queue=new Set(),timer=0;
 const flush=()=>{timer=0;const all=[...queue];queue=new Set();for(let i=0;i<all.length;i+=size){const part=all.slice(i,i+size);
  call(method,{symbols:part}).then(m=>{for(const s of part){for(const f of wait.get(s)||[])f(m?.[s]??null);wait.delete(s);}}).catch(()=>{for(const s of part){for(const f of wait.get(s)||[])f(null);wait.delete(s);}});}};
 return s=>new Promise(r=>{if(!/^[A-Z0-9][A-Z0-9.^-]{0,19}$/.test(s)){r(null);return;}if(!wait.has(s))wait.set(s,[]);wait.get(s).push(r);queue.add(s);if(!timer)timer=setTimeout(flush,60);});}
const storedOf=batcher('getFacts','facts',200),metaOf=batcher('compassMetadata','meta',40);
const lastBar=async s=>{try{const c=(await call('getCandles',{symbol:s,interval:'1d',count:2,limit:2,adjusted:true,background:true}))?.candles||[];
 const b=c.reduce((x,y)=>!x||Date.parse(y.timestamp??y.time)>Date.parse(x.timestamp??x.time)?y:x,null);const close=Number(b?.close??b?.closePrice),volume=Number(b?.volume??b?.accumulatedVolume);return close>0&&volume>0?{close,volume}:null;}catch{return null;}};
// network candles only for symbols with no stored daily bar, a few at a time so typing does not send a burst
let running=0;const jobs=[];const pump=()=>{while(running<4&&jobs.length){const j=jobs.shift();running++;j().finally(()=>{running--;pump();});}};
const finish=(s,entry,v,keep)=>{entry.v=v;for(const f of entry.cbs)f(v);entry.cbs=[];if(!keep)facts.delete(s);};
export function factsFor(symbol,cb,{isLive=()=>true}={}){
 const s=String(symbol||'').toUpperCase(),hit=facts.get(s);if(hit&&Date.now()-hit.at<SPARK_TTL){if(hit.v)cb(hit.v);else hit.cbs.push(cb);return;}
 const entry={at:Date.now(),v:null,cbs:[cb]};facts.set(s,entry);const cur=isKr(s)?'KRW':'USD';
 storedOf(s).then(async st=>{
  // one batch answers from disk: shares outstanding (download list "종목 정보") x the newest stored daily bar
  let close=Number(st?.close),vol=Number(st?.volume),fresh=st?.date&&Date.now()-Date.parse(st.date)<5*86400000;
  const value=async()=>{let cap=Number(st?.shares)>0&&close>0?Number(st.shares)*close:null;
   if(!cap){const m=await metaOf(s);cap=Number(m?.marketCap)>0?Number(m.marketCap):Number(m?.shares)>0&&close>0?Number(m.shares)*close:null;}
   return {turnover:close>0&&vol>0?close*vol:null,marketCap:cap,cur};};
  if(close>0&&vol>0&&fresh){finish(s,entry,await value(),true);return;}
  jobs.push(async()=>{if(!isLive()&&entry.cbs.length<=1&&!(close>0)){facts.delete(s);return;}   // the row left the screen before its turn
   const bar=await lastBar(s);if(bar){close=bar.close;vol=bar.volume;}finish(s,entry,await value(),!!bar||close>0);});
  setTimeout(pump,120);   // start after the rows are on screen
 });
}
/** 151억원 / 906.5조원 for won, $151M / $1.2B / $3.4T for dollars, '—' when unknown. */
export function fmtBig(v,cur){
 if(!Number.isFinite(v)||v<=0)return '—';
 if(cur==='KRW'&&language==='en'){const f=(x,d)=>x.toLocaleString('en-US',{maximumFractionDigits:d});if(v>=1e12)return '₩'+f(v/1e12,1)+'T';if(v>=1e9)return '₩'+f(v/1e9,1)+'B';if(v>=1e6)return '₩'+f(v/1e6,0)+'M';return '₩'+f(v/1e3,0)+'K';}
 if(cur==='KRW'){if(v>=1e12)return (v/1e12).toLocaleString('ko-KR',{maximumFractionDigits:1})+'조원';if(v>=1e8)return Math.round(v/1e8).toLocaleString('ko-KR')+'억원';return Math.round(v/1e4).toLocaleString('ko-KR')+'만원';}
 if(v>=1e12)return '$'+(v/1e12).toFixed(1)+'T';if(v>=1e9)return '$'+(v/1e9).toFixed(1)+'B';if(v>=1e6)return '$'+Math.round(v/1e6)+'M';if(v<1e3)return '<$1K';return '$'+Math.round(v/1e3)+'K';
}
