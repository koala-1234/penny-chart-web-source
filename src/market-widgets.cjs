const {t:L}=require('./main-locale.cjs');
const fs=require('fs'),path=require('path');
const CATALOG={VIX:{name:'VIX',symbol:'^VIX',unit:'index'},GOLD:{name:L("ui.cf5632c7ab52"),symbol:'GC=F',close17:1,unit:L("ui.17561df3f838")},SILVER:{name:L("ui.38d20ff5c827"),symbol:'SI=F',close17:1,unit:L("ui.17561df3f838")},COPPER:{name:L("ui.7f43f859f32f"),symbol:'HG=F',unit:L("ui.17561df3f838")},OIL:{name:L("ui.17d21ee3827f"),symbol:'CL=F',unit:L("ui.17561df3f838")},BRENT:{name:L("ui.7679d0e2e6fd"),symbol:'BZ=F',unit:L("ui.17561df3f838")},US5Y:{name:L("ui.4c0174d38048"),macro:'US5Y',unit:'%',quoteCnbc:'US5Y',cnbcClose:'ny'},US10Y:{name:L("ui.ea96cf7a3355"),macro:'US10Y',unit:'%',quoteCnbc:'US10Y',cnbcClose:'ny'},US30Y:{name:L("ui.b9dd29ee2a33"),macro:'US30Y',unit:'%',quoteCnbc:'US30Y',cnbcClose:'ny'},JP5Y:{name:L("ui.b4a1d9e6e276"),jp:5,unit:'%',quoteCnbc:'JP5Y',cnbcClose:'tokyo'},JP10Y:{name:L("ui.7db01cfb1164"),jp:10,unit:'%',quoteCnbc:'JP10Y',cnbcClose:'tokyo'},JP30Y:{name:L("ui.7c587c6685f8"),jp:30,unit:'%',quoteCnbc:'JP30Y',cnbcClose:'tokyo'},KR5Y:{name:L("ui.e613eaa3bb51"),kr:'05',unit:'%',quoteCnbc:'KR5Y',cnbcClose:'asia'},KR10Y:{name:L("ui.5bd185a2a9c4"),kr:'10',unit:'%',quoteCnbc:'KR10Y',cnbcClose:'asia'},KR30Y:{name:L("ui.ac5bafa5ae58"),kr:'30',unit:'%'},
 // 3.1.1: index futures, dollar and yen, US 2-year and the 10-2 curve, natural gas, bitcoin and ether (Yahoo; US2Y and the 10-2 curve come from the US Treasury daily yield curve)
 ES:{name:L("macro.ES"),symbol:'ES=F',unit:'pt'},NQ:{name:L("macro.NQ"),symbol:'NQ=F',unit:'pt'},RTY:{name:L("macro.RTY"),symbol:'RTY=F',unit:'pt'},YM:{name:L("macro.YM"),symbol:'YM=F',unit:'pt'},
 DXY:{name:L("macro.DXY"),symbol:'DX-Y.NYB',unit:'index'},USDKRW:{name:L("macro.USDKRW"),symbol:'KRW=X',unit:'KRW'},USDJPY:{name:L("macro.USDJPY"),symbol:'JPY=X',unit:'JPY'},
 US2Y:{name:L("macro.US2Y"),treasury:'US2Y',unit:'%',quoteCnbc:'US2Y',cnbcClose:'ny'},US10Y2Y:{name:L("macro.US10Y2Y"),treasury:'US10Y2Y',unit:'%p'},
 NATGAS:{name:L("macro.NATGAS"),symbol:'NG=F',unit:L("ui.17561df3f838")},BTC:{name:L("macro.BTC"),symbol:'BTC-USD',unit:'USD',utc0:1},ETH:{name:L("macro.ETH"),symbol:'ETH-USD',unit:'USD',utc0:1},SOL:{name:L("macro.SOL"),symbol:'SOL-USD',unit:'USD',utc0:1},
 // 3.2.5: more of the TradingView list (Yahoo values checked against TradingView 10/29). USTECH100 is a broker CFD with no free source (search maps it to NQ futures).
 // 3.2.6: UK 30-year gilt yield from CNBC (Yahoo has none; 10/29 CNBC 5.721% vs TradingView 5.709%).
 NDX:{name:L("macro.NDX"),symbol:'^NDX',unit:'index'},XSP:{name:L("macro.XSP"),symbol:'^XSP',unit:'index'},USDTWD:{name:L("macro.USDTWD"),symbol:'TWD=X',unit:'TWD'},MOVE:{name:L("macro.MOVE"),symbol:'^MOVE',unit:'index'},TA35:{name:L("macro.TA35"),symbol:'TA35.TA',unit:'index'},
 GB30Y:{name:L("macro.GB30Y"),cnbc:'GB30Y-GB',unit:'%'}};
