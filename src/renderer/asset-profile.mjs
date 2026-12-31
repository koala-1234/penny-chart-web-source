// 3.3.40: the 기업 tab by asset type. ETFs get a fund card (Yahoo Finance quoteSummary + the app's leverage catalogs),
// coins a coin card (CoinGecko), everything else stays the company view in research-panels.mjs.
// Only what a source returned is shown; a missing value reads "없음" / "n/a", never a guess.
import {uiLocale,t as l10n} from './i18n.mjs';
import {lookupSymbol} from './universe.mjs';
import {LEVERAGE_CATALOG,CATALOG_CHECKED} from './leverage-catalog.mjs';
import {MARKET_LEVERAGE_CATALOG} from './leverage-market-catalog.mjs';

const CATALOG=new Map([...MARKET_LEVERAGE_CATALOG,...LEVERAGE_CATALOG].map(r=>[String(r.symbol).toUpperCase(),r]));
const TEXT={
 ko:{none:'없음',fund:'ETF 정보',type:'종류',plain:'일반 ETF',leveraged:'레버리지 {n}배',inverse:'인버스 {n}배',notInCatalog:'앱 레버리지 목록에 없음',issuer:'운용사',underlying:'기초자산',benchmark:'추종 지수',category:'분류',expense:'총보수',assets:'순자산',inception:'설정일',yield:'분배율',legal:'법적 형태',
  holdings:'주요 보유종목',noHoldings:'보유종목 데이터 없음 (Yahoo Finance가 제공하지 않음)',sectors:'업종 비중',stocks:'주식 비중',bonds:'채권 비중',about:'설명',aboutEn:'Yahoo Finance 원문(영어)',catalogNote:'레버리지·인버스 배수와 기초자산은 발행사 목록 기준({date} 확인): {url}',
  coin:'코인 정보',name:'이름',symbol:'심볼',rank:'시총 순위',categories:'분류',genesis:'시작일',hashing:'합의/해시 방식',homepage:'홈페이지',market:'시장 데이터 (CoinGecko)',cap:'시가총액',fdv:'완전 희석 가치',vol24:'24시간 거래대금',circ:'유통량',total:'총 공급량',max:'최대 공급량',circRatio:'유통 비율',ath:'사상 최고가',
  geckoId:'CoinGecko ID: {id}',ambiguous:'같은 티커의 코인이 여러 개라 시총 순위가 가장 높은 코인으로 맞췄습니다.',noMatch:'CoinGecko에서 {symbol} 티커를 찾지 못했습니다.',noDesc:'설명 데이터 없음',more:'전체 보기',
  loading:'불러오는 중…',source:'출처: {source} · {time} 기준',failed:'불러오지 못했습니다: {error}',price:'시세'},
 en:{none:'n/a',fund:'ETF profile',type:'Type',plain:'Plain ETF',leveraged:'{n}x leveraged',inverse:'{n}x inverse',notInCatalog:'Not in the app\'s leverage list',issuer:'Issuer',underlying:'Underlying',benchmark:'Benchmark',category:'Category',expense:'Expense ratio',assets:'Net assets',inception:'Inception',yield:'Yield',legal:'Legal type',
  holdings:'Top holdings',noHoldings:'No holdings data (not provided by Yahoo Finance)',sectors:'Sector weights',stocks:'Stocks',bonds:'Bonds',about:'About',aboutEn:'Yahoo Finance text',catalogNote:'Leverage, direction and underlying from issuer listings (checked {date}): {url}',
  coin:'Coin profile',name:'Name',symbol:'Symbol',rank:'Market cap rank',categories:'Categories',genesis:'Genesis',hashing:'Hashing',homepage:'Website',market:'Market data (CoinGecko)',cap:'Market cap',fdv:'Fully diluted value',vol24:'24h volume',circ:'Circulating',total:'Total supply',max:'Max supply',circRatio:'Circulating ratio',ath:'All-time high',
  geckoId:'CoinGecko ID: {id}',ambiguous:'Several coins share this ticker; matched the highest market cap rank.',noMatch:'CoinGecko has no coin with the ticker {symbol}.',noDesc:'No description',more:'Show all',
  loading:'Loading…',source:'Source: {source} · as of {time}',failed:'Could not load: {error}',price:'Price'}
};
const T=(key,values={})=>{const lang=uiLocale().startsWith('en')?'en':'ko';return (TEXT[lang][key]??TEXT.ko[key]).replace(/\{(\w+)\}/g,(m,k)=>Object.hasOwn(values,k)?String(values[k]):m);};
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const has=v=>v!==null&&v!==undefined&&v!==''&&!(typeof v==='number'&&!Number.isFinite(v));
const num=(v,d=2)=>Number.isFinite(v)?v.toLocaleString(uiLocale(),{maximumFractionDigits:d}):null;
const compact=v=>Number.isFinite(v)?new Intl.NumberFormat(uiLocale(),{notation:'compact',maximumFractionDigits:2}).format(v):null;
const pct=(v,d=2)=>Number.isFinite(v)?num(v*100,d)+'%':null;
const money=(v,cur)=>Number.isFinite(v)?(cur==='KRW'?'₩':'$')+compact(v):null;

