// Session filtering affects the view; raw all-session candles stay in the cache.
const clocks=new Map(),sessions=new Map(),hours=new Map();
export const isKorea=s=>/^\d[0-9A-Z]{5}$/.test(s)||['KOSPI','KOSDAQ'].includes(s);
export const stockTimezone=symbol=>isKorea(symbol)?'Asia/Seoul':'America/New_York';
// Per-bar hot path (regular-session filtering runs for every minute bar): market per symbol and the clock / session per
// hour are cached in numeric-keyed maps, so a bar costs a map lookup instead of a time-zone conversion.
const marketOf=new Map(),hourClock={KR:new Map(),US:new Map()},hourSession={KR:new Map(),US:new Map()};
const marketFor=symbol=>{let m=marketOf.get(symbol);if(m===undefined){m=isKorea(symbol)?'KR':'US';marketOf.set(symbol,m);}return m;};
export function marketClock(time,symbol){
 const market=marketFor(symbol),hour=Math.floor(time/3600)*3600,cache=hourClock[market],cached=cache.get(hour);
 if(cached)return {...cached,seconds:cached.seconds+time-hour};
 const zone=stockTimezone(symbol);
 if(!clocks.has(zone))clocks.set(zone,new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}));
 const p=Object.fromEntries(clocks.get(zone).formatToParts(new Date(time*1000)).map(p=>[p.type,p.value]));
 const date=`${p.year}-${p.month}-${p.day}`,seconds=Number(p.hour)*3600+Number(p.minute)*60+Number(p.second);
 const value={market,date,seconds:seconds-time+hour,midnight:time-seconds,weekday:new Date(date+'T12:00:00Z').getUTCDay()};cache.set(hour,value);if(cache.size>20000)cache.delete(cache.keys().next().value);return {...value,seconds};
}
export function installSessionCalendar(market,data){
 for(const day of [data.today,data.previousBusinessDay,data.nextBusinessDay]){
  if(!day?.date)continue;
  const regular=market==='KR'?day.integrated?.regularMarket:day.regularMarket;
  hourSession.KR.clear();hourSession.US.clear();// a real calendar replaces the estimated hours
 sessions.set(market+'|'+day.date,regular?{start:Date.parse(regular.startTime)/1000,end:Date.parse(regular.endTime)/1000}:null);
 }
}
export function regularSession(time,symbol){
 const market=marketFor(symbol),hour=Math.floor(time/3600),cache=hourSession[market];if(cache.has(hour))return cache.get(hour);const value=regularSessionNow(time,symbol);cache.set(hour,value);if(cache.size>20000)cache.delete(cache.keys().next().value);return value;
}
function regularSessionNow(time,symbol){
 const c=marketClock(time,symbol),key=c.market+'|'+c.date;
 if(sessions.has(key))return sessions.get(key);
 if(c.weekday===0||c.weekday===6)return null;
 const start=c.midnight+(c.market==='KR'?9*3600:9*3600+30*60),end=c.midnight+(c.market==='KR'?15*3600+30*60:16*3600);
 return {start,end,estimated:true};
}
export function inRegularSession(time,symbol){const s=regularSession(time,symbol);return Boolean(s&&time>=s.start&&time<s.end);}
export function sessionRows(rows,symbol,mode,interval){return mode==='regular'&&!/^(1d|1W|1M|1mo|\d+d)$/.test(interval)?rows.filter(b=>inRegularSession(b.time,symbol)):rows;}
export function sessionBucket(time,seconds,symbol,mode){
 if(mode!=='regular')return Math.floor(time/seconds)*seconds;
 const s=regularSession(time,symbol);
 return s?s.start+Math.floor((time-s.start)/seconds)*seconds:Math.floor(time/seconds)*seconds;
}
export const sessionDiagnostics=()=>({calendarDays:sessions.size});
// 4.0.14 (user): future dates on the time axis. The chart's data layer works out the times past the last bar from a
// session calendar ({sessionFrom(t)} -> the first session that closes after t: {open, close, date}), so the margin on the
// right skips weekends, known holidays and the night. Regular mode: regular hours; all sessions: US 04:00-20:00 ET,
// KR 08:00-20:00 KST. Bars outside these sessions make the chart fall back to an even step, as before.
const calendars=new Map();
// NYSE full-day holidays by rule (New Year, MLK, Presidents, Good Friday, Memorial, Juneteenth, Independence, Labor,
// Thanksgiving, Christmas; Saturday -> Friday, Sunday -> Monday, a Saturday New Year is not moved back). KR: only the days the
// Toss calendar has told us about (lunar holidays are not worked out here).
const usHolidayYears=new Map();
function usHolidays(y){let set=usHolidayYears.get(y);if(set)return set;set=new Set();
 const p=n=>String(n).padStart(2,'0'),iso=(m,d)=>y+'-'+p(m)+'-'+p(d),dow=(m,d)=>new Date(Date.UTC(y,m-1,d)).getUTCDay();
 const nth=(m,wd,n)=>{let d=1;while(dow(m,d)!==wd)d++;return d+7*(n-1);},last=(m,wd)=>{let d=new Date(Date.UTC(y,m,0)).getUTCDate();while(dow(m,d)!==wd)d--;return d;};
 const fixed=(m,d,back=true)=>{const w=dow(m,d);if(w===6){if(back)set.add(iso(m,d-1));}else if(w===0)set.add(iso(m,d+1));else set.add(iso(m,d));};
 fixed(1,1,false);set.add(iso(1,nth(1,1,3)));set.add(iso(2,nth(2,1,3)));
 {const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=(h+l-7*m+114)%31+1;
  const gf=new Date(Date.UTC(y,month-1,day-2));set.add(gf.toISOString().slice(0,10));}
 set.add(iso(5,last(5,1)));if(y>=2022)fixed(6,19);fixed(7,4);set.add(iso(9,nth(9,1,1)));set.add(iso(11,nth(11,4,4)));fixed(12,25);
 usHolidayYears.set(y,set);return set;}
function sessionWindow(c,mode){
 if(c.weekday===0||c.weekday===6)return null;
 const key=c.market+'|'+c.date;
 if(sessions.has(key)&&!sessions.get(key))return null;// a known holiday
 if(c.market==='US'&&!sessions.has(key)&&usHolidays(Number(c.date.slice(0,4))).has(c.date))return null;
 if(mode==='regular'){const s=sessions.get(key);if(s)return {open:s.start,close:s.end,date:c.date};return {open:c.midnight+(c.market==='KR'?9*3600:9*3600+30*60),close:c.midnight+(c.market==='KR'?15*3600+30*60:16*3600),date:c.date};}
 return {open:c.midnight+(c.market==='KR'?8*3600:4*3600),close:c.midnight+20*3600,date:c.date};
}
export function chartSessionCalendar(symbol,getMode){
 let cal=calendars.get(symbol);if(cal)return cal;
 cal={sessionFrom(t){if(!Number.isFinite(t))return null;const mode=getMode?.()||'all';let c=marketClock(t-86400,symbol);
  for(let i=0;i<400;i++){const w=sessionWindow(c,mode);if(w&&w.close>t)return w;c=marketClock(c.midnight+86400+7200,symbol);}return null;}};
 calendars.set(symbol,cal);return cal;
}
