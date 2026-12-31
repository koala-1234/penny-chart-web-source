import {norm,variants,choseong,jamo,soundKey} from './ko-spelling.mjs';
import {US_KOREAN_NAMES} from './us-korean-names.mjs';
import {KR_NAMES} from './kr-names.mjs';
import {LEVERAGED_UNDERLYINGS} from './company-basis.mjs';
import {THEME_PRESETS} from './theme-presets.mjs';
// Offline discovery vocabulary, not a live constituents list or investment ranking.
// Only securities already in the installed symbol directory can be returned.
const ALIASES={
 NVDA:'엔비디아 엔비디어 엔비디야 nvidia',AAPL:'애플 apple',MSFT:'마이크로소프트 마소 microsoft',
 TSLA:'테슬라 tesla',AMZN:'아마존 amazon',META:'메타 페이스북 facebook',GOOGL:'구글 알파벳 google alphabet',GOOG:'구글 알파벳 google alphabet',
 AMD:'에이엠디 암드 amd',AVGO:'브로드컴 broadcom',TSM:'티에스엠씨 tsmc',ASML:'에이에스엠엘',MU:'마이크론 micron',INTC:'인텔 intel',
 PLTR:'팔란티어 팔런티어 palantir',IONQ:'아이온큐 ionq',RKLB:'로켓랩 rocketlab',MSTR:'마이크로스트래티지 스트래티지 strategy',
 COIN:'코인베이스 coinbase',NFLX:'넷플릭스 netflix',HOOD:'로빈후드 robinhood',ORCL:'오라클 oracle',
 XOM:'엑슨모빌 엑손모빌 exxon',CVX:'셰브론 쉐브론 chevron',VLO:'발레로 valero',MPC:'마라톤페트롤리엄',PSX:'필립스66',
 DINO:'에이치에프싱클레어',PBF:'피비에프에너지',COP:'코노코필립스',OXY:'옥시덴탈',SLB:'슐럼버거',LNG:'셰니어에너지',
 JPM:'제이피모건 jp모건',BAC:'뱅크오브아메리카',GS:'골드만삭스',MS:'모건스탠리',BRK_B:'버크셔해서웨이',
 LMT:'록히드마틴',RTX:'레이시온 알티엑스',NOC:'노스럽그루먼',GD:'제너럴다이내믹스',
 CCJ:'카메코',CEG:'컨스텔레이션에너지',VST:'비스트라',SMR:'뉴스케일',OKLO:'오클로',
 NEM:'뉴몬트',GOLD:'금 gold',SLV:'은 silver',GLD:'금 골드 gold',
 SPY:'에스앤피 에센피 s&p500 sp500',QQQ:'나스닥 나스닥100 nasdaq',IWM:'러셀2000 russell',
 TLT:'미국장기국채 미국채20년',SCHD:'슈드 배당성장',JEPI:'제피 월배당',JEPQ:'제피큐 월배당',
 '005930':'삼성전자 삼전','000660':'sk하이닉스 하이닉스','010950':'에스오일 s오일 s-oil',
 '096770':'sk이노베이션 sk이노','078930':'gs 지에스','267250':'hd현대',
 CRWV:'코어위브 coreweave',CRWD:'크라우드스트라이크',PANW:'팔로알토',SNOW:'스노우플레이크',RBLX:'로블록스'
};
// Theme vocabulary lives in theme-presets.mjs (sources + update procedure: tools/THEME-PRESETS.md).
const THEMES=THEME_PRESETS.map(({ko,words,symbols,nameMatch})=>{const list=symbols.split(/\s+/).filter(Boolean),rank=new Map(),n={kr:0,us:0};
 for(const s of list)rank.set(s,n[/^\d/.test(s)?'kr':'us']++);   // place in the list, counted per market: the main US and Korean names come up side by side
 return {label:ko,words:[...new Set(words.map(norm).filter(Boolean))],symbols:new Set(list),rank,etfNames:nameMatch==='etf'};});