const COIN_RE=/^KRW-([A-Z0-9]+)$|^([A-Z0-9]+?)USDT$/;
const KR_FUND=/^(KODEX|TIGER|ACE|RISE|SOL|KBSTAR|HANARO|ARIRANG|PLUS|KOSEF|TIMEFOLIO|KIWOOM|WON|1Q|BNK|TRUSTON|ITF|KoAct|UNICORN|파워|마이티|히어로즈|에셋플러스|VITA|FOCUS|DAISHIN343)\b|ETF|ETN/i;
const US_FUND=/\b(ETF|ETN|ETP|Fund|Trust|Shares|Portfolio)\b/i;
export function coinBase(symbol){const m=COIN_RE.exec(String(symbol||'').toUpperCase());return m?(m[1]||m[2]):null;}
export function catalogFund(symbol){return CATALOG.get(String(symbol||'').toUpperCase().split(':').at(-1))||null;}
// {type:'coin'|'fund'|'company', candidate}: a fund from the catalog is certain; one found only by its name is confirmed by Yahoo's quoteType first
export function assetKind(symbol,exchange,name){
 const s=String(symbol||'').toUpperCase().split(':').at(-1);
 if(/^(UPBIT|BINANCE|CRYPTO)$/i.test(exchange||'')||coinBase(s))return coinBase(s)?{type:'coin',base:coinBase(s)}:{type:'company'};
 if(exchange==='MACRO')return {type:'company'};
 if(catalogFund(s))return {type:'fund',catalog:catalogFund(s)};
 const label=name||lookupSymbol(s)?.name||'';
 if(/^\d{6}$|^\d{4}[A-Z]\d$/.test(s))return KR_FUND.test(label)?{type:'fund',candidate:true}:{type:'company'};
 return US_FUND.test(label)?{type:'fund',candidate:true}:{type:'company'};
}
export const isFundQuote=info=>/^(ETF|MUTUALFUND)$/.test(info?.quoteType||'');
export async function loadAssetProfile(kind,symbol,{force=false,name}={}){
 const r=await window.tossDesk.assetProfile(kind.type==='coin'?{kind:'coin',symbol:kind.base,name:name||lookupSymbol(symbol)?.name,force}:{kind:'fund',symbol:String(symbol).toUpperCase().split(':').at(-1),force});
 if(!r?.ok)throw Error(r?.error?.message||'asset profile');return r.data;
}

function card(parent,title){const s=node('section','company-card');s.append(node('h3','',title));parent.append(s);return s;}
function pair(parent,label,value){const row=node('div','company-data-row');row.append(node('span','',label),node('strong','',has(value)?String(value):T('none')));parent.append(row);return row;}
function text(parent,body,cls='company-asset-text'){if(!body){parent.append(node('p','research-footnote',T('noDesc')));return;}const parts=String(body).split(/\n{2,}/).map(s=>s.trim()).filter(Boolean),first=node('p',cls,parts[0]);parent.append(first);if(parts.length>1){const d=node('details','company-extra');d.append(node('summary','',T('more')));for(const p of parts.slice(1))d.append(node('p',cls,p));parent.append(d);}}
function priceCard(parent,live,rs={}){
 // the price and its change are at the top of the tab (company-hero.mjs); same label as the company view, so livePrice() keeps the volume current
 const c=card(parent,T('price'));pair(c,l10n('ui.bb90bb9c9ccd'),compact(live.volume));
 const rsRows=[['menus.3306d66f0a6f','rsVsBenchmark21'],['menus.adde31b01b0e','rsVsBenchmark63'],['menus.65c90daf1450','rsVsBenchmark252']].filter(([,k])=>Number.isFinite(rs[k]));
 for(const [label,k]of rsRows)pair(c,l10n(label),(rs[k]>0?'+':'')+num(rs[k])+'%');
 if(rsRows.length)c.append(node('p','research-footnote',l10n('menus.373504feea57')+(rs.rsBenchmark||l10n('ui.68d80029f0af'))+l10n('menus.df4cabd7ef75')));
 return c;
}
function footer(parent,info,error,pending){
 const note=node('p','research-footnote');note.setAttribute('role','status');note.textContent=pending?T('loading'):info?T('source',{source:info.source,time:new Date(info.fetchedAt||Date.now()).toLocaleString(uiLocale())}):'';parent.append(note);
 if(error)parent.append(node('p','research-error',T('failed',{error})));
}