// 3.2.11: the 지표 options list (macro-world.json): US/world/emerging-market indices, FX, more commodities, short rates and bond
// futures, volatility and coins, all Yahoo symbols checked 10/29. Names follow the app language. quoteOnly = Yahoo gives the price
// and its previous close but no daily history (Thailand, Philippines, Vietnam, Egypt, Saudi, Abu Dhabi, Poland).
{const lang=require('./main-locale.cjs').language;for(const x of require('./macro-world.json').items)if(!CATALOG[x.id])CATALOG[x.id]={get name(){return lang()==='en'?x.en:x.ko;},symbol:x.y,unit:x.unit,group:x.g,aka:x.aka||[],world:1,...(x.utc0?{utc0:1}:{}),...(x.quote?{quoteOnly:1}:{})};}
// Yahoo daily candles: the close of the last earlier session than the current price (for the watch list's change %)
// Only the session right before counts: an empty close there is never replaced by an older day's close, and Yahoo's
// chartPreviousClose (the close before the whole range, days back) is never used. No answer → the change shows —.
// 3.2.43: days are the exchange's own dates (gmtoffset): Sydney and Auckland open on the UTC day before, so 10/30's ASX bar is stamped
// 10/29 23:00 UTC with no close yet, and counting UTC days took it for the previous session (ASX200 / NZ50 showed —).
function yahooPrevious(result){const q=result?.indicators?.quote?.[0],t=result?.timestamp||[],off=Number(result?.meta?.gmtoffset)||0,day=x=>new Date((x+off)*1000).toISOString().slice(0,10),now=day(result.meta.regularMarketTime);for(let i=t.length-1;i>=0;i--){if(day(t[i])>=now)continue;const c=q?.close?.[i];return Number.isFinite(c)&&c>0&&Date.parse(now)-Date.parse(day(t[i]))<=8*864e5?c:undefined;}return undefined;}
// Futures: Yahoo's daily bar is sometimes wrong (Brent BZ=F 10/28: daily close 115.32, hourly bars ~111.6 at settlement, TradingView
// 111.64). The daily close is kept only when the last hourly bar of that day agrees within 2%; otherwise there is no verified base.
const hourlyCache=new Map();
async function hourly(symbol){let hit=hourlyCache.get(symbol);
 if(!hit||Date.now()-hit.at>10*60e3){try{const r=(await request('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)+'?interval=60m&range=5d')).chart?.result?.[0];hit={at:Date.now(),t:r?.timestamp||[],c:r?.indicators?.quote?.[0]?.close||[]};}catch{hit={at:Date.now(),t:[],c:[]};}hourlyCache.set(symbol,hit);}
 return hit;}
// 3.2.6: TradingView's GOLD/SILVER (TVC, spot) close their day at 17:00 New York, not at the COMEX settlement (13:30). 10/29: SI=F
// settlement 53.457 gave -0.43% while TradingView showed -1.50% from 53.979; the last futures trade before 17:00 NY was 54.04
// (spot runs ~0.06 under), which gives -1.51%. So the base is the last hourly close that ends by the latest 17:00 NY before the quote.
function nyCutoff(ms){const f=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit'});
 const part=d=>Object.fromEntries(f.formatToParts(d).map(x=>[x.type,x.value]));const p=part(new Date(ms));
 const off=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour)-Math.floor(ms/3600e3)*3600e3;let cut=Date.UTC(+p.year,+p.month-1,+p.day,17)-off;if(cut>ms)cut-=864e5;return cut;}
// Crypto trades all day: TradingView's BTCUSD day starts at 00:00 UTC (10/29 base 81,249.31; Yahoo's hourly close before 00:00 UTC 81,246.97).
// Yahoo's daily crypto bar is sometimes empty (BTC-USD 10/28), so the hourly close is used here as well.
function utcCutoff(ms){return Math.floor(ms/864e5)*864e5;}
// 3.2.43: currencies (Yahoo =X). TradingView's FX_IDC day turns at 17:00 New York and its base is the first hour of the new day:
// 10/30 USDTWD 32.504 and USDKRW 1339.03 = the close of Yahoo's hourly bar that starts at 17:00 NY (21:00 UTC). Yahoo's daily
// TWD=X bar closed at 32.383 (the Taipei session), which gave +0.65% against TradingView's +0.27%.
function dxyCutoff(ms){const cut=nyCutoff(ms)+7200e3;return cut>ms?cut-864e5:cut;}
function fxCutoff(ms){const cut=nyCutoff(ms)+3600e3;return cut>ms?cut-864e5:cut;}
async function nyClose(symbol,result,cutoff=nyCutoff){const at=Number(result?.meta?.regularMarketTime)*1000;if(!Number.isFinite(at))return undefined;const cut=cutoff(at),h=await hourly(symbol);
 for(let i=h.t.length-1;i>=0;i--){const end=(h.t[i]+3600)*1000;if(end>cut)continue;if(cut-end>4*864e5)break;if(Number.isFinite(h.c[i])&&h.c[i]>0)return h.c[i];}return undefined;}
// 3.2.6: UK 30Y gilt from CNBC's 5-minute bars. TradingView's GB30Y shows the London session (bars after ~19:00 UTC and before 07:00 UTC are
// after-hours quotes it leaves out): 10/29 TradingView 5.709 / -0.033 = CNBC's last session bars 5.7093 (10/28) and 5.7419 (10/27).
// CNBC's own previous_day_closing (5.7217) and late quote (5.7213) do not match, so they are not used.
const cnbcCache=new Map();
// last London-session value per UTC date (YYYY-MM-DD → {ms,c}) for the last five days
async function cnbcDays(code){let hit=cnbcCache.get(code);if(!hit||Date.now()-hit.at>5*60e3){const j=await request('https://ts-api.cnbc.com/harmony/app/charts/5D.json?symbol='+encodeURIComponent(code));hit={at:Date.now(),bars:j?.barData?.priceBars||[]};cnbcCache.set(code,hit);}
 // 3.2.43: the day ends with the 18:30 UTC bar, as on TradingView (10/29: 18:30 5.7079 = TradingView 5.708; the 18:55 print 5.7140 gave 0.00% for +0.23%)
 const days=new Map();for(const x of hit.bars){const ms=Number(x.tradeTimeinMills),c=Number(x.close),d=new Date(ms),m=d.getUTCHours()*60+d.getUTCMinutes();if(!Number.isFinite(ms)||!(c>0)||m<420||m>1110)continue;days.set(new Date(ms).toISOString().slice(0,10),{ms,c});}
 return days;}
async function cnbcSession(code){const days=await cnbcDays(code);
 const list=[...days.entries()].sort((a,b)=>a[0]<b[0]?-1:1),cur=list.at(-1),prev=list.at(-2);if(!cur)throw Error(L("ui.721bc35ab895"));
 return{price:cur[1].c,previousClose:prev&&Date.parse(cur[0])-Date.parse(prev[0])<=8*864e5?prev[1].c:null,timestamp:new Date(cur[1].ms).toISOString(),source:'CNBC'};}
// 3.2.43: futures are measured from the exchange settlement, as on TradingView (CL1!, HG1!, ZS1!, BRN1! ...). Yahoo's
// chartPreviousClose of a one-day chart is that settlement: 10/30 HG 6.6025, ZS 1234.75, BZ 110.8, LE 226.3, PA 1004.5 all equal
// TradingView, while the daily bar's close (HG 6.581, ZS 1219.75) is a later trade. Brent's wrong daily bar no longer matters.
const settleCache=new Map();
async function settlement(symbol){let hit=settleCache.get(symbol);
 if(!hit||Date.now()-hit.at>10*60e3){let v;try{v=Number((await request('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)+'?interval=1d&range=1d')).chart?.result?.[0]?.meta?.chartPreviousClose);}catch{}hit={at:Date.now(),v:v>0?v:undefined};settleCache.set(symbol,hit);}
 return hit.v;}
// 3.2.43: Treasury and Korean yields from CNBC 5-minute bars, with TradingView's day: US closes at 17:00 New York (its base is the
// last print by 17:05: 10/29 US10Y 21:03 UTC 4.937, US5Y 4.741, US30Y 5.297, US2Y 4.602 = TradingView), Korea at the end of the Seoul
// session (last print of the previous UTC day: KR5Y 3.913, KR10Y 4.100 = TradingView). The official closes used before were a day
// apart or measured at another hour (US10Y base 4.989 → -0.80% while TradingView showed +0.34%).
const cnbcBarsCache=new Map();
async function cnbcQuote(code,mode){let hit=cnbcBarsCache.get(code);
 if(!hit||Date.now()-hit.at>60e3){const j=await request('https://ts-api.cnbc.com/harmony/app/charts/5D.json?symbol='+encodeURIComponent(code));hit={at:Date.now(),bars:(j?.barData?.priceBars||[]).map(x=>({ms:Number(x.tradeTimeinMills),c:Number(x.close)})).filter(x=>Number.isFinite(x.ms)&&x.c>0)};cnbcBarsCache.set(code,hit);}
 const bars=hit.bars;let last=bars.at(-1);if(!last)throw Error(L("ui.721bc35ab895"));let prev;
 if(mode==='ny'){const cut=nyCutoff(last.ms)+5*60e3;for(let k=bars.length-1;k>=0;k--)if(bars[k].ms<=cut){prev=bars[k];break;}}
 else if(mode==='tokyo'){
  // JGB yields: the day is the Tokyo session, closing 15:30 JST (06:30 UTC); CNBC keeps printing overseas quotes after it, which
  // TradingView leaves out (10/29 06:31 2.843 ≈ TradingView 2.842; the 23:56 print 2.801 is not a close). Before: the Ministry of Finance
  // file, one day behind (+0.31% on 10/30 while TradingView showed -2.67%).
  const cutOf=d=>Date.parse(d+'T06:30:00Z'),dayOf=ms=>new Date(ms).toISOString().slice(0,10),barBy=cut=>{for(let k=bars.length-1;k>=0;k--)if(bars[k].ms<=cut)return bars[k];};
  const today=dayOf(last.ms),shown=last.ms>cutOf(today)?barBy(cutOf(today)):last;if(shown)last=shown;
  const days=[...new Set(bars.map(b=>dayOf(b.ms)))].filter(d=>d<dayOf(last.ms)).sort();const d=days.at(-1);if(d)prev=barBy(cutOf(d));}
 else{const day=new Date(last.ms).toISOString().slice(0,10);for(let k=bars.length-1;k>=0;k--)if(new Date(bars[k].ms).toISOString().slice(0,10)<day){prev=bars[k];break;}}
 return{price:last.c,previousClose:prev&&last.ms-prev.ms<=8*864e5?prev.c:null,timestamp:new Date(last.ms).toISOString(),source:'CNBC'};}
async function checkedPrevious(symbol,result){return symbol.endsWith('=F')?settlement(symbol):yahooPrevious(result);}
async function request(url,text=false){const r=await fetch(url,{headers:{'User-Agent':'Penny Chart market display'},signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(L("ui.8858cde4c0dd")+r.status);return text?r.text():r.json();}
function parseJapan(text,year){const lines=text.trim().split(/\r?\n/),headerIndex=lines.findIndex(l=>/Date/i.test(l)&&/5|10/.test(l));if(headerIndex<0)throw Error(L("ui.8d0d9d15ed3a"));const head=lines[headerIndex].split(',').map(v=>v.replaceAll('"','').trim()),idx=head.findIndex(s=>new RegExp('^'+year+'(?:\\s|Y|$)','i').test(s));if(idx<0)throw Error(L("ui.0a4b21d47e90"));for(let i=lines.length-1;i>headerIndex;i--){const values=lines[i].split(',').map(v=>v.replaceAll('"','').trim());if(/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(values[0])&&values[idx]!==''&&values[idx]!=='-'&&Number.isFinite(+values[idx])){let previousClose;for(let j=i-1;j>headerIndex&&previousClose===undefined;j--){const v=lines[j].split(',').map(x=>x.replaceAll('"','').trim());if(/^\d{4}\//.test(v[0])&&v[idx]!==''&&v[idx]!=='-'&&Number.isFinite(+v[idx]))previousClose=+v[idx];}return {price:+values[idx],previousClose,timestamp:values[0],source:L("ui.e40cf9c9af1c")};}}throw Error(L("ui.db5fcfb807d7"));}
function parseKorea(xml,year,date){for(const match of xml.matchAll(/<BISComDspDatDTO>([\s\S]*?)<\/BISComDspDatDTO>/g)){const block=match[1],field=n=>block.match(new RegExp('<val'+n+'>([^<]*)</val'+n+'>'))?.[1]?.trim();if(field(1)!=='국고채권('+year+'년)')continue;const raw=field(4)||field(3);if(raw&&Number.isFinite(Number(raw)))return {price:Number(raw),timestamp:date,source:L("ui.d3ac8b195995")};}throw Error(L("ui.b3cee23f788a"));}
async function koreaRates(requestedDate){async function call(fn,date=''){const body='<?xml version="1.0" encoding="utf-8"?><message><proframeHeader><pfmAppName>BIS-KOFIABOND</pfmAppName><pfmSvcName>BISLastAskPrcROPSrchSO</pfmSvcName><pfmFnName>'+fn+'</pfmFnName></proframeHeader><systemHeader></systemHeader><BISComDspDatDTO>'+(date?'<val1>'+date+'</val1>':'')+'</BISComDspDatDTO></message>';const r=await fetch('https://www.kofiabond.or.kr/proframeWeb/XMLSERVICES/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8',Referer:'https://www.kofiabond.or.kr/'},body,signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(L("ui.33b48f6af9ee")+r.status);return r.text();}const max=requestedDate?'':await call('getExistMaxDate'),date=requestedDate||max.match(/<val1>(\d{8})<\/val1>/)?.[1];if(!date)throw Error(L("ui.afb4329ecd29"));return {date:date.slice(0,4)+'-'+date.slice(4,6)+'-'+date.slice(6),xml:await call('listDay',date)};}
function create(root,{macro,fetchQuote=request}={}){const file=path.join(root,'market-widget-cache.json');let cache={};try{cache=JSON.parse(fs.readFileSync(file,'utf8'));}catch{}const pending=new Map();let japanJob,koreaJob;
 async function one(id){const info=CATALOG[id];if(!info)throw Error(L("ui.fbb9a6f83e6c"));const old=cache[id];if(old&&'previousClose' in old&&Date.now()-old.fetchedAt<(info.symbol||info.spread?60000:3600000))return old;if(pending.has(id))return pending.get(id);const job=(async()=>{try{let value;if(info.spread){const [a,b]=await Promise.all(info.spread.map(one));if(!Number.isFinite(a?.price)||!Number.isFinite(b?.price))throw Error(L("ui.721bc35ab895"));value={price:a.price-b.price,previousClose:Number.isFinite(a.previousClose)&&Number.isFinite(b.previousClose)?a.previousClose-b.previousClose:null,timestamp:a.timestamp,source:a.source};}else if(info.quoteCnbc){value=await cnbcQuote(info.quoteCnbc,info.cnbcClose);}else if(info.cnbc){value=await cnbcSession(info.cnbc);}else if(info.treasury){/* US Treasury daily par yield curve (official close; the 2-year future on Yahoo barely trades) */if(!macro)throw Error(L("ui.721bc35ab895"));const d=await macro(info.treasury),pts=(d?.points||[]).filter(x=>Number.isFinite(x.value)),last=pts.at(-1);if(!last)throw Error(L("ui.721bc35ab895"));value={price:last.value,previousClose:pts.at(-2)?.value??null,timestamp:new Date(last.time*1000).toISOString(),source:d.source};}else if(info.macro){const raw=await fetchQuote('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent({US5Y:'^FVX',US10Y:'^TNX',US30Y:'^TYX'}[id])+'?interval=1d&range=5d'),meta=raw.chart?.result?.[0]?.meta;if(!Number.isFinite(meta?.regularMarketPrice))throw Error(L("ui.721bc35ab895"));value={price:meta.regularMarketPrice,previousClose:yahooPrevious(raw.chart.result[0]),timestamp:new Date(meta.regularMarketTime*1000).toISOString(),source:L("ui.d16faacebac3")};}else if(info.jp){if(!japanJob)japanJob=fetchQuote('https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/jgbcme.csv',true).finally(()=>setTimeout(()=>japanJob=null,3600000).unref());value=parseJapan(await japanJob,info.jp);}else if(info.kr){if(!koreaJob)koreaJob=(async()=>{const latest=await koreaRates(),end=Date.parse(latest.date+'T00:00:00Z');let prev=null;for(let i=1;i<=7&&!prev;i++){const d=new Date(end-i*86400000);if([0,6].includes(d.getUTCDay()))continue;try{const r=await koreaRates(d.toISOString().slice(0,10).replaceAll('-',''));if(r.xml.includes('국고채권'))prev=r;}catch{}}return {...latest,prev};})().finally(()=>setTimeout(()=>koreaJob=null,3600000).unref());const rates=await koreaJob;value=parseKorea(rates.xml,Number(info.kr),rates.date);if(rates.prev)try{value.previousClose=parseKorea(rates.prev.xml,Number(info.kr),rates.prev.date).price;}catch{}}else{const data=await fetchQuote('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(info.symbol)+'?interval=1d&range='+(info.quoteOnly?'1d':'5d')),result=data.chart?.result?.[0];if(!result||!Number.isFinite(result.meta.regularMarketPrice))throw Error(data.chart?.error?.description||L("ui.7061faacf3ab"));value={price:result.meta.regularMarketPrice,previousClose:info.quoteOnly?(Number(result.meta.chartPreviousClose)>0?Number(result.meta.chartPreviousClose):undefined):info.close17?await nyClose(info.symbol,result):/=X$/.test(info.symbol)?await nyClose(info.symbol,result,fxCutoff):info.symbol==='DX-Y.NYB'?await nyClose(info.symbol,result,dxyCutoff):info.utc0?await nyClose(info.symbol,result,utcCutoff):await checkedPrevious(info.symbol,result),timestamp:new Date(result.meta.regularMarketTime*1000).toISOString(),source:L("ui.bb4c4faa4957")};}
 const row={id,...info,...value,fetchedAt:Date.now()};cache[id]=row;fs.writeFileSync(file+'.tmp',JSON.stringify(cache));fs.renameSync(file+'.tmp',file);return row;}catch(e){return old?{...old,stale:true,error:e.message}:{id,...info,price:null,error:e.message};}finally{pending.delete(id);}})();pending.set(id,job);return job;}
 // minute and hour bars (VIX 1m, 5m … 4h): Yahoo intraday for every Yahoo-sourced item. 3m is built from 1m, 2h and 4h from 1h.
 // Yahoo keeps 1m for 7 days, 2m–30m for 60 days and 1h for 2 years. Kept in memory for a minute (the chart polls every minute).
 const INTRADAY={'1m':['1m','7d',60],'3m':['1m','7d',180],'5m':['5m','60d',300],'15m':['15m','60d',900],'30m':['30m','60d',1800],'1h':['60m','730d',3600],'2h':['60m','730d',7200],'4h':['60m','730d',14400]};
 const BASE_SEC={'1m':60,'5m':300,'15m':900,'30m':1800,'60m':3600};
 const yahooOf=symbol=>CATALOG[symbol]?.symbol||{US5Y:'^FVX',US10Y:'^TNX',US30Y:'^TYX'}[symbol];
 const intradayCache=new Map();
 const normInterval=v=>{const t=String(v||'1d');return t==='1M'||/^1mo$/i.test(t)?'1mo':/^1w$/i.test(t)?'1w':/^(1d|d)$/i.test(t)?'1d':/^\d+h$/i.test(t)?t.toLowerCase():t;};
 async function intraday(symbol,iv){
  const [base,range,size]=INTRADAY[iv],key=symbol+'|'+iv,hit=intradayCache.get(key);if(hit&&Date.now()-hit.at<55000)return hit.data;
  const raw=await fetchQuote('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(yahooOf(symbol))+'?interval='+base+'&range='+range),r=raw.chart?.result?.[0],v=r?.indicators?.quote?.[0];
  if(!r||!v)throw Error(raw.chart?.error?.description||L("ui.d1ed5bf5772a"));
  const buckets=new Map();
  for(let i=0;i<(r.timestamp||[]).length;i++){const b={time:r.timestamp[i],open:v.open[i],high:v.high[i],low:v.low[i],close:v.close[i],volume:v.volume[i]||0};
   if(![b.time,b.open,b.high,b.low,b.close].every(Number.isFinite)||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close))continue;
   const t=size===BASE_SEC[base]?b.time:Math.floor(b.time/size)*size,old=buckets.get(t);   // only 3m, 2h and 4h are built from smaller bars
   if(old){old.high=Math.max(old.high,b.high);old.low=Math.min(old.low,b.low);old.close=b.close;old.volume+=b.volume;}else buckets.set(t,{...b,time:t});}
  let bars=[...buckets.values()].sort((a,b)=>a.time-b.time);
  // Yahoo stamps the bar still forming with the current time (16:20 on a 1h chart): put it on the grid of the bar before it,
  // or into that bar when it falls inside it
  if(bars.length>1){const last=bars.at(-1),prev=bars.at(-2),t=prev.time+Math.floor((last.time-prev.time)/size)*size;
   if(t===prev.time){prev.high=Math.max(prev.high,last.high);prev.low=Math.min(prev.low,last.low);prev.close=last.close;prev.volume+=last.volume;bars=bars.slice(0,-1);}else last.time=t;}
  if(!bars.length)throw Error(L("ui.d1ed5bf5772a"));
  const info=CATALOG[symbol]||{},data={bars,source:L("ui.bb4c4faa4957")+(info.symbol?.endsWith('=F')?L("ui.cf9244a8ef9b"):''),unit:info.unit,name:info.name,fetchedAt:Date.now()};
  intradayCache.set(key,{at:Date.now(),data});return data;
 }
 async function history({symbol,interval='1d',before,countBack=300}={}){
 const info=CATALOG[symbol];if(!info)throw Error(L("ui.68388dfda389"));const iv=normInterval(interval);
 if(INTRADAY[iv]){
  // treasury, Japanese and Korean yields and the 10-2 spread are published once a day: there are no minute bars to show
  if(!yahooOf(symbol))throw Error(require('./main-locale.cjs').language()==='en'?info.name+' is published once a day, so only daily, weekly and monthly bars exist.':info.name+'은(는) 하루 한 번 발표되는 자료라 일봉·주봉·월봉만 있습니다.');
  const data=await intraday(symbol,iv);let bars=data.bars;if(Number.isFinite(before))bars=bars.filter(b=>b.time<before);
  const count=Math.min(5000,Math.max(20,Number(countBack)||300));return {...data,bars:bars.slice(-count),hasMore:false};
 }
 if(!['1d','1w','1mo'].includes(iv))throw Error(L("ui.b5ef6287be4d"));
 const historyFile=path.join(root,'macro-chart-'+symbol+'.json');let stored;try{stored=JSON.parse(fs.readFileSync(historyFile,'utf8'));}catch{}
 let data=stored;
 // 3.2.7: GB30Y charts saved by 3.2.6 hold weekly bars (CNBC 5Y.json), so a saved CNBC chart without the daily mark is fetched again.
 if(!stored||Date.now()-stored.fetchedAt>3600000||info.cnbc&&!stored.daily){try{let bars=[],source;
 // CNBC's 5Y range is weekly bars and ALL is quarterly; 1Y is daily bars going back about two years. Each bar is stamped at
 // midnight New York; CNBC also keeps Saturday/Sunday bars from after-hours quotes (10/24-10/25), which TradingView does not have.
 if(info.cnbc){const j=await fetchQuote('https://ts-api.cnbc.com/harmony/app/charts/1Y.json?symbol='+encodeURIComponent(info.cnbc));for(const x of j?.barData?.priceBars||[]){const b={time:Math.floor(Number(x.tradeTimeinMills)/1000),open:+x.open,high:+x.high,low:+x.low,close:+x.close,volume:0};if([b.time,b.open,b.high,b.low,b.close].every(Number.isFinite)&&![0,6].includes(new Date(b.time*1000).getUTCDay()))bars.push(b);}source='CNBC';
 // CNBC's daily close (10/28 5.7217) is not TradingView's (5.709), so the last five days take the London-session close the quote uses.
 try{const days=await cnbcDays(info.cnbc);for(const b of bars){const v=days.get(new Date(b.time*1000).toISOString().slice(0,10));if(v){b.close=v.c;b.high=Math.max(b.high,v.c);b.low=Math.min(b.low,v.c);}}}catch{}
 }else if(info.treasury){const d=await macro(info.treasury);for(const x of d?.points||[])if(Number.isFinite(x.value))bars.push({time:x.time,open:x.value,high:x.value,low:x.value,close:x.value,volume:0});source=d?.source;
 }else if(info.spread){const [a,b]=await Promise.all(info.spread.map(id=>history({symbol:id,interval:'1d'}))),day=t=>Math.floor(t/86400),other=new Map(b.bars.map(x=>[day(x.time),x.close]));for(const x of a.bars){const c=other.get(day(x.time));if(Number.isFinite(c)){const v=x.close-c;bars.push({time:x.time,open:v,high:v,low:v,close:v,volume:0});}}source=a.source;
 }else if(info.jp){const text=(await fetchQuote('https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/historical/jgbcme_all.csv',true))+'\n'+(await fetchQuote('https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/jgbcme.csv',true)),lines=text.trim().split(/\r?\n/),h=lines.findIndex(l=>/Date/i.test(l)&&/5|10/.test(l)),head=lines[h]?.split(',').map(v=>v.replaceAll('"','').trim())||[],idx=head.findIndex(v=>new RegExp('^'+info.jp+'(?:\\s|Y|$)','i').test(v));if(idx<0)throw Error(L("ui.87de98572be6"));for(const line of lines.slice(h+1)){const v=line.split(',').map(x=>x.replaceAll('"','').trim()),time=Date.parse(v[0].split('/').map((x,i)=>i?x.padStart(2,'0'):x).join('-')+'T00:00:00Z')/1000,c=Number(v[idx]);if(Number.isFinite(time)&&v[idx]!==''&&v[idx]!=='-'&&Number.isFinite(c))bars.push({time,open:c,high:c,low:c,close:c,volume:0});}source=L("ui.e40cf9c9af1c");
 }else if(info.kr){const latest=await koreaRates(),end=Date.parse(latest.date+'T00:00:00Z');bars=stored?.bars||[];const dates=Array.from({length:stored?7:45},(_,i)=>new Date(end-i*86400000)).filter(d=>![0,6].includes(d.getUTCDay()));for(const d of dates){const day=d.toISOString().slice(0,10);if(bars.some(b=>b.time===d.getTime()/1000))continue;try{const r=day===latest.date?latest:await koreaRates(day.replaceAll('-','')),v=parseKorea(r.xml,Number(info.kr),r.date);bars.push({time:d.getTime()/1000,open:v.price,high:v.price,low:v.price,close:v.price,volume:0});}catch{}}source=L("ui.d3ac8b195995");
 }else{const yahoo=info.symbol||{US5Y:'^FVX',US10Y:'^TNX',US30Y:'^TYX'}[symbol],raw=await fetchQuote('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(yahoo)+'?interval=1d&range=10y'),r=raw.chart?.result?.[0],v=r?.indicators?.quote?.[0];if(!r||!v)throw Error(raw.chart?.error?.description||L("ui.d1ed5bf5772a"));for(let i=0;i<r.timestamp.length;i++){const b={time:r.timestamp[i],open:v.open[i],high:v.high[i],low:v.low[i],close:v.close[i],volume:v.volume[i]||0};if([b.time,b.open,b.high,b.low,b.close].every(Number.isFinite)&&b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close))bars.push(b);}source=L("ui.bb4c4faa4957")+(info.symbol?.endsWith('=F')?L("ui.cf9244a8ef9b"):'');}
 bars=[...new Map(bars.map(b=>[b.time,b])).values()].sort((a,b)=>a.time-b.time);if(!bars.length)throw Error(L("ui.d1ed5bf5772a"));data={bars,source,unit:info.unit,name:info.name,fetchedAt:Date.now(),daily:1};fs.writeFileSync(historyFile+'.tmp',JSON.stringify(data));fs.renameSync(historyFile+'.tmp',historyFile);
 }catch(e){if(!stored)throw e;data={...stored,stale:true,error:e.message};}}
 let bars=data.bars;if(iv==='1w'||iv==='1mo'){const buckets=new Map();for(const b of bars){const d=new Date(b.time*1000);if(iv==='1mo')d.setUTCDate(1);else d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));d.setUTCHours(0,0,0,0);const t=d.getTime()/1000,old=buckets.get(t);if(old){old.high=Math.max(old.high,b.high);old.low=Math.min(old.low,b.low);old.close=b.close;old.volume+=b.volume;}else buckets.set(t,{...b,time:t});}bars=[...buckets.values()];}
 if(Number.isFinite(before))bars=bars.filter(b=>b.time<before);const count=Math.min(5000,Math.max(20,Number(countBack)||300)),more=bars.length>count;return {...data,bars:bars.slice(-count),hasMore:more};
 }
 // 3.2.8: how late each quote runs, from the source itself. Yahoo's quote data (exchangeDataDelayedBy, 10/29): CME/CBOT/COMEX/NYMEX
 // futures and ICE dollar index 10 min, MOVE/XSP/VIX/Cboe yields/Tel Aviv 15, KRX and Osaka 20, currencies and coins 0. US stocks say
 // 15 but their price is "Nasdaq Real Time Price", so that source counts as live. The quote API needs Yahoo's cookie and crumb.
 // CNBC marks GB30Y realTime, but it is read as 5-minute bars refreshed every 5 minutes, so up to 10 minutes.
 // 3.3.30: the cookie + crumb moved to yahoo-auth.cjs (the options chain uses it too)
 const YA=require('./yahoo-auth.cjs'),delayCache=new Map(),UA=YA.UA,yahooCrumb=YA.crumb;
 async function feedDelay({symbol,exchange}={}){symbol=String(symbol||'').trim().toUpperCase();if(!/^[0-9A-Z.\-^=]{1,20}$/.test(symbol))throw Error('symbol');
  const key=exchange+':'+symbol,hit=delayCache.get(key);if(hit&&Date.now()-hit.at<12*3600e3)return hit.v;
  const info=exchange==='MACRO'?CATALOG[symbol]:null;let v;
  if(info?.cnbc)v={upTo:10,source:'CNBC'};
  else if(info&&!yahooOf(symbol))v={daily:true};
  else{const ys=info?[yahooOf(symbol)]:/^\d[0-9A-Z]{5}$/.test(symbol)?[symbol+'.KS',symbol+'.KQ']:[symbol.replace('.','-')],a=await yahooCrumb();
   const j=await (await fetch('https://query2.finance.yahoo.com/v7/finance/quote?symbols='+encodeURIComponent(ys.join(','))+'&crumb='+encodeURIComponent(a.crumb),{headers:{...UA,Cookie:a.cookie},signal:AbortSignal.timeout(12000)})).json();
   const q=(j?.quoteResponse?.result||[]).find(r=>Number.isFinite(r.exchangeDataDelayedBy));if(!q){YA.reset();throw Error('no delay');}
   const live=/real ?time/i.test(q.quoteSourceName||'');v={minutes:live?0:q.exchangeDataDelayedBy,source:'Yahoo · '+(live?q.quoteSourceName:q.fullExchangeName||q.exchange||'')};}
  delayCache.set(key,{at:Date.now(),v});return v;}
 return {history,feedDelay,catalog:CATALOG,async quotes(ids){if(!Array.isArray(ids)||ids.length>40||ids.some(id=>!CATALOG[id]))throw Error(L("ui.3cd45a83e0e2"));const rows=[];for(const id of [...new Set(ids)])rows.push(await one(id));return rows;}};
}
module.exports={CATALOG,create,parseJapan,parseKorea};