// ---- names ----
// How well a query names a security itself (not a theme): 95 the whole name, 75 its beginning, 55 a part of it. Korean names of US
// companies (us-korean-names.mjs) are listed most looked-for first; that order separates equal matches (코카 -> KO before KOF).
const NAME_ORDER=new Map([US_KOREAN_NAMES,KR_NAMES].flatMap(m=>[...m.keys()].map((t,i)=>[t,1-i/m.size])));
// Brands, products and unlisted subsidiaries of Korean companies (신라면 -> 농심), shown as related with the word that matched.
const BRANDS=new Map([...KR_NAMES].filter(([,v])=>v.brands.length).map(([t,v])=>[t,v.brands.map(b=>[norm(b),b])]));
function brandHit(ticker,forms){let hit=null;for(const [n,b] of BRANDS.get(ticker)||[])for(const v of forms){const s=n===v?90:v.length>=2&&n.startsWith(v)?58:0;if(s>(hit?.score||0))hit={score:s,brand:b};}return hit;}
const KR_ADR=new Set('KT LPL KEP SKM PKX SHG WF KB SKHY'.split(' '));   // the Korean listing of the same company goes first
export const koreanName=ticker=>US_KOREAN_NAMES.get(ticker)?.[0]||'';
const HANGUL=/[가-힣]/;
function nameScore(names,forms){let best=0;for(const n of names)for(const v of forms){if(n===v)return 95;if(n.startsWith(v))best=Math.max(best,75);else if(v.length>=2&&n.includes(v))best=Math.max(best,55);}return best;}
const inverse=new Set('NVDS TSLQ MSFD GGLS METD NVDQ NVDD AAPD AMDD AMZD AVS MUD NFXS PALD PLTD QCMD MSTZ CONI CORD CRCD TSLS TSLZ SOXS SSG SQQQ QID SPXU SDS SCO ERY KOLD DUST GLL ZSL LABD FAZ TMV TBT TZA SRTY YANG FNGD BITI'.split(' '));
const leveraged=new Set([...Object.keys(LEVERAGED_UNDERLYINGS),...'SOXL SOXS USD SSG TQQQ SQQQ QLD QID UPRO SPXU SSO SDS UCO SCO ERX ERY BOIL KOLD NUGT DUST UGL GLL AGQ ZSL LABU LABD FAS FAZ TMF TMV TBT UBT TNA TZA URTY SRTY YINN YANG CWEB BITX MAGX FNGU FNGD'.split(' ')]);
const ETFs=new Set('SPY QQQ QQQM IWM DIA VOO VTI IVV SPLG GLD IAU GLDM SLV SIVR UNG USO BNO SMH SOXX XLE XOP VDE FCG SCHD JEPI JEPQ VYM HDV DVY DGRO VIG SPYD DIVO QYLD XYLD RYLD TLT IEF SHY SGOV BIL EDV ZROZ BND AGG LQD HYG IBIT FBTC BITO XBI IBB XLV MAGS'.split(' '));
const MODIFIERS=[['inverse',['인버스','숏','하락','inverse','short','bear']],['leverage',['레버리지','레버러지','레버','leveraged','leverage','2배','3배','2x','3x']],['etf',['etf','이티에프']],['us',['미국','미장','미주','미국주식']],['kr',['한국','국내','국장','한국주식']]];
const THEME_EN=Object.fromEntries(THEME_PRESETS.map(t=>[t.ko,t.en]));
// Theme matches of a record, from indexes built once (testing every theme and theme word on every row, with a new RegExp
// for each short word, took about 1 s on the 17k-row universe at app start). Same answer, per theme t, as
//   t.symbols.has(ticker)||base&&t.symbols.has(base)                                                         -> bit 1
//   t.words.some(w=>w.length>=2&&(/[^a-z0-9]/.test(w)?normalized.includes(w):w.length>=5?normalized.includes(w):
//     new RegExp('\\b'+w+'\\b','i').test(label)))                                                            -> bit 2
// - substring words: every occurrence of w in `normalized` starts with w's first two code units -> look those up per position.
// - short words ([a-z0-9]{2,4}): \bw\b (no u flag) matches exactly when w equals, ASCII case aside, a whole run of
//   [A-Za-z0-9_] in the label.
const REFINERY=/정유|oil.{0,12}refin|refin.{0,12}oil/i;
const SUB_WORDS=new Map(),SUB_BY2=new Map(),SHORT_WORDS=new Map(),SYMBOL_THEMES=new Map();
THEMES.forEach((t,i)=>{
 for(const s of t.symbols)(SYMBOL_THEMES.get(s)||SYMBOL_THEMES.set(s,[]).get(s)).push(i);
 for(const w of t.words){if(w.length<2)continue;const short=!/[^a-z0-9]/.test(w)&&w.length<5,m=short?SHORT_WORDS:SUB_WORDS;
  let list=m.get(w);if(!list){m.set(w,list=[]);if(!short){const k=w.charCodeAt(0)*65536+w.charCodeAt(1);(SUB_BY2.get(k)||SUB_BY2.set(k,[]).get(k)).push(w);}}if(!list.includes(i))list.push(i);}
});
function themeHits(ticker,base,normalized,label){
 const hit=new Uint8Array(THEMES.length);
 for(const x of SYMBOL_THEMES.get(ticker)||[])hit[x]|=1;
 if(base)for(const x of SYMBOL_THEMES.get(base)||[])hit[x]|=1;
 for(let i=0;i+1<normalized.length;i++){const ws=SUB_BY2.get(normalized.charCodeAt(i)*65536+normalized.charCodeAt(i+1));if(ws)for(const w of ws)if(normalized.startsWith(w,i))for(const x of SUB_WORDS.get(w))hit[x]|=2;}
 for(const run of label.split(/[^A-Za-z0-9_]+/))if(run.length>=2&&run.length<=4){const list=SHORT_WORDS.get(run.toLowerCase());if(list)for(const x of list)hit[x]|=2;}
 return hit;
}
export function createRelatedSearch(rows,{symbol=r=>r.symbol,name=r=>r.name,market=r=>r.market,aliases={},locale='ko'}={}){
 // norm() of the name words, once per distinct word ('' parts add only empty keys, which are dropped anyway)
 const normed=new Map(),normWord=w=>{let v=normed.get(w);if(v===undefined)normed.set(w,v=norm(w));return v;};
 const records=rows.map(row=>{
  const ticker=symbol(row),base=LEVERAGED_UNDERLYINGS[ticker],label=String(name(row)||''),normalized=norm(label),namesOf=t=>[...(ALIASES[t]||'').split(' '),...(aliases[t]||'').split(' '),...(US_KOREAN_NAMES.get(t)||[]),...(KR_NAMES.get(t)?.names||[])].filter(Boolean),own=namesOf(ticker),names=[...new Set(own.map(norm))],baseNames=base?[...new Set(namesOf(base).map(norm))]:[],baseWords=base?[base,...baseNames].join(' '):'',
   keys=[ticker,label,...own,baseWords].flatMap(s=>s===''?[]:[s===label?normalized:norm(s),...String(s).split(/\s+/).map(normWord)]).filter(Boolean),hits=themeHits(ticker,base,normalized,label),
   inv=inverse.has(ticker)||/\binverse\b|\bbear\b|\bshort\b|인버스/i.test(label),lev=leveraged.has(ticker)||/\bleveraged?\b|[23][xX]\b|레버리지|레버러지/i.test(label),etf=ETFs.has(ticker)||!!base||lev||inv||/\betf\b|\btrust\b|proshares|direxion/i.test(label)||/^\d/.test(ticker)&&/^(KODEX|TIGER|ACE|RISE|SOL|HANARO|PLUS|KOSEF|ARIRANG)/i.test(label),
   themes=THEMES.filter((t,i)=>hits[i]&1||hits[i]&2&&(t.label!=='정유'||REFINERY.test(label))&&(etf||!t.etfNames));
  return {row,ticker,base,keys,normalized,names,baseNames,order:NAME_ORDER.get(ticker)||0,themes,inv,lev,etf,market:market(row)};
 });
 // Initials, half-typed syllables and alike-sounding spellings, over the Hangul names only; built at the first query that needs it.
 let sounds=null;
 const soundIndex=()=>sounds||(sounds=records.filter(r=>['US','KR'].includes(r.market)&&!r.base&&!(r.market==='US'&&r.etf)).flatMap(r=>{const names=[...new Set([...r.names,r.market==='KR'?r.normalized:''])].filter(n=>HANGUL.test(n));
  return names.length?[{r,cho:names.map(choseong),jamo:names.map(jamo),key:names.map(soundKey)}]:[];}));
 const bySound=(field,q,[whole,start,part],minPart)=>soundIndex().flatMap(x=>{let score=0;for(const n of x[field])score=Math.max(score,n===q?whole:n.startsWith(q)?start:part&&q.length>=minPart&&n.includes(q)?part:0);return score?[{row:x.r.row,score:score+x.r.order*.9-(KR_ADR.has(x.r.ticker)?1:0),reason:'',related:false}]:[];});
 const sorted=list=>list.sort((a,b)=>b.score-a.score||symbol(a.row).localeCompare(symbol(b.row)));
 function search(query){
  const raw=String(query||'').trim(),q=norm(raw);if(!q)return [];
  const filters=new Set();let clean=raw.replace(/\betfs\b/gi,'ETF').replace(/\b(?:stocks?|shares?|companies|related|find|search|show|me|the|and)\b/gi,' ');
  if(clean.trim().split(/\s+/).length>1){clean=clean.replace(/\b(?:us|usa|u\.s\.|united states|american)\b/gi,()=>{filters.add('us');return ' ';}).replace(/\b(?:korea|korean)\b/gi,()=>{filters.add('kr');return ' ';});}
  const forms=variants(clean);let remaining=forms[0]||'';const en=String(typeof locale==='function'?locale():locale).startsWith('en');
  for(const [id,words]of MODIFIERS)for(const word of words.map(norm).sort((a,b)=>b.length-a.length))if(remaining.includes(word)&&!(['us','kr'].includes(id)&&THEMES.some(t=>t.words.includes(remaining)))){filters.add(id);remaining=remaining.split(word).join('');}
  remaining=remaining.replace(/관련종목|관련주|관련|종목|주식|찾아줘|보여줘|검색|찾기/g,'');
  const hits=THEMES.map(t=>[t,t.words.filter(w=>remaining===w||(w.length>=2&&(/[^a-z0-9]/.test(w)?remaining.includes(w):clean.toLowerCase().split(/\s+/).includes(w)))).sort((a,b)=>b.length-a.length)[0]]).filter(([,w])=>w);
  // Longest theme word wins: "반도체장비" is the equipment theme, not 반도체 ∩ 반도체 장비.
  const nameForms=variants(raw),themes=hits.filter(([t,w])=>!hits.some(([u,v])=>u!==t&&v.length>w.length&&v.includes(w))).map(([t])=>t);
  for(const t of themes)for(const word of [...t.words].sort((a,b)=>b.length-a.length))remaining=remaining.split(word).join('');
  // Theme suffixes: "반도체주", "미국 정유주 ETF".
  if(themes.length)remaining=remaining.replace(/주$/,'');
  return sorted(records.flatMap(r=>{
   if(!['US','KR'].includes(r.market))return [];
   const product=()=>(r.inv?(en?'Inverse':'인버스'):(en?'Leveraged':'레버리지'))+(en?' · underlying ':' · 본주 ')+r.base;
   if(norm(r.ticker)===q)return [{row:r.row,score:110,reason:r.base?product():'',related:false}];
   // The security's own name always comes before anything found through a theme or a filter word (유니레버, 넷플릭스).
   const named=r.base?0:r.normalized===q?95:nameScore(r.names,nameForms),bonus=r.order*.9-(KR_ADR.has(r.ticker)?25:0);
   if(named===95)return [{row:r.row,score:95+bonus,reason:'',related:false}];
   if(r.base&&r.baseNames.includes(q))return [{row:r.row,score:70-(r.inv?2:0),reason:product(),related:true}];
   const brand=brandHit(r.ticker,nameForms);
   if(brand&&brand.score>named)return [{row:r.row,score:brand.score+bonus,reason:brand.brand,related:true}];
   const plain=named?[{row:r.row,score:named+bonus,reason:'',related:false}]:[];
   if(filters.has('us')&&r.market!=='US'||filters.has('kr')&&r.market!=='KR'||filters.has('inverse')&&!r.inv||filters.has('leverage')&&!r.lev||filters.has('etf')&&!r.etf)return plain;
   if(themes.length&&!themes.every(t=>r.themes.includes(t)))return plain;
   const wordExact=!themes.length&&r.keys.some(k=>k===q),match=!remaining||r.keys.some(k=>k.includes(remaining))||forms.some(f=>r.keys.some(k=>k===f));
   if(!match)return plain;
   if(!remaining&&!themes.length&&!filters.size)return plain;
   const listed=themes.find(t=>t.rank.has(r.ticker)),related=themes.length>0&&!r.base&&!named;
   const reason=r.base?product():r.inv?(en?'Inverse ETF':'인버스 ETF'):r.lev?(en?'Leveraged ETF':'레버리지 ETF'):named?'':themes.length?themes.map(t=>en?THEME_EN[t.label]||t.label:t.label).join(' · '):'';
   const score=wordExact&&!r.base?90:r.base?(themes.length?68:70)-(r.inv?2:0):themes.length?(listed?78-Math.min(listed.rank.get(r.ticker),99)*.01-(r.market==='KR'?.005:0):65):55;
   return [{row:r.row,score:Math.max(score,named&&named+bonus),reason,related}];
  }));
 }
 return query=>{
  const typed=String(query||'').toLowerCase().replace(/\s+/g,'');
  if(/^[ㄱ-ㅎ]+$/.test(typed))return sorted(bySound('cho',typed,[68,65,35],3));
  const found=search(query);if(found.length||!/[가-힣]/.test(typed)||typed.length<2)return found;
  const half=bySound('jamo',jamo(typed),[72,62,0],9);if(half.length)return sorted(half);
  return /[ㄱ-ㅎㅏ-ㅣ]/.test(typed)?[]:sorted(bySound('key',soundKey(norm(typed)),[72,62,50],3));
 };
}
