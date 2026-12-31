import {t as l10n,language} from "./i18n.mjs";
import {symbolIcon,factsFor,fmtBig} from './symbol-visual.mjs';
import {parseSpread,spreadName} from './spread-feed.mjs';
// TradingView-style symbol search: one dialog for US + KR, opened from the symbol pill, Ctrl+K, "/" or by typing on the chart.
// Two AI rows ride along with the matches: "AI로 종목 찾기" (the AI sends its picks with show_symbols and they are listed here as
// "AI가 N개 종목을 찾았어요") and "AI 스크리닝" (the AI writes a formula and starts the screener). A sentence puts them first.
import {SYMBOL_UNIVERSE,searchUniverse,relatedUniverse,koreanName} from './universe.mjs';
import {runAiTask,engineName} from './ai-tasks.mjs';
import {norm,variants,subsequence} from './ko-spelling.mjs';
const RECENT_KEY='desktop.symbolSearch.recent',MAX_RECENT=12,LIMIT=80;
const CHO=['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const choseong=s=>[...s].map(ch=>{const c=ch.charCodeAt(0)-0xAC00;return c>=0&&c<11172?CHO[Math.floor(c/588)]:ch;}).join('');
const KR_ETF=/^(KODEX|TIGER|ACE|SOL|RISE|KBSTAR|HANARO|ARIRANG|PLUS|KOSEF|TIMEFOLIO|파워|마이다스|에셋플러스|히어로즈|WOORI|1Q|BNK|UNICORN|VITA|FOCUS|TRUSTON|DAISHIN343|KCGI|KIWOOM|마이티|TREX|ITF|HK|에셋|USEC)\b/i;
const US_ETF=new Set(['SPY','QQQ','IWM','DIA','VOO','VTI','IVV','SOXL','TQQQ','SQQQ','ARKK','GLD','EWY','XLK','XLF','XLE','SMH','SOXX','TLT','SLV','UVXY','SCHD','JEPI','VXUS','VEA','VWO','XLV','XLY','XLI','XLP','XLU','XLB','XLRE','XLC','KWEB','FXI','TSLL','NVDL','LABU']);
// Large caps first when several names match equally (e.g. 초성 ㅅㅅ → 삼성전자 before 삼성화재).
const POPULAR=new Set(['005930','000660','373220','207940','005380','000270','068270','035420','035720','005490','051910','006400','105560','055550','012330','028260','066570','003550','032830','086790','015760','034020','042700','012450','247540','086520','196170','069500','229200','NVDA','AAPL','MSFT','AMZN','GOOGL','GOOG','META','TSLA','AVGO','AMD','NFLX','PLTR','IONQ','SPY','QQQ','TQQQ','SOXL','COST','JPM','V','MU','INTC','ORCL','TSM','ASML','COIN','MSTR']);
const TABS=[['all',l10n("ui.934dd25ec5f7")],['crypto',l10n("ui.13468aa80bcb")],['us',l10n("ui.8a9d64bd994a")],['kospi',l10n("menus.aa7fe95c8772")],['kosdaq',l10n("menus.3aee034cd32c")],['etf','ETF'],['index',l10n("ui.765fdba1309b")]];
const kindOf=e=>e.market==='MACRO'?'macro':e.market==='CRYPTO'?'crypto':['KOSPI','KOSDAQ'].includes(e.symbol)?'index':(/ETF/.test(e.name||'')&&e.market==='US'?'etf':null)||(e.market==='US'?(US_ETF.has(e.symbol)?'etf':'stock'):(KR_ETF.test(e.name)?'etf':'stock'));
const inTab=(e,tab)=>tab==='all'||(tab==='index'&&e.market==='MACRO')||(tab==='crypto'&&e.market==='CRYPTO')||(tab==='us'&&e.market==='US')||(tab==='kospi'&&e.exchange==='KOSPI')||(tab==='kosdaq'&&e.exchange==='KOSDAQ')||(tab==='etf'&&kindOf(e)==='etf')||(tab==='index'&&(kindOf(e)==='index'||(e.market==='US'&&['SPY','QQQ','DIA','IWM'].includes(e.symbol))));
// Macro charts (VIX, futures, government bond yields; market-widgets.cjs CATALOG) are not in the stock universe.
// Loose aliases in Korean and English, either word order, spaces ignored: 일본 30년 · 일30 · 30년물 일본 · 日本30 · JP30 · japan 30y · jgb30 ...
const MATURITY=n=>[n,n+l10n("menus.cdb4230f4113"),n+l10n("ui.b284bf7ce4f4"),n+'y',n+'yr',n+'year',n+'years'];
const RATE_PLACES={US:[l10n("ui.8a9d64bd994a"),l10n("ui.877d1db8d39d"),l10n("ui.124eebe704d9"),l10n("ui.3134a06bbebd"),'us','usa','ust','america','treasury'],JP:[l10n("ui.d7a6e266ca8d"),l10n("ui.06cf3e90de6e"),l10n("ui.d6292487d0e7"),l10n("ui.740251ccbc46"),'日本','jp','jpn','japan','jgb'],KR:[l10n("menus.900e95b6971a"),l10n("ui.eddea29aaace"),l10n("ui.e04e1cef6dee"),l10n("ui.8a9447e8cfce"),l10n("ui.5487fb71f9aa"),l10n("menus.abb3c37e1642"),'kr','kor','korea','ktb']};
const RATE_NAMES={US:l10n("ui.8a9d64bd994a"),JP:l10n("ui.d7a6e266ca8d"),KR:l10n("menus.900e95b6971a")};
const MACRO_ITEMS=[
 {symbol:'VIX',name:l10n("ui.913a4c7e29d6"),aka:['vix',l10n("ui.3cd302b79ca1"),l10n("ui.dd3bbdd8cfc0"),l10n("ui.1fa9c7ae49b9"),l10n("ui.a4d92fcc59c9"),'fear','volatility']},
 {symbol:'GOLD',name:l10n("ui.e5e0a9b4e66a"),aka:['gc1!','xauusd',l10n("ui.cf5632c7ab52"),l10n("ui.715d9a37ce16"),l10n("ui.f96d97629ad4"),'gold','gc','xau']},
 {symbol:'SILVER',name:l10n("ui.ca0e522cf908"),aka:['si1!',l10n("ui.38d20ff5c827"),l10n("ui.63a486b86d3d"),l10n("ui.76267325b8e9"),'silver','si','xag']},
 {symbol:'COPPER',name:l10n("ui.7ef8c9f81479"),aka:['hg1!',l10n("menus.7f43f859f32f"),l10n("ui.f8dc4933c980"),l10n("ui.3507d70052f3"),'copper','hg']},
 {symbol:'OIL',name:l10n("ui.d0b2311cb4f3"),aka:['cl1!','wti',l10n("menus.312162a92d4f"),l10n("ui.092386a9d969"),l10n("ui.6fcc99ddb385"),l10n("ui.ea010f45a9d0"),'oil','crude','cl',l10n("ui.576e9c558b7a")]},
 {symbol:'BRENT',name:l10n("ui.775cadba1b4e"),aka:['brn1!','bz1!',l10n("ui.7679d0e2e6fd"),l10n("ui.729f74ca2364"),'brent','bz']},
 // index futures, dollar, gas and the 3.2.5–3.2.6 additions (market-widgets.cjs CATALOG), findable by TradingView's tickers: "1!" = front month
 {symbol:'ES',name:l10n("macro.ES"),aka:['es1!','es=f','eminisp500']},
 {symbol:'NQ',name:l10n("macro.NQ"),aka:['nq1!','nq=f','emininasdaq','ustech100','ustech100c','ustech100cfd','us100cash']}, // USTECH100 is a broker CFD (no free source): the Nasdaq 100 future is the closest real market
 {symbol:'RTY',name:l10n("macro.RTY"),aka:['rty1!','rty=f','russell2000']},
 {symbol:'YM',name:l10n("macro.YM"),aka:['ym1!','ym=f','dowjones']},
 {symbol:'NATGAS',name:l10n("macro.NATGAS"),aka:['ng1!','ng=f','naturalgas','natgas']},
 {symbol:'DXY',name:l10n("macro.DXY"),aka:['dxy','dx1!','dollarindex']},
 {symbol:'USDKRW',name:l10n("macro.USDKRW"),aka:['usdkrw','krw=x']},
 {symbol:'USDJPY',name:l10n("macro.USDJPY"),aka:['usdjpy','jpy=x']},
 {symbol:'NDX',name:l10n("macro.NDX"),aka:['ndx','nasdaq100','nas100','us100']},
 {symbol:'XSP',name:l10n("macro.XSP"),aka:['xsp','minispx']},
 {symbol:'USDTWD',name:l10n("macro.USDTWD"),aka:['usdtwd','twd=x']},
 {symbol:'MOVE',name:l10n("macro.MOVE"),aka:['move','moveindex']},
 {symbol:'TA35',name:l10n("macro.TA35"),aka:['ta35','telaviv35']},
 {symbol:'GB30Y',name:l10n("macro.GB30Y"),aka:['gb30y','uk30y','gilt30','gilt30y']},
 {symbol:'BTC',name:l10n("macro.BTC"),aka:['btcusd','xbtusd']},
 {symbol:'ETH',name:l10n("macro.ETH"),aka:['ethusd']},
 {symbol:'SOL',name:l10n("macro.SOL"),aka:['solana','solusd']}, // TradingView's SOLANA (without this it matched the stock HSDT "Solana Company")
 ...Object.entries(RATE_PLACES).flatMap(([c,places])=>[5,10,30].map(n=>({symbol:c+n+'Y',name:RATE_NAMES[c]+' '+n+l10n("menus.8ac1384a6e79"),aka:[...places.flatMap(p=>MATURITY(String(n)).flatMap(m=>[p+m,m+p])),...MATURITY(String(n))]})))
].map(e=>({...e,market:'MACRO',exchange:'MACRO',aka:e.aka.map(a=>a.toLowerCase())}));
// 3.2.11: the world list from market-widgets (macro-world.json) joins the search once the 지표 tab has read the catalog
export function addMacroItems(list){let added=0;for(const x of list||[]){if(!x?.id||MACRO_ITEMS.some(e=>e.symbol===x.id))continue;MACRO_ITEMS.push({symbol:x.id,name:x.name,market:'MACRO',exchange:'MACRO',aka:[x.id,...(x.aka||[])].map(a=>String(a).toLowerCase())});added++;}if(added)window.dispatchEvent(new Event('symbol-universe-updated'));return added;}
// words that only say "bond / yield" are dropped before matching: 일본 30년 국채 금리 → 일본30년
const macroQuery=raw=>raw.toLowerCase().replace(/(국채|채권|금리|수익률|만기|treasury|bonds?|yields?|notes?|rates?|선물|futures?)/g,'').replace(/[\s·._\-/]/g,'');
// A typed ticker that names a macro item: its TradingView name or alias (ES1!, VIX, GOLD, MOVE …), or its own id when no stock has it.
// Used by the bookmark box and the AI's watchlist_add, so VIX is not saved as VIXM or GOLD as the Gold.com stock.
export function macroLookup(query,isStock=()=>false){const raw=String(query||'').trim();if(!raw)return null;const mq=macroQuery(raw);if(!mq)return null;
 return MACRO_ITEMS.find(e=>e.aka.includes(mq))||MACRO_ITEMS.find(e=>e.symbol.toLowerCase()===mq&&!isStock(e.symbol))||null;}
function macroScore(e,mq){if(!mq)return 0;if(e.symbol.toLowerCase()===mq||e.aka.includes(mq))return 96;if(mq.length>=2&&e.aka.some(a=>a.startsWith(mq)))return 72;if(mq.length>=3&&e.name.replace(/\s/g,'').toLowerCase().includes(mq))return 50;return 0;}
const readRecent=()=>{try{const v=JSON.parse(localStorage.getItem(RECENT_KEY)||'[]');return Array.isArray(v)?v.filter(s=>typeof s==='string').slice(0,MAX_RECENT):[];}catch{return [];}};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
export function initSymbolSearch({openSymbol,addWatch,hasWatch}){
 let universe=SYMBOL_UNIVERSE.map(e=>({...e,cho:e.market==='KR'?choseong(e.name||''):''})),bySymbol=new Map([...universe,...MACRO_ITEMS].map(e=>[e.symbol,e]));
 let tab='all',results=[],cursor=0,purpose='chart',ai=null;// ai: {kind,text,engine,task,status,lines,items,title,message}
 window.addEventListener('symbol-universe-updated',()=>{universe=SYMBOL_UNIVERSE.map(e=>({...e,cho:e.market==='KR'?choseong(e.name||''):''}));bySymbol=new Map([...universe,...MACRO_ITEMS].map(e=>[e.symbol,e]));if(dialog.open)run();});
 const dialog=el('dialog');dialog.id='symbolSearchDialog';dialog.setAttribute('aria-label',l10n("ui.b9a99e85b11e"));
 const head=el('div','ss-head'),title=el('h2',null,l10n("ui.b9a99e85b11e")),close=el('button','ss-close','×');close.type='button';close.setAttribute('aria-label',l10n("ui.94b7dba15907"));head.append(title,close);
 const box=el('div','ss-box'),input=el('input');input.id='symbolSearchInput';input.placeholder=l10n('search.relatedPlaceholder');input.autocomplete='off';input.spellcheck=false;input.setAttribute('role','combobox');input.setAttribute('aria-controls','symbolSearchList');input.setAttribute('aria-expanded','true');
 const clear=el('button','ss-clear','×');clear.type='button';clear.setAttribute('aria-label',l10n("ui.4ad5cff139e8"));box.append(input,clear);
 const tabs=el('div','ss-tabs');tabs.setAttribute('role','tablist');
 for(const [id,label] of TABS){const b=el('button',null,label);b.type='button';b.dataset.ssTab=id;b.setAttribute('role','tab');b.onclick=()=>{tab=id;run();input.focus();};tabs.append(b);}
 const list=el('div','ss-list');list.id='symbolSearchList';list.setAttribute('role','listbox');
 const foot=el('div','ss-foot');dialog.append(head,box,tabs,list,foot);document.body.append(dialog);
 function score(e,q,qc){const sym=e.symbol.toLowerCase(),name=norm(e.name);
  if(sym===q)return 100;if(sym.startsWith(q))return 85-Math.min(sym.length-q.length,10);if(name===q)return 95;if(name.startsWith(q))return 70;if(qc&&e.cho?.startsWith(qc))return 65;if(sym.includes(q))return 55;if(name.includes(q))return 45;if(qc&&e.cho?.includes(qc))return 35;return 0;}
 function run(){
  const raw=input.value.trim(),q=raw.toLowerCase(),qc=/^[ㄱ-ㅎ]+$/.test(raw)?raw:'';clear.hidden=!raw;
  for(const b of tabs.children){const on=b.dataset.ssTab===tab;b.classList.toggle('selected',on);b.setAttribute('aria-selected',String(on));}
  if(!q){const recent=readRecent().map(s=>bySymbol.get(s)||{symbol:s,name:s,market:/^\d/.test(s)?'KR':'US',exchange:/^\d/.test(s)?'KRX':'US'}).filter(e=>inTab(e,tab));
   results=recent.length&&tab==='all'?recent:universe.filter(e=>inTab(e,tab)).slice(0,LIMIT);paint(recent.length&&tab==='all'?l10n("ui.d7fe4172a7e6"):null);return;}
  const forms=variants(raw),scored=[];for(const e of universe){if(!inTab(e,tab))continue;let s=0;for(const v of forms)s=Math.max(s,score(e,v,qc));if(s)scored.push([s,e]);}
  // Korean aliases of US tickers (엔비디아 → NVDA) come from the shared universe search.
  const related=relatedUniverse(raw).filter(h=>inTab(h.row,tab)),relatedBySymbol=new Map(related.map(h=>[h.row.symbol,h]));
  // 3.2.92: Map lookup instead of scored.find — a one-letter query ("n") matches ~12k rows and the old merge was 12k × 12k.
  const scoredBySymbol=new Map();for(const x of scored)if(!scoredBySymbol.has(x[1].symbol))scoredBySymbol.set(x[1].symbol,x); // first one wins, like find()
  for(const hit of related){const found=scoredBySymbol.get(hit.row.symbol);if(found)found[0]=Math.max(found[0],hit.score);else{const x=[hit.score,bySymbol.get(hit.row.symbol)||hit.row];scored.push(x);scoredBySymbol.set(hit.row.symbol,x);}}
  const matched=new Set(scored.map(x=>x[1]));for(const hit of searchUniverse(raw,20)){const e=bySymbol.get(hit.symbol);if(e&&inTab(e,tab)&&!matched.has(e))scored.push([75,e]);}
  if(scored.length<5&&forms.length&&forms[0].length>=2){const seen=new Set(scored.map(x=>x[1]));for(const e of universe){if(scored.length>=LIMIT)break;if(!inTab(e,tab)||seen.has(e))continue;const name=norm(e.name);if(forms.some(v=>subsequence(name,v)))scored.push([20,e]);}} // lenient fallback: 삼전 -> 삼성전자
  {const mq=macroQuery(raw);for(const e of MACRO_ITEMS){if(!inTab(e,tab))continue;const s=macroScore(e,mq);if(s)scored.push([s+(s>=96?10:0),e]);}}
  for(const x of scored){if(POPULAR.has(x[1].symbol)&&!relatedBySymbol.get(x[1].symbol)?.related)x[0]+=9;if(x[1].exchange==='BINANCE')x[0]+=2;} // same coin: the USD (Binance) listing first; Upbit prices are in KRW
  scored.sort((a,b)=>b[0]-a[0]||(a[1].market===b[1].market?0:a[1].market==='US'?-1:1)||a[1].symbol.localeCompare(b[1].symbol));
  results=scored.slice(0,LIMIT).map(x=>{const h=relatedBySymbol.get(x[1].symbol);return h?.reason?{...x[1],related:h.related,reason:h.related?l10n('search.related',{topic:h.reason}):h.reason}:x[1];});
  {const sp=parseSpread(raw);if(sp&&tab==='all'){results=results.filter(e=>e.symbol!==sp.symbol);results.unshift({symbol:sp.symbol,name:spreadName(sp)+(sp.op==='/'?l10n('en103.ui.ratioSuffix'):l10n('en103.ui.spreadSuffix')),market:/^\d/.test(sp.a)?'KR':'US',exchange:/^\d/.test(sp.a)?'KRX':'US',spread:true});}}   // 3.2.94: SPY/QQQ style spreads
  const code=raw.toUpperCase();if(/^[0-9A-Z.\-]{1,20}$/.test(code)&&!results.some(e=>e.symbol===code)&&tab==='all')results.splice(/^[A-Z]{1,5}$/.test(code)?Math.min(3,results.length):results.length,0,{symbol:code,name:l10n("ui.0bd483c93a0f"),market:/^\d[0-9A-Z]{5}$/.test(code)?'KR':'US',exchange:/^\d[0-9A-Z]{5}$/.test(code)?'KRX':'US',manual:true});
  if(purpose==='chart'&&raw.length>=2&&tab==='all'){const rows=[{ai:'search',symbol:l10n("ui.c5e121e3d63c"),name:raw,market:'AI'},{ai:'screen',symbol:l10n("ui.02d509e772e9"),name:raw,market:'AI'}];results=!results.length?[...rows,...results]:[...results,...rows];}
  paint(null);
 }
 // ---- AI find / screen ----
 function startAi(kind,text){if(ai?.status==='running')ai.task.cancel();
  ai={kind,text,status:'running',lines:[],items:null,title:'',message:''};
  try{ai.task=runAiTask(kind,text,ev=>{if(!ai||ev.runId&&ev.runId!==ai.task?.runId)return;
   if(ev.type==='status')ai.lines.push(ev.text);else if(ev.type==='error')ai.message=ev.text;else if(ev.type==='done'){ai.status='done';if(!ai.items&&!ai.screened&&!ai.message)ai.message=(ev.raw||'').trim().slice(0,600)||l10n("ui.82f7889e0152");}
   if(dialog.open&&!input.value.trim())paintAi();});ai.engine=ai.task.engine;}catch(e){ai.status='done';ai.message=e.message;}
  input.value='';paintAi();}
 window.addEventListener('ai:symbols',e=>{if(!ai||ai.kind!=='search')return;ai.items=e.detail.items;ai.title=e.detail.title;if(dialog.open&&!input.value.trim())paintAi();});
 window.addEventListener('ai:screener',e=>{if(!ai||ai.kind!=='screen')return;ai.screened=true;ai.message=l10n("ui.04b33e3814b4")+e.detail.title+l10n("ui.ec865360f0a1")+e.detail.described;if(dialog.open&&!input.value.trim())paintAi();});
 function paintAi(){const running=ai.status==='running';
  if(ai.items){results=ai.items.map(x=>({...(bySymbol.get(x.symbol)||{symbol:x.symbol,name:x.name,market:x.market||(/^\d/.test(x.symbol)?'KR':'US'),exchange:x.exchange}),reason:x.reason}));cursor=0;paint(l10n("ui.1d91ecc9f543")+results.length+l10n("ui.e5021f73f33d")+ai.title);}
  else{results=[];list.replaceChildren(el('div','ss-caption',(ai.kind==='search'?l10n("ui.31f3f08d3495"):l10n("ui.02d509e772e9"))+' · "'+ai.text+'" · '+engineName(ai.engine||'')));
   const box=el('div','ss-ai');box.append(el('div','ss-ai-state'+(running?' ai-wait':''),running?(ai.kind==='search'?l10n("ui.caec5edff1ce"):l10n("ui.bbbe65c95e3d")):l10n("ui.8d8680373c2b")));
   for(const line of ai.lines.slice(-3))box.append(el('div','ss-ai-line',line));if(ai.message)box.append(el('div','ss-ai-msg',ai.message));
   if(running){const stop=el('button','ss-ai-stop',l10n("ui.9cb606b22df4"));stop.type='button';stop.onclick=()=>ai.task.cancel();box.append(stop);}list.append(box);}
  foot.textContent=ai.items?l10n("ui.85dfe8a3c57b"):l10n("ui.992029d374d2");}
 function mark(text,q){const span=el('span');const i=q?text.toLowerCase().indexOf(q):-1;if(i<0){span.textContent=text;return span;}span.append(text.slice(0,i),el('mark',null,text.slice(i,i+q.length)),text.slice(i+q.length));return span;}
 function paint(caption){
  const q=input.value.trim().toLowerCase();cursor=Math.min(cursor,Math.max(0,results.length-1));list.replaceChildren();
  if(caption)list.append(el('div','ss-caption',caption));
  results.forEach((e,i)=>{const row=el('div','ss-row'+(i===cursor?' active':''));row.setAttribute('role','option');row.setAttribute('aria-selected',String(i===cursor));row.dataset.index=i;
   const flag=el('span','ss-flag '+(e.ai?'ai':e.market==='KR'?'kr':e.market==='MACRO'?'macro':'us'),e.ai?'✦':e.market==='CRYPTO'?'₿':e.market==='KR'?'KR':e.market==='MACRO'?(/Y$/.test(e.symbol)?'%':'◆'):'US');
   if(!e.ai)symbolIcon(e.symbol,e.name,{market:e.market,onLogo:icon=>{flag.replaceChildren(icon);flag.classList.add('has-logo');}});   // 3.2.92: the market badge becomes the logo when there is one
   const sym=el('span','ss-sym');sym.append(mark(e.symbol,q));
   const name=el('span','ss-name');{const ko=!e.ai&&e.market==='US'&&language==='ko'?koreanName(e.symbol):'';name.append(mark((ko&&ko!==e.name?ko+' · ':'')+(e.name||''),q));}   // 코카콜라 · Coca-Cola
   const kind=el('span','ss-kind',e.ai?(e.ai==='search'?l10n("ui.9357a7f6f956"):l10n("ui.717f241c9bbf")):e.spread?(e.symbol.includes('/')?l10n('en103.ui.ratio'):l10n('en103.ui.spread')):e.reason||{crypto:l10n("ui.13468aa80bcb"),etf:'ETF',index:l10n("ui.765fdba1309b"),macro:/Y$/.test(e.symbol)?l10n("ui.d6602bf89173"):e.symbol==='VIX'?l10n("ui.765fdba1309b"):l10n("ui.9c52d8093940"),stock:e.market==='KR'?l10n("ui.e861734b49bb"):'stock'}[kindOf(e)]||'');if(e.reason){kind.classList.add('ss-reason');kind.classList.toggle('ss-related',!!e.related);kind.title=e.reason;}
   const ex=el('span','ss-ex',e.ai?'':e.exchange==='US'?'US':e.exchange==='MACRO'?l10n("ui.e6ebeebe7d67"):e.exchange);
   const tv=el('span','ss-num','—'),mc=el('span','ss-num','—');tv.title=l10n('en103.ui.tradeValueTip');mc.title=l10n('en103.ui.marketCap');   // 3.2.92
   if(!e.ai&&!e.spread&&e.market!=='MACRO'&&kindOf(e)!=='index')factsFor(e.symbol,v=>{tv.textContent=fmtBig(v.turnover,v.cur);mc.textContent=fmtBig(v.marketCap,v.cur);},{isLive:()=>row.isConnected});
   row.append(flag,sym,name,tv,mc,kind,ex);
   // 3.2.94: '비교' overlays this symbol on the chart instead of opening it (TradingView Compare)
   if(purpose==='chart'&&!e.ai&&!e.spread&&e.market!=='MACRO'){const b=el('button','ss-cmp',l10n('en103.ui.compare'));b.type='button';b.tabIndex=-1;b.title=l10n('en103.ui.compareTip');b.onpointerdown=ev=>ev.preventDefault();b.onclick=ev=>{ev.stopPropagation();dialog.close();window.chartCompare?.(e.symbol);};row.append(b);}
   if(purpose==='watch'&&!e.ai){const added=hasWatch(e.symbol);const b=el('button','ss-add'+(added?' added':''),added?'✓':'＋');b.type='button';b.tabIndex=-1;b.title=added?l10n("ui.c6cbb7cb7ef4"):l10n("ui.a3d644ee250b");row.append(b);}
   row.onpointerdown=ev=>ev.preventDefault();row.onclick=()=>{cursor=i;choose();};row.onmousemove=()=>{if(cursor!==i){cursor=i;highlight();}};list.append(row);});
  if(results.some(e=>!e.ai)){const h=el('div','ss-row ss-colhead');h.append(el('span',''),el('span','',l10n('en103.ui.symbolCol')),el('span',''),el('span','ss-num',l10n('en103.ui.tradeValue')),el('span','ss-num',l10n('en103.ui.marketCap')),el('span',''),el('span',''));if(purpose==='watch'||purpose==='chart'&&results.some(e=>!e.ai&&!e.spread&&e.market!=='MACRO'))h.append(el('span',''));list.prepend(h);}
  if(!results.length)list.append(el('div','ss-empty',l10n("ui.ed2b6e363fe1")));
  foot.textContent=purpose==='watch'?l10n("ui.cf6131580a05"):l10n("ui.cae91a1f1fe8")+universe.filter(e=>e.market==='US').length+l10n("ui.5798c722e6d6")+universe.filter(e=>e.market==='KR').length+l10n("en103.lead.symbolsSuffix");
 }
 function highlight(){for(const row of list.querySelectorAll('.ss-row')){const on=Number(row.dataset.index)===cursor;row.classList.toggle('active',on);row.setAttribute('aria-selected',String(on));if(on)row.scrollIntoView({block:'nearest'});}}
 async function choose(){const e=results[cursor];if(!e)return;if(e.ai){startAi(e.ai,e.name);return;}
  const recent=[e.symbol,...readRecent().filter(s=>s!==e.symbol)].slice(0,MAX_RECENT);try{localStorage.setItem(RECENT_KEY,JSON.stringify(recent));}catch{}
  if(purpose==='watch'){await addWatch(e.symbol);paint(null);input.select();return;}
  if(purpose==='compare'){dialog.close();window.chartCompare?.(e.symbol);return;}
  dialog.close();try{await openSymbol(e);}catch(err){document.querySelector('#status').textContent=err.message;document.querySelector('#connectionStatus').textContent=err.message;}}
 // 3.2.92: typing (and every Hangul jamo while composing) waits 60 ms so a burst of keys runs one search; Enter/arrows/Tab flush it first.
 let pending=0;const flush=()=>{if(!pending)return;clearTimeout(pending);pending=0;if(!input.value.trim()&&ai)paintAi();else run();};
 input.oninput=()=>{cursor=0;clearTimeout(pending);pending=setTimeout(()=>{pending=0;if(!input.value.trim()&&ai)paintAi();else run();},60);};clear.onclick=()=>{input.value='';cursor=0;run();input.focus();};close.onclick=()=>dialog.close();
 input.onkeydown=e=>{if(e.isComposing)return;if(['ArrowDown','ArrowUp','Enter','Tab'].includes(e.key))flush();
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(results.length){cursor=(cursor+(e.key==='ArrowDown'?1:-1)+results.length)%results.length;highlight();}}
  else if(e.key==='Enter'){e.preventDefault();choose();}
  else if(e.key==='Tab'){e.preventDefault();const i=TABS.findIndex(t=>t[0]===tab);tab=TABS[(i+(e.shiftKey?-1:1)+TABS.length)%TABS.length][0];cursor=0;run();}};
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 // 3.2.94 (user): the search opens right under the box (or the chart name / button) that was clicked, not in the middle of the screen,
 // and closes when the user clicks anywhere else (or presses Esc). It is a plain (non-modal) dialog so the chart stays usable.
 let anchorEl=null;
 const place=()=>{const a=anchorEl&&anchorEl.isConnected&&anchorEl.getClientRects().length?anchorEl:[...document.querySelectorAll('#chartControls .oac-sym')].find(x=>x.getClientRects().length&&x.getBoundingClientRect().width>0);
  const W=Math.min(760,innerWidth-16);let left=8,top=60;if(a&&a.getClientRects().length){const r=a.getBoundingClientRect();left=Math.max(8,Math.min(r.left,innerWidth-W-8));top=Math.min(r.bottom+4,innerHeight-260);}else{left=Math.max(8,(innerWidth-W)/2);top=Math.max(8,innerHeight*0.08);}
  Object.assign(dialog.style,{left:left+'px',top:top+'px',width:W+'px',height:Math.max(240,Math.min(600,innerHeight-top-12))+'px'});};
 const show=anchor=>{anchorEl=anchor||null;if(!dialog.open)dialog.show();place();};
 document.addEventListener('pointerdown',e=>{if(!dialog.open)return;const t=e.target;if(dialog.contains(t)||anchorEl?.contains?.(t)||t.closest?.('#chartControls .oac-sym'))return;dialog.close();},true);
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dialog.close();}});
 addEventListener('resize',()=>{if(dialog.open)place();});
 return {ask(kind,text){show();purpose='chart';title.textContent=l10n("ui.b9a99e85b11e");startAi(kind,text);input.focus();},open(prefill='',opts={}){purpose=opts.purpose||'chart';title.textContent=purpose==='watch'?l10n("ui.d237a2940a89"):purpose==='compare'?l10n('en103.ui.compareTitle'):l10n("ui.b9a99e85b11e");tab='all';cursor=0;input.value=prefill;show(opts.anchor);if(!prefill&&ai&&purpose==='chart')paintAi();else run();input.focus();const end=input.value.length;input.setSelectionRange(end,end);},get isOpen(){return dialog.open;}};
}
