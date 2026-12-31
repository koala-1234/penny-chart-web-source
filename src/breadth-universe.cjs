// 3.3.40 (user): daily advancing / declining issues of a US universe, for the ZBT (Zweig Breadth Thrust) indicator (main process).
// Zweig used NYSE advances / declines; the app has no such feed, so the counts come from the LOCALLY STORED daily bars of the
// bundled packs (S&P 500 / 400 / 600 lists of history-packs.json) - no network. A stock counts as advancing when its close is above
// the previous session's close (declining when below). 3.3.40: also 52-week new highs / lows (high at or above the highest high of the
// last 252 sessions, low at or below the lowest low) and SPY's close, for the market breadth signals panel (renderer/breadth-signals.mjs). The lists are today's members (survivorship bias), so old dates can differ
// a little from the NYSE figures. The series is cached on disk: rebuilt once a week from the last 2 years of bars (1 year of output, plus a
// year of look-back for the 52-week highs / lows; user: read the recent year only), older cached days kept; the last sessions refreshed each day.
const fs=require('node:fs'),path=require('node:path');
const {candleDay}=require('./market-data/merge.cjs');
const UNIVERSES={sp1500:['sp500','sp400','sp600'],sp500:['sp500']},CALENDAR='SPY',SYMBOL=/^[A-Z][A-Z0-9.\-]{0,19}$/;
const CACHE_VERSION=2,YEAR=252,FULL_LIMIT=YEAR*2,RECENT_LIMIT=YEAR+60,RECENT_DAYS=25,FULL_EVERY=7*86400000,CONCURRENCY=1,MIN_ISSUES=50;
// Chart loading comes first (user): the count reads ~1,500 stored series in the main process, which also answers every chart
// request. One symbol at a time, a pause after each (the file reads and the chart's reads share the same I/O threads), and no
// count in the first minute after start-up, when the open charts load.
const YIELD_MS=40,START_DELAY_MS=60000,sleep=ms=>new Promise(r=>setTimeout(r,ms));
const nyDay=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(ms));
const candlesOf=r=>Array.isArray(r)?r:Array.isArray(r?.candles)?r.candles:[];
// stored candles -> [[day, close, high, low]] oldest first, one row per day (a missing high / low falls back to the close)
function closes(list){const m=new Map();for(const c of candlesOf(list)){const ms=Date.parse(c?.timestamp),close=Number(c?.closePrice??c?.close);if(!Number.isFinite(ms)||!(close>0))continue;let high=Number(c?.highPrice??c?.high),low=Number(c?.lowPrice??c?.low);if(!(high>0))high=close;if(!(low>0))low=close;m.set(candleDay(c.timestamp,ms,'US'),[close,Math.max(high,close),Math.min(low,close)]);}return [...m].map(([d,v])=>[d,...v]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);}
function packSymbolsFor(packs=require('./history-packs.json')){const byId=new Map(packs.map(p=>[p.id,p.symbols||[]]));return universe=>[...new Set((UNIVERSES[universe]||[]).flatMap(id=>byId.get(id)||[]).map(s=>String(s).toUpperCase()).filter(s=>SYMBOL.test(s)))];}

