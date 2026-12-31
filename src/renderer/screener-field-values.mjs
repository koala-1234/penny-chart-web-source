import {valuationOf,sameCurrency} from './valuation.mjs';import {fieldInfo} from './screener-fields.mjs';import {usedFields} from './screener-filter-model.mjs';import {sctrRaw,sctrPercentile} from './sctr.mjs';import {stageRun,barsPerWeek} from './stage-rules.mjs';
const average=a=>a.length&&a.every(Number.isFinite)?a.reduce((s,v)=>s+v,0)/a.length:null;
const divide=(a,b,scale=1)=>Number.isFinite(a)&&Number.isFinite(b)&&b!==0?a/b*scale:null;
const percentage=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b!==0?(a/b-1)*100:null;
function ma(closes,n,method='sma',shift=0){const c=shift?closes.slice(0,-shift):closes;if(c.length<n)return null;if(method==='sma')return average(c.slice(-n));let v=average(c.slice(0,n));for(const close of c.slice(n))v+=(close-v)*2/(n+1);return v;}
const periodFormats=new Map(),periodFormat=zone=>{let f=periodFormats.get(zone);if(!f)periodFormats.set(zone,f=new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}));return f;};
function periodBars(bars,kind,market){if(!bars.length)return [];const zone=market==='KR'?'Asia/Seoul':'America/New_York',format=periodFormat(zone),parts=time=>{const p=format.formatToParts(new Date(time*1000));return Object.fromEntries(p.map(x=>[x.type,x.value]));},last=parts(bars.at(-1).time),date=Date.UTC(+last.year,+last.month-1,+last.day);let start;if(kind==='week'){const day=new Date(date).getUTCDay();start=date-((day+6)%7)*86400000;}else start=Date.UTC(+last.year,+last.month-1,1);return bars.filter(b=>{const p=parts(b.time);return Date.UTC(+p.year,+p.month-1,+p.day)>=start;});}
export function fieldValues(row,groups,{financial=null,watch=null}={}){
 const bars=row.bars||[],b=bars.at(-1),closes=bars.map(b=>b.close),requested=usedFields(groups),values={...row.values,...(financial?.values||{}),symbol:row.symbol,companyName:financial?.values?.companyName||row.name||row.symbol,exchange:financial?.exchange||row.exchange,currency:financial?.currency||row.currency||(/^(KRW-|\d)/.test(row.symbol)?'KRW':'USD'),inWatchlist:watch?watch.has(row.symbol):null,watchTags:Array.isArray(row.tags)?row.tags.join(', '):row.tags||null};
 const newest=values.epsY1,oldest=values.epsY4;values.epsY3CAGR=Number.isFinite(newest)&&Number.isFinite(oldest)&&newest>0&&oldest>0?(Math.pow(newest/oldest,1/3)-1)*100:null;
 if(!b)return values;const price=b.close;
 for(const id of requested){const f=fieldInfo(id);if(f.source!=='bars')continue;const n=f.period||1,tail=bars.slice(-n);if(bars.length<(f.minBars||f.bars||n)){values[id]=null;continue;}let v=null;
  switch(f.calc){
   case 'cachedMetric':v=row.values?.[f.metric]??null;break;
   case 'price':v=price;break;case 'open':case 'high':case 'low':case 'volume':v=b[f.calc];break;
   case 'change':v=percentage(price,closes.at(-2));break;case 'changeAmount':v=price-closes.at(-2);break;
   case 'gapPct':v=percentage(b.open,closes.at(-2));break;case 'gapAmount':v=b.open-closes.at(-2);break;case 'dcr':v=divide(price-b.low,b.high-b.low,100);break;case 'turnover':v=price*b.volume;break;
   case 'high52':v=Math.max(...tail.map(b=>b.high));break;case 'low52':v=Math.min(...tail.map(b=>b.low));break;case 'above52Low':v=percentage(price,Math.min(...tail.map(b=>b.low)));break;case 'below52High':v=percentage(price,Math.max(...tail.map(b=>b.high)));break;
   case 'stage':{const s=stageRun(bars,barsPerWeek(row.interval)).last?.stage;v=s>0?s:null;break;}   // same machine as stage-zones.pine
   case 'sctr':{const s=sctrRaw(bars);values.sctrRaw=s?s.raw:null;v=null;break;}   // ranked across the scan by rankFields
   case 'return':case 'rank':v=percentage(price,closes.at(-n-1));if(f.calc==='rank')values['rankReturn'+n]=v;break;
   case 'sma':case 'ema':v=ma(closes,n,f.calc,f.shift||0);break;case 'priceVsMA':v=percentage(price,ma(closes,n,f.method));break;case 'aboveMA':{const a=ma(closes,n,f.method);v=a===null?null:price>a;break;}
   case 'avgVolume':v=average(tail.map(b=>b.volume));break;case 'avgTurnover':v=average(tail.map(b=>b.close*b.volume));break;case 'volumeRatio':v=divide(b.volume,average(tail.map(b=>b.volume)));break;
   case 'adr':v=average(tail.map(b=>b.low>0?(b.high/b.low-1)*100:null));break;
   case 'atr':{const tr=bars.slice(1).map((b,i)=>Math.max(b.high-b.low,Math.abs(b.high-bars[i].close),Math.abs(b.low-bars[i].close)));if(tr.length<n)break;v=average(tr.slice(0,n));for(const t of tr.slice(n))v=(v*(n-1)+t)/n;break;}
   case 'rsi':{if(closes.length<=n)break;let gain=0,loss=0;for(let i=1;i<=n;i++){const d=closes[i]-closes[i-1];gain+=Math.max(d,0)/n;loss+=Math.max(-d,0)/n;}for(let i=n+1;i<closes.length;i++){const d=closes[i]-closes[i-1];gain=(gain*(n-1)+Math.max(d,0))/n;loss=(loss*(n-1)+Math.max(-d,0))/n;}v=loss?100-100/(1+gain/loss):gain?100:50;break;}
   default:if(/^(week|month)(Open|High|Low|Volume)$/.test(f.calc)){const [,period,kind]=/^(week|month)(Open|High|Low|Volume)$/.exec(f.calc),a=periodBars(bars,period,/^\d/.test(row.symbol)?'KR':'US');v=kind==='Open'?a[0]?.open:kind==='Volume'?a.reduce((s,b)=>s+b.volume,0):kind==='High'?Math.max(...a.map(b=>b.high)):Math.min(...a.map(b=>b.low));}
  }values[id]=typeof v==='number'&&!Number.isFinite(v)?null:v;
 }
 values.marketCap=Number.isFinite(values.shares)?price*values.shares:(financial?.values?.marketCap??null);values.peTTM=divide(price,values.epsTTM);values.psTTM=divide(values.marketCap,values.salesTTM);values.priceBook=divide(values.marketCap,values.equity);
 // 4.1.0: the other valuation ratios (peTTM / psTTM / priceBook keep their old rules, saved filters use them)
 {const {peTTM,psTTM,priceBook,...more}=valuationOf(values,price,sameCurrency(row.symbol,values.currency));Object.assign(values,more);}
 return values;
}
export function rankFields(rows,groups){const fields=usedFields(groups).map(fieldInfo).filter(f=>f.rank),markets=new Map();const market=r=>/^\d/.test(r.symbol)?'KR':'US';for(const r of rows){const k=market(r);if(!markets.has(k))markets.set(k,[]);markets.get(k).push(r);}for(const f of fields)for(const peers of markets.values()){
 const key=f.rankKey||'rankReturn'+f.period,valid=peers.filter(r=>Number.isFinite(r.values[key]));for(const row of peers){const v=row.values[key];row.values[f.id]=null;row.values[f.peersKey||'rsPeers']=valid.length;if(valid.length<2||!Number.isFinite(v))continue;
  // The trend rank is reported 0..99.9; the RS ranks keep their 1..99 scale
  if(f.scale==='sctr'){row.values[f.id]=sctrPercentile(v,valid.map(r=>r.values[key]));continue;}const lower=valid.filter(r=>r.values[key]<v).length,tied=valid.filter(r=>r.values[key]===v).length;row.values[f.id]=1+98*(lower+(tied-1)/2)/(valid.length-1);if(f.id==='localRS252')row.values.rsRank=row.values[f.id];}
 }return rows;}
