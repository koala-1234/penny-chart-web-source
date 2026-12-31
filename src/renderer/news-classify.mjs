// News panel views: pure tagging of a headline by country, sector and symbol (no DOM, no network).
// The feeds carry only title / link / time / source, so the tags come from the source and from words in the title.
// A headline may get several countries and several sectors; one that matches nothing is "other" (never forced into a group).
const W=s=>new RegExp('(?:^|[^A-Za-z])(?:'+s+')(?![A-Za-z])','i'); // English whole words
const U=s=>new RegExp('(?:^|[^A-Za-z])(?:'+s+')(?![A-Za-z])'); // abbreviations: case-sensitive, so "us" or "arm" inside a sentence do not count
const K=s=>new RegExp(s); // Korean / CJK fragments
// order = chip order. Each test looks at the title only.
export const COUNTRIES=[
 ['KR',[W('south korea|korea|korean|kospi|kosdaq|seoul'),K('한국|국내|코스피|코스닥|서울|원화|한은|한국은행|금융위|금감원|삼성|하이닉스|현대차|기아|네이버|카카오|셀트리온|포스코')]],
 ['US',[W('u\\.s\\.|america|american|powell|treasury|treasuries|trump|white house|wall street|s&p|nasdaq|dow jones|washington|nvidia|apple|microsoft|alphabet|google|amazon|meta|tesla|intel|micron|broadcom|qualcomm|jpmorgan|goldman sachs|morgan stanley|bank of america|citigroup|wells fargo|boeing|exxon|chevron|walmart|costco|pfizer|eli lilly|moderna|merck|netflix|openai|coinbase'),U('US|USA|Fed|FOMC|NYSE|Dow|AMD'),K('미국|美|연준|파월|트럼프|뉴욕증시|나스닥|다우|월가|백악관')]],
 ['CN',[W('china|chinese|beijing|shanghai|yuan|hang seng|hong kong'),U('PBOC|PBoC'),K('중국|中國|위안|홍콩|베이징|상하이|시진핑')]],
 ['JP',[W('japan|japanese|yen|nikkei|tokyo'),U('BOJ|BoJ'),K('일본|엔화|닛케이|도쿄|日銀|일본은행')]],
 ['EU',[W('europe|european|eurozone|euro area|lagarde|euro|stoxx'),U('ECB|EU'),K('유럽|유로')]],
 ['GB',[W('u\\.k\\.|britain|british|england|bank of england|sterling|ftse|london'),U('UK|BOE|BoE'),K('영국|파운드')]],
 ['DE',[W('germany|german|bundesbank|berlin'),U('DAX'),K('독일')]],
 ['FR',[W('france|french|paris'),U('CAC'),K('프랑스')]],
 ['IN',[W('india|indian|rupee|sensex|nifty|modi'),U('RBI'),K('인도')]],
 ['RU',[W('russia|russian|moscow|kremlin|putin|ruble'),K('러시아|푸틴')]],
 ['UA',[W('ukraine|ukrainian|kyiv|zelensky'),K('우크라이나')]],
 ['TW',[W('taiwan|taiwanese|taipei|tsmc'),K('대만')]],
 ['CA',[W('canada|canadian|ottawa|loonie|bank of canada'),U('BOC|BoC'),K('캐나다')]],
 ['AU',[W('australia|australian|aussie'),U('RBA'),K('호주')]],
 ['ME',[W('middle east|saudi|iran|israel|gaza|qatar|iraq'),U('OPEC|UAE'),K('중동|사우디|오펙|이란|이스라엘|가자')]],
 ['BR',[W('brazil|brazilian|latam|mexico|mexican|argentina'),K('브라질|멕시코|중남미')]],
];
export const SECTORS=[
 ['semi',[W('chip|chips|chipmaker|chipmakers|semiconductor|semiconductors|nvidia|intel|micron|broadcom|qualcomm|asml|foundry|gpus'),U('TSMC|AMD|ARM|HBM|GPU'),K('반도체|하이닉스|삼성전자|파운드리|메모리|D램|낸드')]],
 ['battery',[W('battery|batteries|lithium'),U('CATL'),K('2차전지|이차전지|배터리|리튬|양극재|음극재|에코프로|LG에너지솔루션|엘앤에프|포스코퓨처엠|삼성SDI')]],
 ['auto',[W('autos|automaker|automakers|carmaker|carmakers|tesla|general motors|toyota|stellantis|electric vehicles?'),U('GM|EV|EVs|Ford'),K('자동차|현대차|기아|완성차|전기차|테슬라')]],
 ['bio',[W('pharma|pharmaceutical|biotech|drug|drugs|drugmaker|vaccine|pfizer|moderna|eli lilly|novo nordisk|merck|healthcare|health care|obesity'),U('FDA'),K('바이오|제약|신약|헬스케어|의료|셀트리온|삼성바이오|임상|비만')]],
 ['tech',[W('artificial intelligence|software|cloud|apple|microsoft|google|alphabet|meta|amazon|openai|cyber|internet|data centers?|data centres?|smartphones?'),U('AI'),K('인공지능|소프트웨어|클라우드|플랫폼|네이버|카카오|애플|마이크로소프트|구글|메타|아마존|데이터센터|게임')]],
 ['finance',[W('bank|banks|banking|lender|jpmorgan|goldman|morgan stanley|citi|wells fargo|insurer|insurance|brokerage|bond|bonds|yield|yields|rate cut|rate hike|interest rate|rates'),K('은행|금융|증권사|보험|금리|채권|국채|대출|카드사|지주')]],
 ['energy',[W('oil|crude|brent|natural gas|gasoline|energy|exxon|chevron|refiner|refiners|solar|wind power|nuclear|uranium'),U('WTI|OPEC|LNG'),K('유가|원유|정유|에너지|가스|석유|태양광|원전|원자력|풍력')]],
 ['crypto',[W('bitcoin|ether|ethereum|crypto|cryptocurrency|stablecoins?|coinbase|binance|blockchain'),U('BTC'),K('비트코인|이더리움|가상자산|암호화폐|코인|스테이블코인|업비트')]],
 ['industry',[W('defense|defence|aerospace|boeing|lockheed|shipbuilding|shipbuilder|steel|construction|machinery|airline|airlines'),K('방산|조선|철강|건설|기계|항공|해운|한화에어로|HD현대|포스코')]],
 ['realty',[W('housing|home sales|homebuilders?|real estate|mortgages?|reits?|property'),U('REIT'),K('부동산|아파트|주택|분양|리츠|전세')]],
 ['consumer',[W('retail|retailer|walmart|costco|nike|consumer|restaurant|mcdonald|starbucks|luxury|e-commerce'),K('유통|소비|백화점|편의점|화장품|식품|면세|이커머스|쿠팡')]],
 ['metals',[W('gold|silver|copper|aluminium|aluminum|iron ore|metals|nickel'),K('금값|금 가격|은값|구리|원자재|니켈|알루미늄')]],
];
const COUNTRY_KEYS=new Set(COUNTRIES.map(c=>c[0])),SECTOR_KEYS=new Set(SECTORS.map(s=>s[0]));
export const isCountry=k=>COUNTRY_KEYS.has(k)||k==='other';
export const isSector=k=>SECTOR_KEYS.has(k)||k==='other';
const tagsOf=(table,title)=>table.filter(([,tests])=>tests.some(r=>r.test(title))).map(([k])=>k);
// home: the country a source writes about (한국경제 → KR, CNBC → US); world sources (FinancialJuice, Bloomberg …) give null, so only the title decides.
// item.home comes from the source list; older callers pass region instead.
export function classify(item){
 const title=String(item.title||''),home=item.home!==undefined?(item.home==='none'?null:item.home):item.region==='korea'?'KR':item.source==='FinancialJuice'?null:'US';
 const countries=[...new Set([...(home?[home]:[]),...tagsOf(COUNTRIES,title)])],sectors=tagsOf(SECTORS,title);
 return {...item,countries:countries.length?countries:['other'],sectors:sectors.length?sectors:['other']};
}
// countries / sectors: chosen keys; an empty list means "all". Both lists apply together (한국 + 반도체 = both).
export function filterTagged(items,{countries=[],sectors=[],urgent=false}={}){
 return items.filter(n=>(!urgent||n.urgent)&&(!countries.length||n.countries.some(c=>countries.includes(c)))&&(!sectors.length||n.sectors.some(s=>sectors.includes(s))));
}
// how many headlines carry each tag, so the chips show only what the news actually has
export function counts(items,field){const out=new Map();for(const n of items)for(const k of n[field])out.set(k,(out.get(k)||0)+1);return out;}
// ---- symbol matching -------------------------------------------------------
// tickers that are also ordinary words / abbreviations in headlines
const COMMON=new Set(['A','AI','ALL','AN','ARE','AS','AT','BE','BIG','CAN','CEO','CFO','CPI','DAY','EU','EV','FOR','FUN','GDP','GO','HAS','IT','KEY','NEW','NOW','ON','ONE','OR','OUT','PM','RE','SO','TV','UK','US','USA','WELL','YOU']);
const SUFFIX=/\s*[-,(].*$|\b(inc|incorporated|corp|corporation|co|company|ltd|limited|plc|holdings?|group|class [a-z]|common stock|ordinary shares?|american depositary shares?|ads|n\.?v\.?|s\.?a\.?|ag|se)\b\.?/gi;
// short company name used to search: "NVIDIA Corporation - Common Stock" → "NVIDIA", "삼성전자우" → "삼성전자"
export function shortName(symbol,name){
 const s=String(symbol||''),n=String(name||'').trim();
 if(/^\d{6}$/.test(s))return n.replace(/(\d?우[A-Z]?|우선주)$/,'').trim()||n;
 const cut=n.replace(SUFFIX,' ').replace(/\s+/g,' ').trim();
 return cut||s;
}
export function symbolTerms(symbol,name){
 const s=String(symbol||'').toUpperCase(),base=s.replace(/^KRW-|USDT$|-USD$/g,''),out=[];
 const short=shortName(symbol,name);if(short&&short.length>=2)out.push({text:short,word:/^[\x20-\x7e]+$/.test(short)});
 if(!/^\d{6}$/.test(s)&&base.length>=2&&!COMMON.has(base))out.push({text:base,word:true,exact:true});
 return out;
}
// one compiled test per symbol, for checking many headlines against many symbols (watchlist, holdings)
export function symbolMatcher(symbol,name){
 const tests=symbolTerms(symbol,name).map(({text,word,exact})=>word?new RegExp('(?:^|[^A-Za-z0-9$])\\$?'+text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![A-Za-z0-9])',exact?'':'i'):{test:t=>t.includes(text)});
 return title=>tests.some(r=>r.test(String(title||'')));
}
export function matchesSymbol(title,terms){
 const t=String(title||'');
 return terms.some(({text,word,exact})=>word?new RegExp('(?:^|[^A-Za-z0-9$])\\$?'+text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![A-Za-z0-9])',exact?'':'i').test(t):t.includes(text));
}
