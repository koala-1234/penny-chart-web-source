// 3.3.2: pure parts of the chart replay (chart-replay.mjs), kept apart so node tests can load them.
export const SPEEDS=[1,2,5,10];
const UNIT={s:1,m:60,h:3600,d:86400,D:86400,W:604800,M:2592000};
export function intervalSeconds(interval){const m=/^(\d*)([smhdDWM])$/.exec(String(interval||'').trim());return m?(Number(m[1])||1)*UNIT[m[2]]:null;}
// which saved bars make one bar grow: 15-minute summaries for hourly and longer bars, 1-minute bars for 3–30 minute bars
export function subSourceFor(interval){const s=intervalSeconds(interval);if(!s||s<=60)return null;return s>=3600?'15m':'1m';}
// the last bar that opens at or before `time` (the bar that was clicked)
export function startIndexAt(bars,time){if(!bars?.length||!Number.isFinite(time))return -1;if(time<bars[0].time)return 0;let lo=0,hi=bars.length-1;while(lo<hi){const mid=(lo+hi+1)>>1;if(bars[mid].time<=time)lo=mid;else hi=mid-1;}return lo;}
// finer bars for the bars after the start only, sorted, one per time, complete prices; the engine files each one under
// the last bar that opens at or before it
export function prepareSubBars(bars,subs,startIndex){const from=bars?.[startIndex+1]?.time;if(!Number.isFinite(from)||!Array.isArray(subs))return [];const seen=new Set(),out=[];
 for(const b of [...subs].sort((a,b)=>a.time-b.time)){if(!(b?.time>=from)||seen.has(b.time))continue;const p=[b.open,b.high,b.low,b.close].map(Number);if(!p.every(Number.isFinite))continue;seen.add(b.time);out.push({time:b.time,open:p[0],high:p[1],low:p[2],close:p[3],volume:Number(b.volume)||0});}
 return out;}
// 1× = about one bar a second whatever the number of finer steps in a bar
export function stepMs(bars,subs,startIndex){const left=Math.max(1,(bars?.length||0)-1-startIndex);return Math.max(15,Math.round(1000/Math.max(1,(subs?.length||0)/left)));}
export function formatReplayTime(time,interval){if(!Number.isFinite(time))return '';const d=new Date(time*1000),p=n=>String(n).padStart(2,'0'),day=`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;return (intervalSeconds(interval)||86400)>=86400?day:`${day} ${p(d.getHours())}:${p(d.getMinutes())}`;}

