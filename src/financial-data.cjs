const L10N=(k,v)=>require('./main-locale.cjs').t(k,v);
const fs=require('fs'),path=require('path'),zlib=require('zlib');
function register({app,ipcMain,safeStorage}){
 const root=app.getPath('userData'),fmp=require('./fmp-data.cjs').create(root,{secure:safeStorage}),dart=require('./dart-data.cjs').create(root,{secure:safeStorage}),sec=app.pennySEC,file=path.join(root,'financial-settings.json');let prefs={preferred:'auto'};try{prefs={...prefs,...JSON.parse(fs.readFileSync(file))};}catch{}
 const configure=p=>{if(!['auto','sec','fmp'].includes(p.preferred))throw Error(L10N('en103.main.fin.source'));prefs={preferred:p.preferred};fs.writeFileSync(file+'.tmp',JSON.stringify(prefs));fs.renameSync(file+'.tmp',file);return preferences();};
 const preferences=()=>({preferred:prefs.preferred,sec:{contact:sec.status().contact||''},fmp:{enabled:fmp.status().enabled}});
 const status=()=>({preferred:prefs.preferred,sec:sec.status(),fmp:fmp.status(),dart:dart.status()});
 async function get(p={}){const symbol=String(p.symbol||'').toUpperCase();if(!/^[A-Z0-9][A-Z0-9.^-]{0,19}$/.test(symbol))throw Error(L10N('en103.main.fin.ticker'));const dir=path.join(root,'financial-data-v1'),file=path.join(dir,symbol+'.json.gz');let local;try{local=JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));}catch{}if(!p.force&&local?.version===1&&Date.now()-local.fetchedAt<6*3600000)return local.data;
 // Korean stocks (6-digit codes): OpenDART only (SEC and FMP do not cover them)
 if(/^\d{6}$/.test(symbol)&&!dart.status().configured)throw Error(L10N('en103.main.fin.dartKey'));
 const remember=r=>{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file+'.tmp',zlib.gzipSync(JSON.stringify({version:1,fetchedAt:r.fetchedAt||Date.now(),data:r})));fs.renameSync(file+'.tmp',file);return r;};
 const candidates=/^\d{6}$/.test(symbol)?['dart']:(prefs.preferred==='fmp'?['fmp','sec']:['sec','fmp']).filter(s=>s==='sec'?sec.status().configured:fmp.status().configured&&fmp.status().enabled),errors=[];let fallback;
  for(const s of candidates)try{const r=await (s==='dart'?dart:s==='sec'?sec:fmp).get({...p,symbol});if(!r.stale)return remember(r);fallback??=r;errors.push(r.error||L10N('en103.main.fin.staleFail',{source:s}));}catch(e){errors.push(e.message);}
  if(!fallback&&local?.data)fallback={...local.data,stale:true};if(fallback)return remember({...fallback,warnings:[...(fallback.warnings||[]),...errors]});throw Error(errors.join(' / ')||L10N('en103.main.fin.keySave'));
 }
 // Heatmap metadata reads saved financial records only; never starts provider requests.
 const compassMetadata=async p=>{
  const symbols=[...new Set(p.symbols||[])];if(symbols.length>2500||symbols.some(s=>typeof s!=='string'||!/^[A-Z0-9][A-Z0-9.^-]{0,19}$/.test(s)))throw Error('Invalid symbols');
  const out={},unzip=require('node:util').promisify(zlib.gunzip);
  for(let i=0;i<symbols.length;i+=8)await Promise.all(symbols.slice(i,i+8).map(async symbol=>{
   let values={};for(const file of [path.join(root,'financial-data-v1',symbol+'.json.gz'),path.join(root,'fmp-data-v1',symbol+'.profile.json.gz')])try{const raw=await fs.promises.readFile(file),record=JSON.parse((await unzip(raw,{maxOutputLength:8*1024*1024})).toString());if(record.version===1)for(const [k,v]of Object.entries(record.data?.values||{}))if(v!==null&&v!==undefined)values[k]=v;}catch{}
   out[symbol]={name:values.companyName||symbol,sector:values.sector||values.industry||null,marketCap:values.profileMarketCap||values.marketCap||null,shares:values.shares||null};
  }));return out;
 };
 // Heatmap logos: public ticker images, cached in userData/logo-cache-v1 (png, or .none when the ticker has no image) for 30 days.
 const logoDir=path.join(root,'logo-cache-v1'),LOGO_TTL=30*86400000;
 const compassLogos=async p=>{
  const symbols=[...new Set(p.symbols||[])];if(symbols.length>800||symbols.some(s=>typeof s!=='string'||!/^[A-Z0-9][A-Z0-9.^-]{0,19}$/.test(s)))throw Error('Invalid symbols');
  await fs.promises.mkdir(logoDir,{recursive:true});const out={};
  const one=async symbol=>{const key=symbol.replace(/[.^]/g,'-'),png=path.join(logoDir,key+'.png'),none=path.join(logoDir,key+'.none');
   for(const [file,hit] of [[png,true],[none,false]])try{const st=await fs.promises.stat(file);if(Date.now()-st.mtimeMs<LOGO_TTL){if(hit)out[symbol]='data:image/png;base64,'+(await fs.promises.readFile(file)).toString('base64');return;}}catch{}
   try{const r=await fetch('https://financialmodelingprep.com/image-stock/'+encodeURIComponent(key)+'.png',{signal:AbortSignal.timeout(8000)});
    if(r.ok&&/image\/png/.test(r.headers.get('content-type')||'')){const buf=Buffer.from(await r.arrayBuffer());if(buf.length>0&&buf.length<200000){await fs.promises.writeFile(png+'.tmp',buf);await fs.promises.rename(png+'.tmp',png);out[symbol]='data:image/png;base64,'+buf.toString('base64');return;}}
    if(r.status===404)await fs.promises.writeFile(none,'');}catch{}
  };
  for(let i=0;i<symbols.length;i+=8)await Promise.all(symbols.slice(i,i+8).map(one));return out;
 };
 // 3.2.92: bookmark / search icons (same sources as Android 2.8.49): coins - Upbit, then Binance; stocks (US tickers, Korean codes) - Toss, then FMP.
 // Cached in logo-cache-v1 as sym-<kind>-<symbol>.img (30 days) or .none (3 days); a network error is not remembered as "no logo".
 const LOGO_MISS_TTL=3*86400000,logoMime=b=>b.length>8&&b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47?'image/png':b.length>3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff?'image/jpeg':b.length>12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'image/webp':null;
 const logoUrls=(k,s)=>k==='crypto'?['https://static.upbit.com/logos/'+s+'.png','https://bin.bnbstatic.com/static/assets/logos/'+s+'.png']:/^\d/.test(s)?['https://static.toss.im/png-icons/securities/icn-sec-fill-'+s+'.png']:['https://financialmodelingprep.com/image-stock/'+s.replace(/\./g,'-')+'.png','https://static.toss.im/png-icons/securities/icn-sec-fill-'+s+'.png'];   // US: the plain company logo (FMP) first
 const symbolLogos=async p=>{
  const items=(Array.isArray(p?.items)?p.items:[]).filter(x=>x&&(x.k==='crypto'||x.k==='stock')&&typeof x.s==='string'&&/^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(x.s)).slice(0,300);
  await fs.promises.mkdir(logoDir,{recursive:true});const out={};
  const one=async ({k,s})=>{const id=k+':'+s,base=path.join(logoDir,'sym2-'+k+'-'+s.replace(/\./g,'-')),img=base+'.img',none=base+'.none';
   try{const st=await fs.promises.stat(img);if(Date.now()-st.mtimeMs<LOGO_TTL){const b=await fs.promises.readFile(img),m=logoMime(b);if(m){out[id]='data:'+m+';base64,'+b.toString('base64');return;}}}catch{}
   try{const st=await fs.promises.stat(none);if(Date.now()-st.mtimeMs<LOGO_MISS_TTL){out[id]=null;return;}}catch{}
   let missing=0;const urls=logoUrls(k,s);
   for(const url of urls){try{const r=await fetch(url,{signal:AbortSignal.timeout(8000)});if(r.ok){const b=Buffer.from(await r.arrayBuffer()),m=logoMime(b);if(m&&b.length<200*1024){await fs.promises.writeFile(img+'.tmp',b);await fs.promises.rename(img+'.tmp',img);out[id]='data:'+m+';base64,'+b.toString('base64');return;}missing++;}else if(r.status===404||r.status===403)missing++;}catch{}}
   if(missing===urls.length){await fs.promises.writeFile(none,'').catch(()=>{});out[id]=null;}
  };
  for(let i=0;i<items.length;i+=6)await Promise.all(items.slice(i,i+6).map(one));return out;
 };
 const api={status,get,preferences,configure,fmp,dart,idle:()=>Promise.allSettled([fmp.idle(),sec.idle?.(),dart.idle()])};app.pennyFinancial=api;
 for(const [name,fn]of [['compass:metadata',compassMetadata],['compass:logos',compassLogos],['symbol:logos',symbolLogos],['financial:export',async()=>({...await require('./financial-bundle.cjs').collect(root),preferences:preferences()})],['financial:import',async p=>{await api.idle();const x=p.data?.preferences;if(x&&(!['auto','sec','fmp'].includes(x.preferred)||typeof x.sec?.contact!=='string'))throw Error(L10N('en103.main.fin.connFormat'));const out=await require('./financial-bundle.cjs').apply(root,p.data,p.mode);if(x){const cur=preferences();if(x.sec.contact&&(p.mode==='replace'||!cur.sec.contact))sec.configure({contact:x.sec.contact});if(p.mode==='replace'){configure({preferred:x.preferred});fmp.configure({enabled:x.fmp?.enabled!==false});}}return out;}],['financial:status',status],['financial:settings',preferences],['financial:configure',configure],['financial:company',get],['fmp:status',()=>fmp.status()],['fmp:configure',p=>fmp.configure(p)],['fmp:remove',()=>fmp.remove()],['fmp:probe',()=>fmp.probe()],['fmp:company',p=>fmp.get(p)],['fmp:profile',p=>fmp.profile(p)],['fmp:shares-float',p=>fmp.sharesFloat(p)],['dart:configure',p=>dart.configure(p)],['dart:remove',()=>dart.remove()],['dart:probe',()=>dart.probe()]])ipcMain.handle(name,async(e,p)=>{try{if(!e.senderFrame?.url?.startsWith('file://')||!e.senderFrame.url.includes('/renderer/'))throw Error(L10N('en103.main.fin.winCheck'));return {ok:true,data:await fn(p||{})};}catch(error){return {ok:false,error:{message:error.message}};}});
 ipcMain.handle('asset:profile',async(e,p)=>{try{if(!e.senderFrame?.url?.startsWith('file://')||!e.senderFrame.url.includes('/renderer/'))throw Error(L10N('en103.main.fin.winCheck'));return {ok:true,data:await assetProfile(p||{})};}catch(error){return {ok:false,error:{message:error.message}};}});
 return api;
}
// 3.3.40: the 기업 tab shows a fund card for ETFs (Yahoo quoteSummary, no key) and a coin card for crypto (CoinGecko public API, no key).
// Only fields the source returned are passed on; the renderer shows "없음" for the rest. Kept in memory for 6 h.
const profileCache=new Map(),PROFILE_TTL=6*3600e3;
const raw=v=>Number.isFinite(v?.raw)?v.raw:Number.isFinite(v)?v:null;
async function yahooFund(symbol){
 const YA=require('./yahoo-auth.cjs'),code=String(symbol).toUpperCase();
 if(!/^[A-Z0-9][A-Z0-9.\-]{0,14}$/.test(code))throw Error('ticker');
 const tries=/^\d{6}$|^\d{4}[A-Z]\d$/.test(code)?[code+'.KS',code+'.KQ']:[code.replace(/\./g,'-')];let last;
 for(const y of tries){
  let r;try{r=(await YA.getJson('https://query2.finance.yahoo.com/v10/finance/quoteSummary/'+encodeURIComponent(y)+'?modules=quoteType,fundProfile,topHoldings,assetProfile,summaryProfile,summaryDetail,defaultKeyStatistics'))?.quoteSummary?.result?.[0];}catch(e){last=e;continue;}
  if(!r)continue;
  const fp=r.fundProfile||{},th=r.topHoldings||{},sd=r.summaryDetail||{},ks=r.defaultKeyStatistics||{},ap=r.assetProfile||r.summaryProfile||{};
  const sectors=(th.sectorWeightings||[]).flatMap(o=>Object.entries(o).map(([k,v])=>({sector:k,weight:raw(v)}))).filter(s=>s.weight>0).sort((a,b)=>b.weight-a.weight).slice(0,6);
  return {source:'Yahoo Finance',yahooSymbol:y,quoteType:r.quoteType?.quoteType||null,name:r.quoteType?.longName||r.quoteType?.shortName||null,family:fp.family||null,category:fp.categoryName||null,legalType:fp.legalType||null,
   expenseRatio:raw(fp.feesExpensesInvestment?.annualReportExpenseRatio)??raw(ks.annualReportExpenseRatio),totalAssets:raw(sd.totalAssets)??raw(ks.totalAssets),inceptionDate:ks.fundInceptionDate?.fmt||null,yield:raw(sd.yield),
   summary:ap.longBusinessSummary||null,holdings:(th.holdings||[]).map(h=>({symbol:h.symbol||null,name:h.holdingName||null,weight:raw(h.holdingPercent)})).filter(h=>h.name||h.symbol).slice(0,10),sectors,stockPosition:raw(th.stockPosition),bondPosition:raw(th.bondPosition),fetchedAt:Date.now()};
 }
 if(last)throw last;return null;
}
async function geckoJson(url){const r=await fetch(url,{headers:{Accept:'application/json','User-Agent':'PennyChart'},signal:AbortSignal.timeout(15000)});if(r.status===429)throw Error('CoinGecko: rate limited, try again in a minute');if(!r.ok)throw Error('CoinGecko HTTP '+r.status);return r.json();}
async function geckoCoin(base,hint){
 const code=String(base).toUpperCase();if(!/^[A-Z0-9]{1,15}$/.test(code))throw Error('coin');
 const found=(await geckoJson('https://api.coingecko.com/api/v3/search?query='+encodeURIComponent(code))).coins||[],same=found.filter(c=>String(c.symbol).toUpperCase()===code);
 const names=String(hint||'').toLowerCase().split(/[·/,]/).map(s=>s.trim()).filter(Boolean),byName=same.find(c=>names.includes(String(c.name).toLowerCase()));
 const pick=byName||same.filter(c=>Number.isFinite(c.market_cap_rank)).sort((a,b)=>a.market_cap_rank-b.market_cap_rank)[0]||same[0];
 if(!pick)return {source:'CoinGecko',matched:false,symbol:code,fetchedAt:Date.now()};
 const j=await geckoJson('https://api.coingecko.com/api/v3/coins/'+encodeURIComponent(pick.id)+'?localization=true&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false'),m=j.market_data||{};
 const text=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/\r\n/g,'\n').trim()||null;
 return {source:'CoinGecko',matched:true,ambiguous:same.length>1&&!byName,id:j.id,symbol:String(j.symbol||code).toUpperCase(),name:j.name||null,nameKo:j.localization?.ko&&j.localization.ko!==j.name?j.localization.ko:null,rank:Number.isFinite(j.market_cap_rank)?j.market_cap_rank:null,
  descriptionKo:text(j.description?.ko),descriptionEn:text(j.description?.en),categories:(j.categories||[]).filter(Boolean).slice(0,6),homepage:(j.links?.homepage||[]).find(Boolean)||null,genesisDate:j.genesis_date||null,hashing:j.hashing_algorithm||null,
  marketCapUsd:raw(m.market_cap?.usd),marketCapKrw:raw(m.market_cap?.krw),fdvUsd:raw(m.fully_diluted_valuation?.usd),volumeUsd:raw(m.total_volume?.usd),circulating:raw(m.circulating_supply),total:raw(m.total_supply),max:raw(m.max_supply),athUsd:raw(m.ath?.usd),athDate:m.ath_date?.usd?String(m.ath_date.usd).slice(0,10):null,fetchedAt:Date.now()};
}
async function assetProfile(p={}){
 const kind=p.kind==='coin'?'coin':'fund',key=kind+':'+String(p.symbol||'').toUpperCase(),hit=profileCache.get(key);
 if(!p.force&&hit&&Date.now()-hit.at<PROFILE_TTL)return hit.job;
 const job=kind==='coin'?geckoCoin(p.symbol,p.name):yahooFund(p.symbol);profileCache.set(key,{at:Date.now(),job});job.catch(()=>profileCache.delete(key));return job;
}
module.exports={register,assetProfile};
