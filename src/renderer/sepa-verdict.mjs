import {language} from './i18n.mjs';
import {SNAPSHOT_PREFIX} from './market-snapshot.mjs';
import {krPackId} from './kr-market.mjs';
import {KR_COMPASS} from './market-data.mjs';
// SEPA 판정: Minervini-style grade that joins the technical verdict with relative strength, company earnings and the market state.
// Gates, not an average: a stock that fails the trend template or sits in a falling market cannot score its way to a top grade.
const TEXT={
 ko:{
  pillars:{trend:'추세 조건',rs:'상대강도',earnings:'실적',market:'시장',setup:'기술 자리'},
  status:{pass:'충족',warn:'일부',fail:'미충족',unknown:'자료 없음'},
  head:{
   S:'추세·실적·시장이 모두 받쳐 주는 SEPA 핵심 후보입니다.',
   A:'대부분의 조건을 갖춘 후보입니다. 부족한 항목만 확인하면 됩니다.',
   B:'일부 조건만 갖췄습니다. 관심 목록에 두고 지켜볼 단계입니다.',
   C:'SEPA 기준으로는 아직 후보가 아닙니다.',
   D:'SEPA 기준과 거리가 멉니다.',
  },
  trend:(p,t)=>`미너비니 추세 조건 ${t}개 중 ${p}개를 충족합니다.`,
  trendNone:'일봉이 부족해 추세 조건을 계산하지 못했습니다.',
  rs:list=>`지수 대비 수익률: ${list}.`,rsSpan:['최근 3개월','1년'],
  rsWord:v=>v>=0?`${v.toFixed(1)}% 앞섬`:`${(-v).toFixed(1)}% 뒤처짐`,
  rsNone:'지수 대비 수익률을 계산하지 못했습니다.',
  eps:v=>`분기 EPS ${v>=0?'+':''}${v.toFixed(0)}% (1년 전 대비)`,
  sales:v=>`매출 ${v>=0?'+':''}${v.toFixed(0)}%`,
  accel:'이익 증가 속도 빨라짐',
  decel:'이익 증가 속도 둔화',
  roe:v=>`ROE ${v.toFixed(0)}%`,
  earnNone:'실적 자료가 없습니다. 미국 종목은 설정에서 SEC 또는 FMP를 연결하면 반영됩니다. 국내 종목 실적은 아직 지원하지 않습니다.',
  market:(state,name,asOf)=>`${name} 시장은 '${state}'입니다 (${asOf} 기준).`,
  marketNone:'저장된 시장 판정이 없습니다. 나침반에서 시장 판정을 한 번 갱신하면 반영됩니다.',
  marketKrBusy:'저장된 코스피·코스닥 일봉으로 시장 판정을 계산하는 중입니다…',
  marketKrNone:'저장된 국내 일봉이 부족해 시장 판정을 하지 못했습니다. 나침반에서 코스피·코스닥을 한 번 갱신하면 반영됩니다.',
  marketNames:{kospi:'코스피',kosdaq:'코스닥'},
  setup:(score,state)=>`기술 판정 ${score}점 · ${state}`,
  cap:{trend:'추세 조건을 다 갖추지 못해 C등급까지만 줍니다.',trendFar:'추세 조건 충족이 절반도 안 돼 D등급입니다.',bear:'시장이 하락장이라 C등급까지만 줍니다.',soft:'시장이 조정·약화 국면이라 B등급까지만 줍니다.',earnings:'실적 자료가 없어 A등급까지만 줍니다.'},
  scoreLine:(s,g,n)=>`SEPA ${s}점 · ${g}등급. 자료가 있는 ${n}개 항목을 비중대로 합쳤습니다.`,
  loading:'실적·상대강도 자료를 불러오는 중입니다…',
 },
 en:{
  pillars:{trend:'Trend template',rs:'Relative strength',earnings:'Earnings',market:'Market',setup:'Technical setup'},
  status:{pass:'met',warn:'partly',fail:'not met',unknown:'no data'},
  head:{S:'Trend, earnings and market all line up: a core SEPA candidate.',A:'Meets most conditions; check the weak part.',B:'Meets some conditions. Keep it on the watch list.',C:'Not a SEPA candidate yet.',D:'Far from the SEPA criteria.'},
  trend:(p,t)=>`Meets ${p} of ${t} Minervini trend conditions.`,
  trendNone:'Not enough daily bars for the trend template.',
  rs:list=>`Versus the index: ${list}.`,rsSpan:['3 months','1 year'],
  rsWord:v=>v>=0?`ahead by ${v.toFixed(1)}%`:`behind by ${(-v).toFixed(1)}%`,
  rsNone:'Relative return to the index is not available.',
  eps:v=>`Latest quarterly EPS ${v>=0?'up':'down'} ${Math.abs(v).toFixed(0)}% year on year`,
  sales:v=>`sales ${v>=0?'up':'down'} ${Math.abs(v).toFixed(0)}%`,
  accel:'earnings growth is accelerating',decel:'earnings growth slowed',
  roe:v=>`ROE ${v.toFixed(0)}%`,
  earnNone:'No earnings data. For US stocks connect SEC or FMP in settings; Korean earnings are not supported yet.',
  market:(state,name,asOf)=>`${name} market: '${state}' (as of ${asOf}).`,
  marketNone:'No saved market state. Refresh the market state once in Market Compass.',
  marketKrBusy:'Judging the market from the saved KOSPI and KOSDAQ daily bars…',
  marketKrNone:'Not enough saved Korean daily bars to judge the market. Refresh KOSPI or KOSDAQ once in Market Compass.',
  marketNames:{kospi:'KOSPI',kosdaq:'KOSDAQ'},
  setup:(score,state)=>`Technical verdict ${score} · ${state}`,
  cap:{trend:'Trend template not complete: grade capped at C.',trendFar:'Less than half of the trend template: grade D.',bear:'Falling market: grade capped at C.',soft:'Market in correction: grade capped at B.',earnings:'No earnings data: grade capped at A.'},
  scoreLine:(s,g,n)=>`SEPA ${s} · grade ${g}. Weighted over the ${n} parts with data.`,
  loading:'Loading earnings and relative strength…',
 },
};
export const sepaText=()=>TEXT[language==='en'?'en':'ko'];
const WEIGHTS={trend:30,rs:20,earnings:25,market:15,setup:10};
const GRADES=[['S',85],['A',70],['B',55],['C',40]];
const ORDER='SABCD';
const fin=v=>typeof v==='number'&&Number.isFinite(v);
const clamp=v=>Math.max(0,Math.min(100,Math.round(v)));
// the saved market state for this stock's market: a Korean stock uses its own pack (코스닥 종목 → kosdaq, otherwise kospi);
// a US stock uses the newest of the S&P / Nasdaq / Dow packs
export function marketStateFor(symbol,storage=localStorage){
 const kr=/^\d/.test(symbol),own=kr&&KR_COMPASS?krPackId(symbol):null,ids=kr?(own?[own]:[]):['sp500','nasdaq100','dow30','sp400','sp600','market-etf'];let best=null;
 for(const id of ids){try{const c=JSON.parse(storage.getItem(SNAPSHOT_PREFIX+id)||'null'),r=c?.result;if(c?.version===1&&r?.ready&&r.state&&(!best||c.savedAt>best.savedAt))best={savedAt:c.savedAt,state:r.state,asOf:r.asOf,name:sepaText().marketNames[id]||r.universe?.name||id};}catch{}}
 return best;
}
const MARKET_SCORE={'강세장':100,'강세 약화':55,'조정·중립':50,'하락장':0};
// 3.2.103: the saved market state may be in English (snapshots follow the UI language); read either.
const marketScore=state=>{const v=String(state||'');if(v in MARKET_SCORE)return MARKET_SCORE[v];if(/Bull market/i.test(v))return 100;if(/weakening/i.test(v))return 55;if(/Bear market/i.test(v))return 0;if(/neutral|correction/i.test(v))return 50;return undefined;};
// tech = setup-engine evaluate() result; company = {values} from the company data (SEC/FMP); rs = relative strength fields; market = marketStateFor()
// marketNote: 'busy' (a Korean reading is running) or 'kr' (Korean stock, nothing saved) picks the empty-market text
export function sepaVerdict({tech,company,rs,market,marketNote}){
 const T=sepaText(),v={...(company||{}),...(rs||{})},pillars={},caps=[];
 // 1. trend template (the technical engine already checks Minervini's seven price conditions)
 const tt=tech?.trendTemplate;
 if(tt?.available){const s=clamp(tt.passed/tt.total*100);pillars.trend={score:s,status:tt.passed===tt.total?'pass':tt.passed>=tt.total-2?'warn':'fail',text:T.trend(tt.passed,tt.total)};if(tt.passed<tt.total)caps.push(tt.passed<tt.total/2?['D','trendFar']:['C','trend']);}
 else pillars.trend={score:null,status:'unknown',text:T.trendNone};
 // 2. relative strength vs the index (KODEX 200 / SPY)
 const r63=v.rsVsBenchmark63,r252=v.rsVsBenchmark252;
 if(fin(r63)||fin(r252)){const have=[[r63,T.rsSpan[0]],[r252,T.rsSpan[1]]].filter(([x])=>fin(x)),avg=have.reduce((a,[x])=>a+x,0)/have.length,up=have.filter(([x])=>x>0).length;
  pillars.rs={score:clamp(50+avg*2),status:up===have.length?'pass':up?'warn':'fail',text:T.rs(have.map(([x,span])=>span+' '+T.rsWord(x)).join(', '))};}
 else pillars.rs={score:null,status:'unknown',text:T.rsNone};
 // 3. earnings: quarterly EPS +25% and sales +20% year on year, accelerating growth, annual EPS growth
 const eps=v.epsQGrowth1,eps2=v.epsQGrowth2,sales=v.salesQGrowth1,epsY=v.epsYGrowth1,roe=v.returnOnEquity;
 if(fin(eps)||fin(sales)){let s=0;const bits=[];
  if(fin(eps)){s+=eps>=25?35:eps>=10?18:0;bits.push(T.eps(eps));}
  if(fin(sales)){s+=sales>=20?25:sales>=10?12:0;bits.push(T.sales(sales));}
  if(fin(eps)&&fin(eps2)){if(eps>eps2){s+=20;bits.push(T.accel);}else bits.push(T.decel);}else s+=10;
  if(fin(epsY))s+=epsY>=25?15:epsY>=10?8:0;else s+=7;
  if(fin(roe)){s+=roe>=17?5:0;bits.push(T.roe(roe));}
  const ok=fin(eps)&&eps>=25&&(!fin(sales)||sales>=20);pillars.earnings={score:clamp(s),status:ok?'pass':(fin(eps)&&eps>=10)||(fin(sales)&&sales>=10)?'warn':'fail',text:bits.join(' · ')};}
 else{pillars.earnings={score:null,status:'unknown',text:T.earnNone};caps.push(['A','earnings']);}
 // 4. market state (saved by Market Compass)
 if(market&&marketScore(market.state)!==undefined){const s=marketScore(market.state);pillars.market={score:s,status:s>=100?'pass':s>0?'warn':'fail',text:T.market(market.state,market.name,market.asOf)};if(s===0)caps.push(['C','bear']);else if(s<100)caps.push(['B','soft']);}
 else pillars.market={score:null,status:'unknown',text:marketNote==='busy'?T.marketKrBusy:marketNote==='kr'?T.marketKrNone:T.marketNone};
 // 5. where the price sits right now (the technical verdict)
 if(tech?.ok)pillars.setup={score:tech.score,status:tech.score>=70?'pass':tech.score>=40?'warn':'fail',text:T.setup(tech.score,tech.state)};
 else pillars.setup={score:null,status:'unknown',text:''};
 // weighted over the parts that have data, then capped by the gates
 const have=Object.entries(pillars).filter(([,p])=>p.score!=null),total=have.reduce((a,[k])=>a+WEIGHTS[k],0);
 const score=total?clamp(have.reduce((a,[k,p])=>a+p.score*WEIGHTS[k],0)/total):0;
 let grade=(GRADES.find(([,min])=>score>=min)||['D'])[0];const applied=[];
 for(const [cap,why] of caps)if(ORDER.indexOf(grade)<ORDER.indexOf(cap)){grade=cap;applied.push(T.cap[why]);}else if(cap==='D'){applied.push(T.cap[why]);}
 return {grade,score,headline:T.head[grade],scoreLine:T.scoreLine(score,grade,have.length),caps:applied,
  pillars:Object.entries(pillars).filter(([,p])=>p.text).map(([key,p])=>({key,name:T.pillars[key],status:p.status,statusText:T.status[p.status],score:p.score,weight:WEIGHTS[key],text:p.text}))};
}