// The ETF card alone; research-panels also puts it above a single-stock leveraged fund's underlying company view.
export function fundCard(info,catalog){
 const c=node('section','company-card company-fund');c.append(node('h3','',T('fund')));
 const type=catalog?T(catalog.direction==='inverse'?'inverse':'leveraged',{n:catalog.leverage}):(/leverag|inverse|trading--/i.test(info?.category||'')?info.category:T('plain'));
 pair(c,T('type'),catalog?type:info?type:null);if(!catalog&&info)c.lastElementChild.title=T('notInCatalog');
 pair(c,T('issuer'),info?.family||catalog?.issuer);
 if(catalog)pair(c,T('underlying'),catalog.underlying);
 if(catalog?.benchmark||!catalog)pair(c,T('benchmark'),catalog?.benchmark);
 pair(c,T('category'),info?.category);pair(c,T('expense'),pct(info?.expenseRatio));pair(c,T('assets'),compact(info?.totalAssets));pair(c,T('inception'),info?.inceptionDate);pair(c,T('yield'),pct(info?.yield));
 if(catalog)c.append(node('p','research-footnote',T('catalogNote',{date:catalog.checkedAt||CATALOG_CHECKED,url:catalog.source})));
 return c;
}
export function drawFund(container,{info,catalog,error,pending,live,rs}){
 container.append(fundCard(info,catalog));
 const h=card(container,T('holdings'));
 if(info?.holdings?.length){const table=node('table','earnings-table company-holdings'),body=node('tbody');for(const x of info.holdings){const tr=node('tr');tr.append(node('th','',x.symbol||''),node('td','',x.name||''),node('td','',pct(x.weight)??T('none')));body.append(tr);}table.append(body);h.append(table);}
 else h.append(node('p','research-footnote',pending?T('loading'):T('noHoldings')));
 if(info?.sectors?.length){const d=node('details','company-extra');d.append(node('summary','',T('sectors')));for(const s of info.sectors)pair(d,s.sector.replace(/_/g,' '),pct(s.weight,1));if(Number.isFinite(info.stockPosition))pair(d,T('stocks'),pct(info.stockPosition,1));if(Number.isFinite(info.bondPosition))pair(d,T('bonds'),pct(info.bondPosition,1));h.append(d);}
 priceCard(container,live,rs);
 const a=card(container,T('about'));if(info?.summary)a.append(node('p','research-footnote',T('aboutEn')));text(a,info?.summary);
 footer(container,info,error,pending);
}
export function drawCoin(container,{symbol,kind,info,error,pending,live}){
 const krw=/^KRW-/.test(symbol),c=card(container,T('coin'));
 if(info&&!info.matched)c.append(node('p','research-footnote',T('noMatch',{symbol:kind.base})));
 pair(c,T('name'),info?.name?(info.nameKo?info.nameKo+' · ':'')+info.name:lookupSymbol(symbol)?.name);pair(c,T('symbol'),info?.symbol||kind.base);pair(c,T('rank'),Number.isFinite(info?.rank)?'#'+info.rank:null);
 pair(c,T('categories'),info?.categories?.join(', '));pair(c,T('genesis'),info?.genesisDate);pair(c,T('hashing'),info?.hashing);pair(c,T('homepage'),info?.homepage);
 if(info?.matched){c.append(node('p','research-footnote',T('geckoId',{id:info.id})));if(info.ambiguous)c.append(node('p','research-footnote',T('ambiguous')));}
 const m=card(container,T('market'));
 pair(m,T('cap'),krw&&Number.isFinite(info?.marketCapKrw)?money(info.marketCapKrw,'KRW'):money(info?.marketCapUsd));pair(m,T('fdv'),money(info?.fdvUsd));pair(m,T('vol24'),money(info?.volumeUsd));
 pair(m,T('circ'),compact(info?.circulating));pair(m,T('total'),compact(info?.total));pair(m,T('max'),compact(info?.max));pair(m,T('circRatio'),Number.isFinite(info?.circulating)&&info?.max>0?pct(info.circulating/info.max,1):null);
 pair(m,T('ath'),Number.isFinite(info?.athUsd)?'$'+num(info.athUsd,info.athUsd<1?6:2)+(info.athDate?' ('+info.athDate+')':''):null);
 priceCard(container,live);
 const a=card(container,T('about')),en=uiLocale().startsWith('en');text(a,en?info?.descriptionEn||info?.descriptionKo:info?.descriptionKo||info?.descriptionEn);
 footer(container,info,error,pending);
}
