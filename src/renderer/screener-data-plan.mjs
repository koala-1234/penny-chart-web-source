import {fieldInfo} from './screener-fields.mjs';
import {usedFields,filterBarsNeeded} from './screener-filter-model.mjs';
export function dataPlan(groups){const fields=usedFields(groups).map(fieldInfo);return {fields:fields.map(f=>f.id),prices:fields.some(f=>['bars','derivedSec','benchmark'].includes(f.source)),filings:fields.some(f=>['sec','derivedSec'].includes(f.source)),financial:fields.some(f=>['sec','derivedSec','fmp'].includes(f.source)),fmp:fields.some(f=>f.source==='fmp'),benchmark:fields.some(f=>f.source==='benchmark'),bars:filterBarsNeeded(groups)};}
export function mergeFinancials(primary,supplement){if(!primary)return supplement;if(!supplement)return primary;const values={...primary.values};for(const [k,v]of Object.entries(supplement.values||{}))if(v!==null&&v!==undefined&&v!=='')values[k]=v;return {...primary,values,source:primary.source===supplement.source?primary.source:primary.source+' + '+supplement.source,stale:!!primary.stale||!!supplement.stale,warnings:[...(primary.warnings||[]),...(supplement.warnings||[])]};}
const formatters=Object.fromEntries(['US','KR'].map(m=>[m,new Intl.DateTimeFormat('en-CA',{timeZone:m==='KR'?'Asia/Seoul':'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'})]));
const day=(time,market)=>formatters[market==='KR'?'KR':'US'].format(new Date(time*1000)),benchmarkMaps=new WeakMap();
export function benchmarkValues(bars,benchmark,fields,market='US'){
 let cached=benchmarkMaps.get(benchmark);if(!cached||cached.market!==market){cached={market,map:new Map(benchmark.filter(b=>Number.isFinite(b.close)&&b.close>0).map(b=>[day(b.time,market),b.close]))};benchmarkMaps.set(benchmark,cached);}const benchmarkMap=cached.map,matched=bars.map(b=>({...b,day:day(b.time,market)})).filter(b=>Number.isFinite(b.close)&&b.close>0&&benchmarkMap.has(b.day)).map(b=>({time:b.time,stock:b.close,benchmark:benchmarkMap.get(b.day)})),values={};
 const last=bars.at(-1),latest=matched.at(-1),aligned=last&&latest&&last.time===latest.time;
 for(const id of fields){const f=fieldInfo(id);if(f?.source!=='benchmark')continue;const n=f.period;if(!aligned||matched.length<n+1){values[id]=null;continue;}const recent=matched.slice(-n-1),ratios=recent.map(r=>r.stock/r.benchmark);values[id]=f.calc==='benchmarkReturn'?(ratios.at(-1)/ratios[0]-1)*100:f.calc==='rsLineHigh'?ratios.at(-1)>=Math.max(...ratios.slice(0,-1)):null;}
 return values;
}