function createBreadthUniverse({readDaily,symbolsFor=packSymbolsFor(),now=()=>Date.now(),cacheDir}={}){
 if(typeof readDaily!=='function')throw Error('createBreadthUniverse: readDaily is required');
 const file=cacheDir?path.join(cacheDir,'breadth-universe-v1.json'):null,memory=new Map(),pending=new Map();
 let disk=null;
 const loadDisk=()=>{if(disk)return disk;disk={};if(file)try{const d=JSON.parse(fs.readFileSync(file,'utf8'));if(d?.version===CACHE_VERSION&&d.universes)disk=d.universes;}catch{}return disk;};
 const saveDisk=()=>{if(!file)return;try{fs.mkdirSync(cacheDir,{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify({version:CACHE_VERSION,universes:disk}));fs.renameSync(file+'.tmp',file);}catch(e){console.warn('breadth cache: '+e.message);}};
 // counts per session (new highs / lows are null on days too few stocks have a year of bars before them):
 // only consecutive sessions of the benchmark calendar compare (a stock with a missing day skips that pair)
 async function count(universe,limit,fromDay){
  const spyRows=closes(await readDaily(CALENDAR,{limit})),spy=new Map(spyRows.map(r=>[r[0],r[1]])),cal=spyRows.map(r=>r[0]).filter(d=>!fromDay||d>=fromDay);
  const prev=new Map(cal.map((d,i)=>[d,i?cal[i-1]:null])),adv=new Map(),dec=new Map(),unch=new Map(),nh=new Map(),nl=new Map(),hl=new Map(),members=symbolsFor(universe),missing=[],ends=[];let next=0,read=0;
  const add=(m,d)=>m.set(d,(m.get(d)||0)+1);
  await Promise.all(Array.from({length:CONCURRENCY},async()=>{while(next<members.length){const s=members[next++];let rows=[];try{rows=closes(await readDaily(s,{limit}));}catch{}if(rows.length)read++;else missing.push(s);
   if(rows.length)ends.push([s,rows.at(-1)[0]]);
   // rolling 252-session highest high / lowest low with monotonic deques (indices into rows)
   const hq=[],lq=[];let hh=0,lh=0;
   for(let i=0;i<rows.length;i++){const [d,c,h,l]=rows[i];
    while(hq.length>hh&&rows[hq[hq.length-1]][2]<=h)hq.pop();hq.push(i);while(hq[hh]<=i-YEAR)hh++;
    while(lq.length>lh&&rows[lq[lq.length-1]][3]>=l)lq.pop();lq.push(i);while(lq[lh]<=i-YEAR)lh++;
    if(!i||!prev.has(d)||prev.get(d)!==rows[i-1][0])continue;
    const pc=rows[i-1][1];add(c>pc?adv:c<pc?dec:unch,d);
    if(i>=YEAR){add(hl,d);if(rows[hq[hh]][2]<=h)add(nh,d);if(rows[lq[lh]][3]>=l)add(nl,d);}}
   await sleep(YIELD_MS);}}));
  const days=cal.filter(d=>(adv.get(d)||0)+(dec.get(d)||0)>=MIN_ISSUES).map(d=>[d,adv.get(d)||0,dec.get(d)||0,unch.get(d)||0,...((hl.get(d)||0)>=MIN_ISSUES?[nh.get(d)||0,nl.get(d)||0]:[null,null]),spy.get(d)??null]);
  // the newest sessions can be only partly collected (e.g. 378 of 1,490 stocks): a trailing day with under 80% of the usual count is left out,
  // so it neither skews the signals nor alerts; it is counted again once the bars are in
  const total=x=>x[1]+x[2]+x[3];let partial=null;
  while(days.length>20){const usual=days.slice(-21,-1).map(total).sort((a,b)=>a-b)[10];if(total(days.at(-1))>=usual*0.8)break;partial=partial||[days.at(-1)[0],total(days.at(-1)),usual];days.pop();}
  // data check for the panel (measured against the newest session kept):
  const lastDay=days.at(-1)?.[0]||spyRows.at(-1)?.[0]||null,stale=ends.filter(e=>e[1]<lastDay),current=ends.length-stale.length;
  // data check for the panel: how many listed stocks have stored bars, how many reach SPY's newest session, a few that do not
  const coverage={members:members.length,read,current,lastDay,missing:missing.sort().slice(0,20),missingCount:missing.length,stale:stale.sort((a,b)=>a[1].localeCompare(b[1])).slice(0,20),staleCount:stale.length,partial};
  return {days,members:members.length,read,coverage};
 }
 async function build(universe,old){
  const wait=START_DELAY_MS-process.uptime()*1000;if(wait>0)await sleep(wait);
  const full=!old||!old.fullAt||now()-old.fullAt>=FULL_EVERY||!old.days?.length;
  if(full){const r=await count(universe,FULL_LIMIT),first=r.days[0]?.[0],kept=(old?.days||[]).filter(x=>first&&x[0]<first);return {universe,day:nyDay(now()),fullAt:now(),builtAt:now(),members:r.members,read:r.read,coverage:r.coverage,days:[...kept,...r.days]};}
  // daily refresh: recount the last sessions only (enough to cover a few days the collector filled late; a year more for the 52-week highs / lows)
  const from=old.days.at(-RECENT_DAYS)?.[0]||null,r=await count(universe,RECENT_LIMIT,from);
  const kept=old.days.filter(x=>!from||x[0]<from);
  return {...old,day:nyDay(now()),builtAt:now(),read:r.read,coverage:r.coverage,days:[...kept,...r.days]};
 }
 async function series(universe){
  if(!UNIVERSES[universe])throw Error('breadth: unknown universe '+universe);
  // a cache from before the data check (no coverage) is refreshed once
  const today=nyDay(now()),mem=memory.get(universe);if(mem&&mem.day===today&&mem.coverage)return mem;
  const saved=loadDisk()[universe];if(saved&&saved.day===today&&saved.coverage){memory.set(universe,saved);return saved;}
  if(!pending.has(universe))pending.set(universe,build(universe,mem||saved).then(r=>{memory.set(universe,r);loadDisk()[universe]=r;saveDisk();return r;}).finally(()=>pending.delete(universe)));
  return pending.get(universe);
 }
 // -> {universe, members, read, asOf, days:[[YYYY-MM-DD, advancing, declining, unchanged, new highs, new lows, SPY close]]}
 async function get(universe='sp1500'){const r=await series(String(universe||'sp1500'));return {universe:r.universe,members:r.members,read:r.read,asOf:r.days.at(-1)?.[0]||null,builtAt:r.builtAt||null,fullAt:r.fullAt||null,coverage:r.coverage||null,days:r.days};}
 return {get,UNIVERSES:Object.keys(UNIVERSES)};
}
function registerBreadthIpc(ipcMain,service){
 ipcMain.handle('market:breadth',async(_event,payload)=>{try{return {ok:true,data:await service.get(payload?.universe)};}catch(e){return {ok:false,error:{message:e?.message||String(e),status:0}};}});
}
module.exports={createBreadthUniverse,registerBreadthIpc,packSymbolsFor,closes};
