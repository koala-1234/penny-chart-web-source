const L10N=(k,v)=>require('./main-locale.cjs').t(k,v);
const {t:L}=require('./main-locale.cjs');
const fs=require('fs'),path=require('path'),zlib=require('zlib'),{buildFinancials}=require('./fmp-financials.cjs');
const BASE='https://financialmodelingprep.com/stable/',ENDPOINTS=new Set(['profile','shares-float','income-statement','balance-sheet-statement','cash-flow-statement']);
function create(root,{secure,fetcher=fetch,clock=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const dir=path.join(root,'fmp-data-v1'),file=path.join(root,'fmp-settings.json');fs.mkdirSync(dir,{recursive:true});let config={enabled:true};try{config={...config,...JSON.parse(fs.readFileSync(file))};}catch{}
 let queue=Promise.resolve(),nextAt=0,lastError='',lastSuccess=null,cooldownUntil=0;const jobs=new Map();
 const key=()=>{if(!config.apiKeyEncrypted)return '';try{return secure.decryptString(Buffer.from(config.apiKeyEncrypted,'base64'));}catch{return '';}};
 const status=()=>({configured:!!key(),enabled:config.enabled!==false,lastSuccess,lastError,cooldownUntil,folder:dir,source:'FMP',base:BASE});
 function configure(p={}){const next={...config};if(p.enabled!==undefined)next.enabled=!!p.enabled;if(p.apiKey!==undefined&&String(p.apiKey).trim()){
  const value=String(p.apiKey).trim();if(!/^[A-Za-z0-9_-]{8,256}$/.test(value))throw Error(L("ui.152a934b6e09"));if(!secure?.isEncryptionAvailable())throw Error(L("ui.b61477e3a508"));next.apiKeyEncrypted=secure.encryptString(value).toString('base64');
 }fs.writeFileSync(file+'.tmp',JSON.stringify(next));fs.renameSync(file+'.tmp',file);config=next;lastError='';cooldownUntil=0;return status();}
 function remove(){config={enabled:true};fs.writeFileSync(file+'.tmp',JSON.stringify(config));fs.renameSync(file+'.tmp',file);lastError='';return status();}
 const safeError=(e,secret)=>String(e?.message||e).replaceAll(secret||'__no_key__',L("ui.a4d194fca9ed")).replace(/apikey=[^&\s]+/gi,L("ui.81c8b1d135ea")).slice(0,240);
 async function request(endpoint,params={}){
  if(!ENDPOINTS.has(endpoint))throw Error(L("ui.d50f77d73b5e"));const work=queue.then(async()=>{const secret=key();if(!secret||config.enabled===false)throw Error(L("ui.cf79ca907c15"));if(clock()<cooldownUntil)throw Error(L("ui.1b2b4dd0e42c"));const wait=nextAt-clock();if(wait>0)await sleep(wait);nextAt=clock()+1000;
   const url=new URL(endpoint,BASE);for(const [k,v]of Object.entries(params))url.searchParams.set(k,String(v));url.searchParams.set('apikey',secret);
   try{const r=await fetcher(url.toString(),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(25000),redirect:'error'});if(!r.ok){if(r.status===429)cooldownUntil=clock()+Math.min(86400000,Math.max(60000,(Number(r.headers?.get('retry-after'))||60)*1000));throw Error(r.status===401?L("ui.563e5dd3f9d1"):r.status===403?L("ui.93c0dc5fedcb"):r.status===429?L("ui.0efba2b8b3a4"):'FMP HTTP '+r.status);}const data=await r.json();if(!Array.isArray(data))throw Error(data?.['Error Message']||data?.error||L("ui.96d0c2c9a9e4"));lastSuccess=clock();lastError='';return data;}catch(e){lastError=safeError(e,secret);throw Error(lastError);}
  });queue=work.catch(()=>{});return work;
 }
 const read=f=>{try{return JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));}catch{return null;}};
 async function profile({symbol,force=false}={}){symbol=String(symbol||'').trim().toUpperCase();if(!/^[A-Z0-9][A-Z0-9.^-]{0,19}$/.test(symbol))throw Error(L("ui.536e606aa4e3"));const target=path.join(dir,symbol+'.profile.json.gz'),saved=read(target),jobKey='profile:'+symbol;if(!force&&saved?.version===1&&clock()-saved.fetchedAt<6*3600000)return {...saved.data,fetchedAt:saved.fetchedAt,stale:false};if(jobs.has(jobKey))return jobs.get(jobKey);const job=(async()=>{try{const rows=await request('profile',{symbol});if(!rows.length)throw Error(symbol+L("ui.15aa8afe2846"));const data=buildFinancials({symbol,profile:rows},clock());data.source=L("ui.4f2988589539");const out={version:1,fetchedAt:clock(),data};fs.writeFileSync(target+'.tmp',zlib.gzipSync(JSON.stringify(out)));fs.renameSync(target+'.tmp',target);return {...data,fetchedAt:out.fetchedAt,stale:false};}catch(e){if(saved?.version===1)return {...saved.data,fetchedAt:saved.fetchedAt,stale:true,error:e.message};throw e;}finally{jobs.delete(jobKey);}})();jobs.set(jobKey,job);return job;}
 async function get({symbol,force=false}={}){symbol=String(symbol||'').trim().toUpperCase();if(!/^[A-Z0-9][A-Z0-9.^-]{0,19}$/.test(symbol))throw Error(L("ui.536e606aa4e3"));const target=path.join(dir,symbol+'.json.gz'),saved=read(target);
  if(!force&&saved?.version===1&&clock()-saved.fetchedAt<6*3600000)return {...saved.data,fetchedAt:saved.fetchedAt,stale:false};if(jobs.has(symbol))return jobs.get(symbol);
  const job=(async()=>{try{const profile=await request('profile',{symbol}),quarterly=await request('income-statement',{symbol,period:'quarter',limit:17}),annual=await request('income-statement',{symbol,period:'annual',limit:7});let balance=[],cashflow=[],warnings=[];
   for(const [endpoint,name]of [['balance-sheet-statement','balance'],['cash-flow-statement','cashflow']])try{const rows=await request(endpoint,{symbol,period:'quarter',limit:name==='balance'?1:4});if(name==='balance')balance=rows;else cashflow=rows;}catch(e){warnings.push(e.message);}
   const data=buildFinancials({symbol,profile,quarterly,annual,balance,cashflow},clock());if(!profile.length&&!quarterly.length&&!annual.length)throw Error(symbol+L("ui.cd787f23bc5b"));data.warnings=warnings;const out={version:1,fetchedAt:clock(),data};fs.writeFileSync(target+'.tmp',zlib.gzipSync(JSON.stringify(out)));fs.renameSync(target+'.tmp',target);return {...data,fetchedAt:out.fetchedAt,stale:false};
  }catch(e){if(saved?.version===1)return {...saved.data,fetchedAt:saved.fetchedAt,stale:true,error:e.message};throw e;}finally{jobs.delete(symbol);}})();jobs.set(symbol,job);return job;
 }
 async function sharesFloat({symbol,force=false}={}){
  symbol=String(symbol||'').trim().toUpperCase();if(!/^[A-Z][A-Z0-9.^-]{0,19}$/.test(symbol))throw Error(L10N('en103.main.fmpData.ticker'));
  const target=path.join(dir,symbol+'.float.json.gz'),saved=read(target),jobKey='float:'+symbol;
  if(!force&&saved?.version===1&&clock()-saved.fetchedAt<6*3600000)return {...saved.data,fetchedAt:saved.fetchedAt,stale:false};
  if(jobs.has(jobKey))return jobs.get(jobKey);
  const job=(async()=>{try{
   const rows=await request('shares-float',{symbol}),p=rows.find(r=>r.symbol===symbol);if(!p)throw Error(L10N('en103.main.fmpData.none'));
   const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0?v:null;
   const data={symbol,source:'FMP shares-float',asOf:p.date?.slice(0,10)||new Date(clock()).toISOString().slice(0,10),values:{floatShares:positive(p.floatShares),outstandingShares:positive(p.outstandingShares)}};
   const out={version:1,fetchedAt:clock(),data};fs.writeFileSync(target+'.tmp',zlib.gzipSync(JSON.stringify(out)));fs.renameSync(target+'.tmp',target);return {...data,fetchedAt:out.fetchedAt,stale:false};
  }catch(e){if(saved?.version===1)return {...saved.data,fetchedAt:saved.fetchedAt,stale:true,error:e.message};throw e;}finally{jobs.delete(jobKey);}})();jobs.set(jobKey,job);return job;
 }
 const probe=async()=>{await request('profile',{symbol:'AAPL'});return status();};
 return {get,profile,sharesFloat,status,configure,remove,probe,idle:()=>Promise.allSettled([...jobs.values(),queue])};
}
module.exports={create,BASE,ENDPOINTS};
