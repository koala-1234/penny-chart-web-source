// 3.4.3: CFTC Commitments of Traders (COT) for the 'CFTC 포지션' pane (renderer/cot-indicator.mjs).
// Source: CFTC Public Reporting (Socrata, no key). Futures-only reports:
//   tff    gpe5-46if  Traders in Financial Futures (stock indexes, rates, currencies, crypto)
//   disagg 72hh-3qpy  Disaggregated (commodities)
//   legacy 6dca-aqww  Legacy (every market; kept for contracts the others do not list)
// Positions are as of Tuesday and published Friday 15:30 ET. One contract's whole history (~20 years, ~1000 rows)
// is one request, cached in userData/cot-cache and asked again only once a newer report should be out.
const fs=require('fs'),path=require('path');
const BASE='https://publicreporting.cftc.gov/resource/';
const REPORTS={
 tff:{id:'gpe5-46if',groups:{assetMgr:['asset_mgr_positions_long','asset_mgr_positions_short'],levFunds:['lev_money_positions_long','lev_money_positions_short'],dealer:['dealer_positions_long_all','dealer_positions_short_all'],other:['other_rept_positions_long','other_rept_positions_short'],nonrept:['nonrept_positions_long_all','nonrept_positions_short_all']}},
 disagg:{id:'72hh-3qpy',groups:{managedMoney:['m_money_positions_long_all','m_money_positions_short_all'],producer:['prod_merc_positions_long','prod_merc_positions_short'],swap:['swap_positions_long_all','swap__positions_short_all'],other:['other_rept_positions_long','other_rept_positions_short'],nonrept:['nonrept_positions_long_all','nonrept_positions_short_all']}},
 legacy:{id:'6dca-aqww',groups:{noncomm:['noncomm_positions_long_all','noncomm_positions_short_all'],comm:['comm_positions_long_all','comm_positions_short_all'],nonrept:['nonrept_positions_long_all','nonrept_positions_short_all']}}};
const DAY=86400e3,RETRY=3*3600e3;
/** the Tuesday of the newest report that should be out at `now` (published Friday ~20:30 UTC), as 'YYYY-MM-DD' */
function expectedReport(now){
 const d=new Date(now),dow=d.getUTCDay(),mid=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());
 let fri=mid-((dow-5+7)%7)*DAY;if(now<fri+20.5*3600e3)fri-=7*DAY;
 return new Date(fri-3*DAY).toISOString().slice(0,10);
}
/** Socrata rows -> [{d:'YYYY-MM-DD',oi,g:{group:[long,short]}}], oldest first, one per date */
function parseRows(report,rows){
 const spec=REPORTS[report];if(!spec)throw Error('unknown report '+report);
 const by=new Map();
 for(const r of Array.isArray(rows)?rows:[]){
  const d=String(r?.report_date_as_yyyy_mm_dd||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(d))continue;
  const g={};for(const [k,[a,b]] of Object.entries(spec.groups)){const l=Number(r[a]),s=Number(r[b]);if(Number.isFinite(l)&&Number.isFinite(s))g[k]=[l,s];}
  const oi=Number(r.open_interest_all);by.set(d,{d,oi:Number.isFinite(oi)?oi:null,g});
 }
 return [...by.values()].sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
}
function create(root,{fetcher=fetch,clock=Date.now}={}){
 const dir=path.join(root,'cot-cache'),running=new Map();
 const file=(report,code)=>path.join(dir,report+'-'+code+'.json');
 const read=f=>{try{return JSON.parse(fs.readFileSync(f,'utf8'));}catch{return null;}};
 const write=(f,v)=>{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(f+'.tmp',JSON.stringify(v));fs.renameSync(f+'.tmp',f);};
 async function download(report,code){
  const spec=REPORTS[report],cols=['report_date_as_yyyy_mm_dd','market_and_exchange_names','open_interest_all',...Object.values(spec.groups).flat()];
  const u=new URL(BASE+spec.id+'.json');
  u.searchParams.set('$select',cols.join(','));u.searchParams.set('$where',`cftc_contract_market_code='${code}'`);
  u.searchParams.set('$order','report_date_as_yyyy_mm_dd ASC');u.searchParams.set('$limit','5000');
  const r=await fetcher(u,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('CFTC HTTP '+r.status);
  const rows=await r.json();if(!Array.isArray(rows))throw Error('CFTC: unexpected answer');
  return {name:String(rows.at(-1)?.market_and_exchange_names||'').trim(),rows:parseRows(report,rows)};
 }
 /** {report, code} -> {report, code, name, rows, fetchedAt, stale?, error?} */
 async function history({report,code}={}){
  code=String(code||'').toUpperCase();
  if(!REPORTS[report])throw Error('unknown report');if(!/^[0-9A-Z]{6}$/.test(code))throw Error('bad contract code');
  const f=file(report,code),hit=read(f),now=clock();
  const last=hit?.rows?.at(-1)?.d||'';
  if(hit&&(last>=expectedReport(now)||now-(hit.fetchedAt||0)<RETRY))return {...hit,report,code};
  const key=report+'|'+code;
  if(!running.has(key))running.set(key,(async()=>{
   try{const got=await download(report,code);if(!got.rows.length)throw Error('CFTC: no rows for '+code);const v={name:got.name,rows:got.rows,fetchedAt:clock()};write(f,v);return {...v,report,code};}
   catch(e){if(hit?.rows?.length){const v={...hit,fetchedAt:clock()};try{write(f,v);}catch{}return {...v,report,code,stale:true,error:e.message};}throw e;}
   finally{running.delete(key);}})());
  return running.get(key);
 }
 return {history};
}
function register({ipcMain,app}){const svc=create(app.getPath('userData'));
 ipcMain.handle('cot:history',async(_e,args)=>{try{return {ok:true,data:await svc.history(args||{})};}catch(e){return {ok:false,error:{message:e.message}};}});}
module.exports={create,register,parseRows,expectedReport,REPORTS};
