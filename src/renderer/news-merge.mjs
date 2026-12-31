// Breaking-news line: pure ordering logic (no DOM).
// Sources: FinancialJuice (real-time market headlines, all treated as urgent), CNBC (global) and Hankyung (Korea); headlines containing 속보/긴급/BREAKING … are urgent too.
// Order: urgent first (newest first), but regular items are woven in (two urgent, one regular) so the line never turns into a single source.
export const URGENT=/(속보|긴급|\[단독\]|breaking|just in|alert|urgent|flash)/i;
const clean=t=>String(t).replace(/^FinancialJuice:\s*/i,'').trim();
const tag=(items,region,forceUrgent=false)=>(items||[]).filter(i=>i&&typeof i.title==='string'&&i.title.trim()).map(i=>({title:clean(i.title),url:i.url,source:i.source||(forceUrgent?'FinancialJuice':''),region,time:Date.parse(i.published)||0,urgent:forceUrgent||URGENT.test(i.title)}));
const byTime=(a,b)=>b.time-a.time;
// scope: 'mixed' (everything, urgent first) | 'urgent' (urgent only) | 'global' | 'korea'
export function mergeNews({global=[],korea=[],fj=[]}={},scope='mixed',limit=40){
 const wantGlobal=scope!=='korea',wantKorea=scope!=='global';
 const f=wantGlobal?tag(fj,'global',true).sort(byTime):[],g=wantGlobal?tag(global,'global').sort(byTime):[],k=wantKorea?tag(korea,'korea').sort(byTime):[];
 const seen=new Set(),out=[],push=i=>{const key=(i.url||'')+'|'+i.title;if(seen.has(key))return false;seen.add(key);out.push(i);return true;};
 const urgent=[...f,...g.filter(i=>i.urgent),...k.filter(i=>i.urgent)].sort(byTime);
 if(scope==='urgent'){urgent.forEach(push);return out.slice(0,limit);}
 const urgentSet=new Set(urgent),rest=[g.filter(i=>!urgentSet.has(i)),k.filter(i=>!urgentSet.has(i))];
 let u=0,turn=0;
 while(out.length<limit*3&&(u<urgent.length||rest[0].length||rest[1].length)){
  for(let n=0;n<2&&u<urgent.length;n++)push(urgent[u++]);
  for(let t=0;t<2;t++){const list=rest[(turn++)%2];if(list.length){push(list.shift());break;}}
  if(u>=urgent.length&&!rest[0].length&&!rest[1].length)break;
 }
 return out.slice(0,limit);
}
// keyword filter for the sub-tab news block: a headline stays when it contains ANY keyword (case-insensitive); no keywords = keep all
export function filterNews(items,keywords){const ks=(keywords||[]).map(k=>String(k).toLowerCase()).filter(Boolean);return ks.length?items.filter(n=>ks.some(k=>n.title.toLowerCase().includes(k))):items;}
