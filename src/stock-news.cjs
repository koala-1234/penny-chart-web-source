const {t:L}=require('./main-locale.cjs');
const fsp=require('fs/promises'),path=require('path');
// Public RSS sources (no key). Checked 2026-10-28: each answers with fresh items over https.
// home: the country a source writes about (null = world news, the title decides). on: fetched by default.
// tz: offset added to dates that carry none (연합인포맥스 writes "2026-10-28 12:19:58").
// skip: URL paths left out (조선비즈 also carries its Japanese edition, entertainment and sports).
const SOURCES=[
 {id:'hk',url:'https://www.hankyung.com/feed/finance',hosts:['www.hankyung.com'],home:'KR',on:true},
 {id:'yna',url:'https://www.yna.co.kr/rss/economy.xml',hosts:['www.yna.co.kr'],home:'KR',on:true},
 {id:'mk',url:'https://www.mk.co.kr/rss/50200011/',hosts:['www.mk.co.kr'],home:'KR',on:true},
 {id:'einfomax',url:'https://news.einfomax.co.kr/rss/allArticle.xml',hosts:['news.einfomax.co.kr'],home:'KR',on:true,tz:'+09:00'},
 {id:'chosunbiz',url:'https://biz.chosun.com/arc/outboundfeeds/rss/?outputType=xml',hosts:['biz.chosun.com'],home:'KR',on:false,skip:/^\/(jp|en|cn|entertainment|sports)\//},
 {id:'sedaily',url:'https://www.sedaily.com/rss/finance',hosts:['www.sedaily.com'],home:'KR',on:false},
 {id:'fnnews',url:'https://www.fnnews.com/rss/r20/fn_realnews_stock.xml',hosts:['www.fnnews.com'],home:'KR',on:false},
 {id:'edaily',url:'http://rss.edaily.co.kr/stock_news.xml',hosts:['www.edaily.co.kr'],home:'KR',on:false,https:true},
 {id:'newsis',url:'https://newsis.com/RSS/economy.xml',hosts:['www.newsis.com','newsis.com'],home:'KR',on:false},
 {id:'cnbc',url:'https://www.cnbc.com/id/100003114/device/rss/rss.html',hosts:['www.cnbc.com'],home:'US',on:true},
 {id:'fj',url:'https://www.financialjuice.com/feed.ashx?xy=rss',hosts:['www.financialjuice.com'],home:null,on:true,urgent:true},
 {id:'bloomberg',url:'https://feeds.bloomberg.com/markets/news.rss',hosts:['www.bloomberg.com'],home:null,on:true},
 {id:'marketwatch',url:'https://feeds.content.dowjones.io/public/rss/mw_topstories',hosts:['www.marketwatch.com'],home:'US',on:true},
 {id:'cnbctech',url:'https://www.cnbc.com/id/19854910/device/rss/rss.html',hosts:['www.cnbc.com'],home:'US',on:false},
 {id:'ft',url:'https://www.ft.com/markets?format=rss',hosts:['www.ft.com'],home:null,on:false},
 {id:'investing',url:'https://www.investing.com/rss/news_25.rss',hosts:['www.investing.com'],home:null,on:false,tz:'+00:00'},
 {id:'nasdaq',url:'https://www.nasdaq.com/feed/rssoutbound?category=Markets',hosts:['www.nasdaq.com'],home:'US',on:false},
 {id:'seekingalpha',url:'https://seekingalpha.com/market_currents.xml',hosts:['seekingalpha.com'],home:'US',on:false},
 {id:'bbc',url:'https://feeds.bbci.co.uk/news/business/rss.xml',hosts:['www.bbc.co.uk','www.bbc.com'],home:null,on:false},
 {id:'coindesk',url:'https://www.coindesk.com/arc/outboundfeeds/rss/',hosts:['www.coindesk.com'],home:null,on:false},
 {id:'fed',url:'https://www.federalreserve.gov/feeds/press_all.xml',hosts:['www.federalreserve.gov'],home:'US',on:false},
];
const BY_ID=new Map(SOURCES.map(s=>[s.id,s]));
// 3.2.0 callers (ticker, sub-tab block) still ask by market
const LEGACY={US:'cnbc',KR:'hk',FJ:'fj'};
const nameOf=s=>s.id==='fj'?'FinancialJuice':s.id==='cnbc'?L("ui.2c661a093442"):s.id==='hk'?L("ui.db3ad089c383"):L('newsSrc.'+s.id);
// Per-symbol headlines (news filter "symbol"): Google News search RSS for the symbol's name, kept in memory only (5 minutes, at most 30 searches).
const SYMBOL_HOST='news.google.com';
const symbolUrl=(query,lang)=>'https://news.google.com/rss/search?q='+encodeURIComponent(query)+(lang==='en'?'&hl=en-US&gl=US&ceid=US:en':'&hl=ko&gl=KR&ceid=KR:ko');
const OPEN_HOSTS=new Set([SYMBOL_HOST,...SOURCES.flatMap(s=>s.hosts.flatMap(h=>[h,h.replace(/^www\./,'')]))]);
const FRESH_MS=300000,FORCE_MS=20000,PARALLEL=4,MAX_ITEMS=60;
function text(s){return String(s||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/&#(\d+);/g,(_m,n)=>+n<=0x10ffff?String.fromCodePoint(+n):'').replace(/&#x([0-9a-f]+);/gi,(_m,n)=>parseInt(n,16)<=0x10ffff?String.fromCodePoint(parseInt(n,16)):'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').trim();}
const fieldOf=(body,k)=>text(body.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+k+'>'))?.[1]);
// dates become ISO strings; "Tue,27 Oct 2026 …" (파이낸셜뉴스) and zone-less "2026-10-28 12:19:58" are repaired first
function isoDate(raw,tz){let s=String(raw||'').trim().replace(/^([A-Za-z]{3}),(\S)/,'$1, $2');if(!s)return '';if(tz&&/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(s))s=s.replace(' ','T')+tz;const ms=Date.parse(s);return Number.isFinite(ms)?new Date(ms).toISOString():'';}
function parseSource(xml,source){
 if(!source)throw Error(L("ui.5156077fb811"));const name=nameOf(source);
 return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)].map(m=>{const field=k=>fieldOf(m[1],k);let url=field('link');if(source.https)url=url.replace(/^http:\/\//,'https://');
  try{const u=new URL(url);if(u.protocol!=='https:'||!source.hosts.some(h=>u.hostname===h||u.hostname===h.replace(/^www\./,''))||source.skip?.test(u.pathname))return null;}catch{return null;}
  return {title:field('title').replace(/\s+/g,' ').slice(0,300),url,published:isoDate(field('pubDate')||field('dc:date'),source.tz),source:name,sourceId:source.id};}).filter(r=>r?.title).slice(0,MAX_ITEMS);
}
// kept for older callers: parse(xml,'US'|'KR'|'FJ')
const parse=(xml,market)=>parseSource(xml,BY_ID.get(LEGACY[market]));
// Google News titles end with " - Publisher"; the publisher becomes the source and is cut from the title.
function parseSymbol(xml){return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)].map(m=>{const url=fieldOf(m[1],'link'),publisher=fieldOf(m[1],'source');let title=fieldOf(m[1],'title');try{const u=new URL(url);if(u.protocol!=='https:'||u.hostname!==SYMBOL_HOST)return null;}catch{return null;}const tail=title.match(/\s[-|]\s([^-|]{2,60})$/),loose=s=>s.toLowerCase().replace(/\.(com|co\.kr|net)\b|[^a-z0-9가-힣]/g,'');if(tail&&publisher&&(loose(tail[1]).includes(loose(publisher))||loose(publisher).includes(loose(tail[1]))))title=title.slice(0,tail.index).trim();return {title:title.slice(0,300),url,published:isoDate(fieldOf(m[1],'pubDate')),source:publisher||'Google News'};}).filter(r=>r?.title).slice(0,40);}
async function fetchText(url){const r=await fetch(url,{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error(L("ui.59165e8bb1ef")+r.status);const buf=new Uint8Array(await r.arrayBuffer()),head=new TextDecoder('latin1').decode(buf.subarray(0,200)),cs=(r.headers.get('content-type')||'').match(/charset=([\w-]+)/i)?.[1]||head.match(/encoding=["']([\w-]+)/i)?.[1]||'utf-8';let dec;try{dec=new TextDecoder(cs);}catch{dec=new TextDecoder('utf-8');}return dec.decode(buf);}
// Everything here is asynchronous: at most PARALLEL downloads at once, each source at most every 5 minutes
// (a forced refresh still waits 20 seconds since the last one), the same request in flight is shared, and the
// on-disk copy (used only when a download fails) is read and written with fs/promises.
function create(root,{request=fetchText}={}){
 const jobs=new Map(),memory=new Map(),symbols=new Map(),dir=path.join(root,'news-cache');let active=0;const waiting=[];
 const slot=async fn=>{if(active>=PARALLEL)await new Promise(r=>waiting.push(r));active++;try{return await fn();}finally{active--;waiting.shift()?.();}};
 const file=id=>path.join(dir,id+'.json');
 async function saved(id){if(memory.has(id))return memory.get(id);try{const v=JSON.parse(await fsp.readFile(file(id),'utf8'));memory.set(id,v);return v;}catch{return null;}}
 async function persist(id,value){try{await fsp.mkdir(dir,{recursive:true});await fsp.writeFile(file(id)+'.tmp',JSON.stringify(value));await fsp.rename(file(id)+'.tmp',file(id));}catch{}}
 async function bySource(id,force){
  const source=BY_ID.get(id);if(!source)throw Error(L("ui.5156077fb811"));
  const old=await saved(id),age=old?Date.now()-old.fetchedAt:Infinity;
  if(old&&(age<FORCE_MS||(!force&&age<FRESH_MS)))return old;
  if(jobs.has(id))return jobs.get(id);
  const job=slot(async()=>{try{const items=parseSource(await request(source.url),source);if(!items.length)throw Error(L("ui.f73bd1f0d0ee"));const value={source:nameOf(source),sourceId:id,items,fetchedAt:Date.now()};memory.set(id,value);void persist(id,value);return value;}
   catch(e){if(old)return {...old,stale:true,error:e.message};throw e;}finally{jobs.delete(id);}});
  jobs.set(id,job);return job;
 }
 async function bySymbol({query,lang,force}){const q=String(query||'').replace(/[\u0000-\u001f"]/g,' ').trim().slice(0,80);if(!q)throw Error(L("ui.5156077fb811"));const key=(lang==='en'?'en':'ko')+'|'+q,old=symbols.get(key);if(old&&!force&&Date.now()-old.fetchedAt<FRESH_MS)return old;if(jobs.has('SYM|'+key))return jobs.get('SYM|'+key);const job=slot(async()=>{try{const value={market:'SYM',query:q,items:parseSymbol(await request(symbolUrl('"'+q+'" when:7d',lang))),fetchedAt:Date.now(),source:'Google News'};symbols.delete(key);symbols.set(key,value);while(symbols.size>30)symbols.delete(symbols.keys().next().value);return value;}catch(e){if(old)return {...old,stale:true,error:e.message};throw e;}finally{jobs.delete('SYM|'+key);}});jobs.set('SYM|'+key,job);return job;}
 async function get({market,source,force=false,query,lang,list}={}){
  if(list)return {sources:SOURCES.map(s=>({id:s.id,name:nameOf(s),home:s.home,on:s.on,urgent:!!s.urgent}))};
  if(market==='SYM')return bySymbol({query,lang,force});
  const id=source||LEGACY[market||'US'];if(!id)throw Error(L("ui.5156077fb811"));
  const v=await bySource(id,force);return market?{...v,market}:v;
 }
 return {get};
}
function register({app,ipcMain}){ipcMain.handle('news:open',async(_e,url)=>{try{const u=new URL(url);if(u.protocol!=='https:'||!OPEN_HOSTS.has(u.hostname))throw Error(L("ui.8801b7f15978"));await require('electron').shell.openExternal(u.href);return {ok:true};}catch(e){return {ok:false,error:{message:e.message}};}});const api=create(app.getPath('userData'));app.openalgoNews=api;ipcMain.handle('news:get',async(_e,p)=>{try{return {ok:true,data:await api.get(p)};}catch(e){return {ok:false,error:{message:e.message}};}});}
module.exports={create,register,parse,parseSource,parseSymbol,isoDate,SOURCES};
