import {createJudgmentHistory} from './judgment-history.mjs';
import {svgPath} from './shelf-model.mjs';
import {t as l10n,language} from './i18n.mjs';
import {evaluate} from './setup-engine.mjs';
import {load,engineOptions} from './setup-config.mjs';
import {lookupSymbol} from './universe.mjs';
import {TossDataFeed} from './toss-feed.mjs';
import {explainVerdict,verdictText,plainReason} from './verdict-explain.mjs';
import {sepaVerdict,sepaText,marketStateFor} from './sepa-verdict.mjs';
import {ensureKrMarket,krMarketBusy} from './kr-market.mjs';
import {createJudgeView,cryptoDaily} from './judge-panel.mjs';
import {isCrypto} from './judge-engine.mjs';
// 판정 sub tab: one page that answers two questions about the selected chart and joins them into one conclusion.
//  종목 (SEPA, Minervini): is this a leading stock? trend template 8 conditions + relative strength + earnings + market
//  자리 (기술 판정): is now a good spot to buy? the setup-engine score of the daily chart
// The one conclusion on top is judge-panel.mjs (stages from strong short to strong long, entry/stop/targets, the position box, the
// style choice and 'send to an AI'); SEPA and the technical verdict below are the evidence it is built from.
// The floating summary (penny-assistant.mjs) is the optional short version of the same thing.
// Before the first 판정 the tab shows what a result looks like: a dimmed example with a numbered note on each part (not real numbers)
const ASK_TEXT={
 ko:{run:'판정',pick:'누구 방식으로 볼지 고른 뒤 판정을 누르세요',title:'예시 화면',sub:'판정을 누르면 이렇게 나옵니다 (숫자는 예시)',
  dec:'롱 대기',say:'방향은 롱 쪽이지만 아직 진입 자리가 아닙니다. 아래 가격을 기다리세요.',
  stageLab:'SEPA 단계',stage:'2단계 · 상승기',steps:['바닥','상승','천장','하락'],dir:'방향 점수',
  scale:['강한 숏','숏','약한 숏','관망','약한 롱','롱','강한 롱'],todoB:'지금 할 일',todo:'52,400 돌파 때 진입 · 손절 48,900 · 목표 58,000',ai:'앱 AI로 보완 받기',
  n:['결론: 지금 들어갈지, 기다릴지','미너비니: 지금 SEPA 몇 단계인지 (2단계만 삼)','항목 점수: 조각 폭은 비중, 길이는 점수','강한 숏부터 강한 롱까지 7단계 중 어디인지','기다릴 가격과 손절·목표','AI에게 같은 자료로 한 번 더 검토']},
 en:{run:'Judge',pick:'Pick whose method to follow, then press Judge',title:'Example',sub:'This is what a result looks like (example numbers)',
  dec:'Long · wait',say:'The direction leans long, but this is not the entry spot yet. Wait for the price below.',
  stageLab:'SEPA stage',stage:'Stage 2 · advancing',steps:['Base','Advance','Top','Decline'],dir:'Direction',
  scale:['Strong short','Short','Weak short','Aside','Weak long','Long','Strong long'],todoB:'What to do',todo:'Enter above 52,400 · stop 48,900 · target 58,000',ai:'Review with the app AI',
  n:['The call: enter now or wait','Minervini: which SEPA stage (buys only stage 2)','Item scores: slice width = weight, length = score','Where it sits from strong short to strong long','The price to wait for, stop and target','A second look by an AI on the same data']}};
const mk=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
function exampleMock(M){
 const box=mk('div','vd-mock'),cap=mk('div','vd-mock-cap');cap.append(mk('b',null,M.title),mk('small',null,M.sub));box.append(cap);
 const part=(k,...nodes)=>{const d=mk('div','vd-mock-part');const tag=mk('span','vd-mock-tag');tag.append(mk('i',null,String(k)),mk('span',null,M.n[k-1]));d.append(tag,...nodes);box.append(d);return d;};
 part(1,mk('b','vd-mock-dec',M.dec),mk('p',null,M.say));
 const track=mk('div','vd-mock-track');M.steps.forEach((t,i)=>track.append(mk('span',i===1?'on':'',(i+1)+' '+t)));
 part(2,mk('small',null,M.stageLab),mk('b','vd-mock-stage',M.stage),track);
 // a small ring: five items, width = weight, length = score
 const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 120 120');svg.setAttribute('class','vd-mock-ring');svg.setAttribute('aria-hidden','true');
 const items=[[25,72,'#2f6fb5'],[35,58,'#8a5a1e'],[15,80,'#1e7a5e'],[15,45,'#7a2f3a'],[10,66,'#4f7a1e']];let a=0;
 const pt=(r,t)=>[60+r*Math.sin(t),60-r*Math.cos(t)];
 for(const [w,sc,c] of items){const a0=a,a1=a+w/100*Math.PI*2;a=a1;const r=16+38*sc/100,[x0,y0]=pt(r,a0),[x1,y1]=pt(r,a1),[x2,y2]=pt(16,a1),[x3,y3]=pt(16,a0),big=a1-a0>Math.PI?1:0;
  const path=document.createElementNS(NS,'path');path.setAttribute('d',`M${x0} ${y0}A${r} ${r} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A16 16 0 ${big} 0 ${x3} ${y3}Z`);path.setAttribute('fill',c);svg.append(path);}
 const ring=mk('div','vd-mock-ringrow'),num=mk('div');num.append(mk('small',null,M.dir),mk('b',null,'68'));ring.append(svg,num);part(3,ring);
 const scale=mk('div','vd-mock-scale');M.scale.forEach((t,i)=>scale.append(mk('span',i===5?'on':'',t)));part(4,scale);
 const todo=mk('div','vd-mock-todo');todo.append(mk('b',null,M.todoB),mk('span',null,M.todo));part(5,todo);
 part(6,mk('span','vd-mock-ai',M.ai));
 return box;
}
const ASK_CSS=`#verdictTab .vd-ask{gap:6px}#verdictTab .vd-ask .jd-lens-cards{width:100%;margin:2px 0 2px}
#verdictTab .vd-ask-hd{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;width:100%}#verdictTab .vd-ask-hd>div{display:flex;flex-direction:column;flex:1 1 150px;min-width:0}
#verdictTab .vd-ask-hd strong,#verdictTab .vd-ask-hd small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#verdictTab .vd-ask-hd .vd-act{margin-left:auto;flex-wrap:wrap;justify-content:flex-end;gap:8px;max-width:100%}#verdictTab .vd-ask-hd .vd-go{margin:0;padding:8px 20px;white-space:nowrap}
#verdictTab .vd-mock-cap b{white-space:nowrap}
#verdictTab .vd-ask-q{margin:8px 0 0;color:#d4d4d8;font-size:12.5px}
#verdictTab .vd-mock{position:relative;margin-top:12px;padding:12px;border:1px dashed rgba(237,237,237,.12);border-radius:12px;background:repeating-linear-gradient(135deg,#151515 0 10px,#171717 10px 20px)}
#verdictTab .vd-mock-cap{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}#verdictTab .vd-mock-cap b{padding:2px 8px;border-radius:999px;background:#2a2a2d;color:#f0d36b;font-size:11.5px}#verdictTab .vd-mock-cap small{color:#85858b}
#verdictTab .vd-mock-part{position:relative;margin:0 0 12px;padding:0 12px 8px;border:1px solid rgba(237,237,237,.08);border-radius:12px;background:#19191b}
#verdictTab .vd-mock-part>*:not(.vd-mock-tag){opacity:.55}
#verdictTab .vd-mock-tag{position:relative;top:-10px;display:flex;align-items:center;gap:6px;width:fit-content;max-width:100%;margin:0 -4px -4px auto;padding:4px 8px 4px 4px;border:1px solid #6b5f2a;border-radius:999px;background:#2a2615;color:#f3dc8a;font-size:11.5px;box-shadow:0 2px 8px rgba(0,0,0,.5)}
#verdictTab .vd-mock-tag i{flex:0 0 auto;display:grid;place-items:center;width:18px;height:18px;border-radius:50%;background:#f0d36b;color:#1b1b1b;font-style:normal;font-weight:600;font-size:11px}
#verdictTab .vd-mock-tag span{line-height:1.35;word-break:keep-all;overflow-wrap:anywhere}
#verdictTab .vd-mock-dec{display:inline-block;margin-top:4px;padding:4px 8px;border-radius:6px;background:#33301a;color:#f0d36b;font-size:15px}
#verdictTab .vd-mock-part p{margin:6px 0 0;color:#d4d4d8}
#verdictTab .vd-mock-part small{color:#85858b;margin-right:6px}#verdictTab .vd-mock-stage{color:#5be0c0;font-size:16px}
#verdictTab .vd-mock-track,#verdictTab .vd-mock-scale{display:grid;gap:4px;margin-top:8px}#verdictTab .vd-mock-track{grid-template-columns:repeat(4,1fr)}#verdictTab .vd-mock-scale{grid-template-columns:repeat(7,1fr);margin-top:6px}
#verdictTab .vd-mock-track span,#verdictTab .vd-mock-scale span{padding:4px 0;border-radius:6px;background:#242424;color:#8a8a8a;font-size:11px;line-height:1.25;text-align:center;word-break:keep-all;display:grid;place-items:center}
#verdictTab .vd-mock-track span.on{background:#16372f;color:#5be0c0}#verdictTab .vd-mock-scale span.on{background:#e6e6e6;color:#111;font-weight:600}
#verdictTab .vd-mock-ringrow{display:flex;align-items:center;gap:16px;margin-top:4px}#verdictTab .vd-mock-ring{width:96px;height:96px;flex:0 0 auto}
#verdictTab .vd-mock-ringrow div{display:flex;flex-direction:column}#verdictTab .vd-mock-ringrow b{font-size:28px;color:#ededed}
#verdictTab .vd-mock-todo{display:flex;flex-direction:column;gap:2px;margin-top:4px}#verdictTab .vd-mock-todo b{color:#ededed}#verdictTab .vd-mock-todo span{color:#d4d4d8}
#verdictTab .vd-mock-ai{display:inline-block;margin-top:4px;padding:6px 16px;border-radius:8px;background:#2a5591;color:#ededed;font-weight:600}
@media (max-width:420px){#verdictTab .vd-mock-scale span{font-size:10px}}`;
const isDaily=w=>/^(1d|1D|D)$/.test(w.interval());
// The chart only takes out as many bars as its view needs (about 200), while the 52-week and 200-day rules need more:
// the verdict reads its own year and a half of daily bars (saved history first, the server only for what is missing).
const HISTORY=400,feed=new TossDataFeed(0,()=>HISTORY),history=new Map();
function dailyHistory(symbol,exchange){
 const key=symbol+'|'+exchange,h=history.get(key);if(h&&(h.loading||Date.now()-h.at<6*3600e3))return h;
 const next={loading:true,at:Date.now(),bars:h?.bars||null};history.set(key,next);
 (isCrypto(symbol)?cryptoDaily(symbol,HISTORY):feed.getBars({symbol,exchange,interval:'1d',countBack:HISTORY})).then(b=>{if(Array.isArray(b)&&b.length)next.bars=b;}).catch(()=>{}).finally(()=>{next.loading=false;next.at=Date.now();});
 return next;
}
// saved history + the open daily chart (its last bar is the live one)
function joinBars(saved,chart){if(!saved?.length)return chart||[];if(!chart?.length)return saved;const byTime=new Map();for(const b of saved)byTime.set(b.time,b);for(const b of chart)byTime.set(b.time,b);return [...byTime.values()].sort((a,b)=>a.time-b.time);}
const loadingText=()=>language==='en'?'Loading daily bars…':'일봉을 불러오는 중입니다…';
// the verdict of a chart: computed on daily bars of the same symbol (the engine is built on daily bars)
export function verdictOfCell(cell){
 const w=cell?.widget;if(!w||w.isDestroyed)return {error:l10n('verdict.noChart')};
 const symbol=w.symbol(),exchange=w.exchange(),name=lookupSymbol(symbol)?.name||symbol;
 // macro series and indexes are not judged; coins are (without the SEPA part, a stock method)
 if(exchange==='MACRO'||/^(KOSPI|KOSDAQ|SPX|NDX|DJI|VIX)$/.test(symbol))return {symbol,exchange,name,error:l10n('verdict.excludedMacro')};
 const daily=isDaily(w)?cell:window.grid.cells().find(c=>c.widget.symbol()===symbol&&c.widget.exchange()===exchange&&isDaily(c.widget));
 const h=dailyHistory(symbol,exchange);
 if(!daily&&!h.bars?.length)return {symbol,exchange,name,error:h.loading?loadingText():l10n('verdict.needDaily')};
 const bars=joinBars(h.bars,daily?.widget.series.getData());let result=null;try{result=evaluate(bars,engineOptions(load()));}catch{}
 return {symbol,exchange,name,result,sig:[symbol,exchange,bars.length,bars.at(-1)?.time,bars.at(-1)?.close].join('|')};
}
const TEXT={
 ko:{
  evidence:'근거: 종목(SEPA)과 자리(기술 판정)',evidenceCoin:'근거: 자리(기술 판정) — 코인은 SEPA(주식 방식)를 보지 않습니다',earnKr:'국내 종목 실적 자료가 아직 없습니다. 옵션 › 연결에서 OpenDART 인증키를 넣으면 분기·연간 매출, 영업이익, 순이익, EPS가 반영됩니다.',stock:'종목',spot:'자리',stockHint:'SEPA: 미너비니 기준으로 주도주 자격이 있는지 (추세 템플릿 · 상대강도 · 실적 · 시장)',spotHint:'기술 판정: 지금 차트가 매수하기 좋은 자리인지 (추세 · 힘 · 거래량 · 고점저점 · 변동성)',
  verdict:{go:'매수 검토',wait:'자리 대기',partial:'조건부',watch:'관찰',short:'단기 자리만',skip:'제외'},
  say:{
   go:'주도주 조건과 매수 자리가 함께 맞습니다. 손절 기준을 먼저 정하고 매수를 검토할 자리입니다.',
   wait:'종목 조건은 좋지만 지금 차트 자리는 아직입니다. 관심 종목으로 두고 박스 돌파나 눌림을 기다리세요.',
   partial:'차트 자리는 좋지만 종목 조건이 일부 부족합니다. 부족한 항목을 확인하고 비중을 줄여서 보세요.',
   watch:'종목 조건과 자리 모두 보통입니다. 관심 목록에 두고 지켜볼 단계입니다.',
   short:'차트 자리는 좋지만 주도주 조건과는 거리가 멉니다. 짧게 보는 매매로만 다루세요.',
   skip:'주도주 조건도 매수 자리도 맞지 않습니다. 지금은 볼 이유가 적습니다.',
  },
  tt:'추세 템플릿 (미너비니 8조건)',ttCount:(p,t)=>`${t}개 중 ${p}개 충족`,
  ttNote:'상승 2단계 종목이 갖추는 조건입니다. 8번 상대강도는 원래 RS 순위 70 이상이지만, 전 종목 순위가 없어 지수 대비 수익률(3개월·1년)로 대신 봅니다.',
  shortBars:n=>`일봉이 ${n}개뿐이라 52주·200일선 조건이 정확하지 않을 수 있습니다. 차트를 왼쪽으로 끌어 과거 일봉을 더 불러오면 다시 계산합니다.`,rsCheck:'상대강도: 지수보다 강함 (3개월·1년)',rsLoading:'불러오는 중',rsNone:'자료 없음',
  ma200:(m1,m5)=>`1개월 ${m1}${m5?' · 5개월 '+m5:''}`,low52:v=>`저점 대비 ${v} (기준 +30%)`,high52:v=>`고점 대비 ${v} (기준 -25% 이내)`,
  sepa:'종목 점검 (SEPA)',spotTitle:'매수 자리 (기술 판정)',spotMore:'항목별 점수 · 가격대 · 매물대',
 },
 en:{
  evidence:'Evidence: the stock (SEPA) and the spot (technical verdict)',evidenceCoin:'Evidence: the spot (technical verdict); SEPA, a stock method, is not used for a coin',earnKr:'No earnings for this Korean stock yet. Add an OpenDART key in Options › Connections to include quarterly and annual sales, operating profit, net profit and EPS.',stock:'Stock',spot:'Spot',stockHint:'SEPA: does it qualify as a Minervini leader (trend template, relative strength, earnings, market)',spotHint:'Technical verdict: is the chart a good place to buy now (trend, momentum, volume, swings, volatility)',
  verdict:{go:'Consider buying',wait:'Wait for a spot',partial:'Conditional',watch:'Watch',short:'Short-term only',skip:'Skip'},
  say:{
   go:'Leader conditions and the buy spot line up. Set the stop first, then consider buying.',
   wait:'A good stock, but the chart is not at a buy spot yet. Keep it on the watch list and wait for a breakout or pullback.',
   partial:'The chart spot is good but some stock conditions are missing. Check them and size down.',
   watch:'Both the stock conditions and the spot are average. Keep watching.',
   short:'The chart spot is good but the stock is far from the leader criteria. Treat it as a short trade only.',
   skip:'Neither the leader conditions nor the spot fit. Little reason to look now.',
  },
  tt:'Trend template (Minervini, 8 conditions)',ttCount:(p,t)=>`${p} of ${t} met`,
  ttNote:'Conditions of a stage-2 uptrend. No. 8 is an RS rank of 70+; without a market-wide rank it is judged by the return versus the index (3 months, 1 year).',
  shortBars:n=>`Only ${n} daily bars: the 52-week and 200-day conditions may be off. Drag the chart left to load more history.`,rsCheck:'Relative strength: ahead of the index (3m, 1y)',rsLoading:'loading',rsNone:'no data',
  ma200:(m1,m5)=>`1 month ${m1}${m5?' · 5 months '+m5:''}`,low52:v=>`${v} above the low (needs +30%)`,high52:v=>`${v} from the high (within -25%)`,
  sepa:'Stock check (SEPA)',spotTitle:'Buy spot (technical verdict)',spotMore:'Part scores, levels and volume profile',
 },
};
const vt=()=>TEXT[language==='en'?'en':'ko'];
const pctText=v=>Number.isFinite(v)?(v>=0?'+':'')+v.toFixed(1)+'%':'-';
const STYLE=`
#verdictTab{padding:12px 16px;overflow:auto;color:#d4d4d8;font-size:12.5px;line-height:1.55}
#verdictTab .vd-ask{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:16px;border:1px solid rgba(237,237,237,.1);border-radius:12px;background:#19191b}#verdictTab .vd-ask strong{font-size:15px;color:#ededed}#verdictTab .vd-ask small{color:#85858b}
#verdictTab .vd-go{margin:8px 0 4px;padding:8px 22px;border:1px solid #2f5a94;border-radius:8px;background:#1f3b63;color:#ededed;font-size:13px;font-weight:600;cursor:pointer}#verdictTab .vd-go:hover{background:#27497a}
#verdictTab .vd-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:8px}
#verdictTab .vd-top strong{display:block;font-size:14px;color:#ededed}#verdictTab .vd-top small{color:#85858b}
#verdictTab .vd-float{display:flex;align-items:center;gap:4px;color:#a1a1a6;font-size:11.5px;white-space:nowrap;cursor:pointer}
#verdictTab .vd-hero{display:flex;gap:12px;align-items:center;padding:8px;border:1px solid rgba(237,237,237,.1);border-radius:12px;background:#19191b}
#verdictTab .vd-grade{flex:0 0 46px;height:46px;display:grid;place-items:center;border-radius:12px;font-size:24px;font-weight:600;background:#232325;color:#e4e4e7}
#verdictTab .vd-grade.g-S,#verdictTab .vd-grade.g-A{color:#5be0c0}#verdictTab .vd-grade.g-C,#verdictTab .vd-grade.g-D{color:#ff8b8b}
#verdictTab .vd-state{font-size:13px;font-weight:600;color:#ededed}#verdictTab .vd-head{margin:2px 0 0;color:#d4d4d8}
#verdictTab h4{margin:16px 0 6px;font-size:12px;font-weight:600;color:#a1a1a6;letter-spacing:.02em}
#verdictTab p{margin:4px 0}#verdictTab .vd-dim{color:#85858b;font-size:11.5px}
#verdictTab .vd-part{padding:6px 0;border-top:1px solid rgba(237,237,237,.08)}
#verdictTab .vd-row{display:grid;grid-template-columns:72px 1fr 34px 34px;align-items:center;gap:8px}
#verdictTab .vd-bar{height:5px;border-radius:3px;background:#2a2a2d;overflow:hidden}#verdictTab .vd-bar i{display:block;height:100%;background:#8a8a8a}
#verdictTab .vd-bar i.hi{background:#3fbf9f}#verdictTab .vd-bar i.lo{background:#d96a6a}
#verdictTab .vd-row b{text-align:right;color:#e4e4e7}#verdictTab .vd-row em{font-style:normal;font-size:11px;color:#a1a1a6;text-align:right}
#verdictTab .vd-level{display:grid;grid-template-columns:auto 1fr;gap:0 8px;padding:6px 0;border-top:1px solid rgba(237,237,237,.08)}
#verdictTab .vd-level b{color:#e4e4e7}#verdictTab .vd-level span{text-align:right;color:#bdbdbd}
#verdictTab .vd-level .vd-dim{grid-column:1/-1}
#verdictTab ul{margin:4px 0;padding:0;list-style:none}#verdictTab li{padding:2px 0}#verdictTab li::before{content:'✕';display:inline-block;width:18px;color:#d96a6a}#verdictTab li.ok::before{content:'✓';color:#3fbf9f}
#verdictTab .vd-ai{display:block;width:100%;margin:16px 0 4px;padding:8px 8px;border:1px solid rgba(237,237,237,.12);border-radius:8px;background:#232325;color:#e4e4e7;font-size:12px;font-weight:600;cursor:pointer}
#verdictTab .vd-ai:hover{background:#303030;border-color:#4a4a4a;color:#ededed}
#verdictTab .vd-row em.st-pass{color:#3fbf9f}#verdictTab .vd-row em.st-fail{color:#d96a6a}
#verdictTab .vd-row{grid-template-columns:72px 1fr 30px 54px}
#verdictTab .vd-concl{padding:8px 12px;border:1px solid rgba(237,237,237,.1);border-radius:12px;background:#19191b}
#verdictTab .vd-concl b{display:inline-block;margin-bottom:4px;padding:2px 8px;border-radius:6px;background:#2a2a2d;font-size:13px;color:#ededed}
#verdictTab .vd-concl b.c-go{background:#16372f;color:#5be0c0}#verdictTab .vd-concl b.c-skip{background:#3a1f1f;color:#ff8b8b}#verdictTab .vd-concl b.c-wait,#verdictTab .vd-concl b.c-partial{background:#33301a;color:#f0d36b}
#verdictTab .vd-axes{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
#verdictTab .vd-axis{display:flex;gap:8px;align-items:center;padding:8px;border:1px solid rgba(237,237,237,.08);border-radius:8px;background:#161618}
#verdictTab .vd-axis .vd-grade{flex-basis:34px;height:34px;font-size:18px}#verdictTab .vd-axis small{display:block;color:#85858b;font-size:11px}#verdictTab .vd-axis span{color:#e4e4e7;font-weight:600}
#verdictTab .vd-warn{color:#f0d36b}#verdictTab li small{margin-left:6px;color:#85858b;font-size:11px}#verdictTab li.wait::before{content:'…';color:#a1a1a6}
#verdictTab details{margin-top:6px}#verdictTab summary{cursor:pointer;color:#a1a1a6;font-size:11.5px;padding:4px 0}#verdictTab summary:hover{color:#e4e4e7}#verdictTab .vd-row em{white-space:nowrap}#verdictTab .vd-note{margin-top:8px}
`;
import {weeklyStageBlock,WEEKLY_STAGE_CSS} from './weekly-stage-view.mjs';
export function createVerdictPanel(parking){
 const style=document.createElement('style');style.textContent=STYLE+ASK_CSS+WEEKLY_STAGE_CSS;document.head.append(style);
 const section=document.createElement('section');section.id='verdictTab';section.className='dock-tool-view';section.hidden=true;section.setAttribute('aria-label',l10n('verdict.title'));parking.append(section);
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 // 3.2.13: show / hide the floating 판정 드론 from here too (one switch, moved into whichever header is painted)
 const drone=el('button','vd-drone');drone.type='button';drone.append(el('i'),el('span',null,l10n('drone.label')));
 const paintDrone=()=>{const on=!!window.pennyAssistant?.visible;drone.setAttribute('aria-pressed',String(on));drone.title=on?l10n('drone.hide'):l10n('drone.show');};
 drone.onclick=()=>{window.pennyAssistant?.setVisible(!window.pennyAssistant.visible);paintDrone();};addEventListener('penny:floating',paintDrone);setTimeout(paintDrone,0);
 let signature='',last=null;const judgeView=createJudgeView();judgeView.setEmbeddedControls(true);
 const history=createJudgmentHistory(),header=el('header','vd-history-header'),identity=el('div','vd-identity'),title=el('strong'),name=el('span','vd-company-name'),meta=el('p','vd-result-meta'),message=el('p','vd-run-status');
 const heading=el('div','vd-heading');identity.append(title,name);
 const controls=el('div','vd-history-controls'),navigation=el('nav','vd-history-nav'),back=el('button','vd-history-button','‹'),forward=el('button','vd-history-button','›'),position=el('span','vd-history-position'),master=el('div','vd-master'),run=el('button','vd-run',l10n('judgment.run'));
 back.id='vdHistoryBack';forward.id='vdHistoryForward';run.id='vdRun';navigation.setAttribute('aria-label',l10n('judgment.history'));back.title=l10n('judgment.back');forward.title=l10n('judgment.forward');for(const b of [back,forward]){b.type='button';b.setAttribute('aria-label',b.title);}run.type='button';run.title=l10n('judgment.runHint');position.setAttribute('aria-live','polite');message.setAttribute('role','status');
 back.innerHTML=svgPath('m15 18-6-6 6-6');forward.innerHTML=svgPath('m9 18 6-6-6-6');navigation.append(back,forward,position);heading.append(identity,navigation,judgeView.viewButton(),drone);master.append(judgeView.lensCards());controls.append(master,run);header.append(heading,controls,meta,message);
 let pending=false,runId=0;
 function updateHeader(){const item=history.current(),d=item?.data;title.textContent=d?.symbol||l10n('verdict.title');name.textContent=d?.name||l10n('judgment.emptyTarget');name.title=d?.name||'';meta.textContent=d?d.exchange+' · '+l10n('judgment.asOf',{date:new Date(d.bars.at(-1).time*1000).toLocaleDateString(language==='en'?'en-US':'ko-KR'),count:d.bars.length}):l10n('judgment.manualOnly');meta.title=item?new Date(item.createdAt).toLocaleString():'';position.textContent=history.length?(history.index+1)+' / '+history.length:'';back.disabled=!history.canBack;forward.disabled=!history.canForward;run.disabled=pending;run.textContent=pending?l10n('judgment.running'):l10n('judgment.run');header.setAttribute('aria-busy',String(pending));paintDrone();}
 function display(item){judgeView.restore(item);master.replaceChildren(judgeView.lensCards());const d=item.data;last={symbol:d.symbol,exchange:d.exchange,name:d.name,result:d.tech};paint(last);updateHeader();}
 function move(delta){const item=history.move(delta);if(!item)return;++runId;pending=false;message.textContent='';display(item);}
 back.onclick=()=>move(-1);forward.onclick=()=>move(1);
 async function runJudgment(){const token=++runId;pending=true;message.textContent='';updateHeader();try{const out=await judgeView.collect(true);if(token!==runId)return;if(!out?.ok){if(!out?.cancelled)message.textContent=out?.error||l10n('judgment.failed');return;}const item=history.push(out.snapshot);display(item);}catch(e){if(token===runId)message.textContent=String(e.message||e);}finally{if(token===runId){pending=false;updateHeader();}}}
 run.onclick=()=>void runJudgment();
 window.judgmentWorkspace={run:runJudgment,back:()=>move(-1),forward:()=>move(1),get state(){return {index:history.index,length:history.length,pending,symbol:history.current()?.data.symbol||null};}};
 const extra=new Map();   // symbol -> {loading, company, rs} from the company data (same source as the 기업 tab)
 function companyOf(symbol){
  let e=extra.get(symbol);if(e)return e;e={loading:true};extra.set(symbol,e);
  const job=window.researchWorkspace?.financial?.(symbol);
  if(!job){extra.delete(symbol);e.loading=false;return e;}   // the 기업 panel is not ready yet: ask again next time
  job.then(out=>{e.company=out?.data?.values||null;e.rs=out?.rs||null;}).catch(()=>{}).finally(()=>{e.loading=false;signature='';refresh();});
  return e;
 }
 function sepaOf(v){
  const e=companyOf(v.symbol),kr=/^\d/.test(v.symbol||'');if(kr)ensureKrMarket(v.symbol,()=>{signature='';refresh();});   // 국내 종목: judge 코스피/코스닥 from the saved daily bars when needed
  const market=marketStateFor(v.symbol),marketNote=market?null:kr&&krMarketBusy(v.symbol)?'busy':kr?'kr':null;
  return {e,s:sepaVerdict({tech:v.result,company:e.company,rs:e.rs,market,marketNote})};
 }
 // the 8 trend template conditions with the numbers behind them; no. 8 (relative strength) comes from the company data
 function trendList(r,e){
  const V=vt(),tt=r?.trendTemplate;if(!tt?.available)return null;const x=tt.values||{},ul=el('ul');
  const ch=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b?pctText((a/b-1)*100):null;
  const extra=[null,null,ch(x.sma200,x.sma200Month)&&V.ma200(ch(x.sma200,x.sma200Month),ch(x.sma200,x.sma200Months5)),null,null,V.low52(pctText((x.price/tt.low52-1)*100)),V.high52(pctText((x.price/tt.high52-1)*100))];
  tt.checks.forEach((c,i)=>{const li=el('li',c.ok?'ok':'',c.name);if(extra[i]&&Number.isFinite(x.price))li.append(el('small',null,extra[i]));ul.append(li);});
  const rs=[e.rs?.rsVsBenchmark63,e.rs?.rsVsBenchmark252].filter(Number.isFinite),rsOk=rs.length>0&&rs.every(v=>v>0);
  const li=el('li',e.loading?'wait':rsOk?'ok':'',V.rsCheck);li.append(el('small',null,e.loading?V.rsLoading:rs.length?rs.map(pctText).join(' · '):V.rsNone));ul.append(li);
  return {ul,passed:tt.passed+(rsOk?1:0),total:tt.total+1,short:x.sma200Month==null||tt.shortHistory?r.bars:0};
 }
 function paint(v){
  // the judgement view stays attached across repaints: taking it out and back closed any dropdown open in it
  for(const c of [...section.children])if(c!==header&&c!==judgeView.view)c.remove();if(header.parentElement!==section)section.prepend(header);updateHeader();
  if(v.error){judgeView.view.remove();section.append(el('p','vd-dim',v.error));return;}
  const r=v.result,e=explainVerdict(r),T=verdictText(),V=vt(),coin=isCrypto(v.symbol),{e:co,s}=coin?{e:null,s:null}:{e:{company:judgeView.data.company,rs:judgeView.data.rs,loading:false},s:judgeView.data.sepa};
  /* 1. the one conclusion (judge-panel.mjs), then the two grades it is built from as evidence */
  if(judgeView.view.parentElement!==section)section.append(judgeView.view);
  // 3.2.87: 와인스타인 관점일 때만: 주봉 단계 점수, right under the conclusion
  if(judgeView.lens==='weinstein')try{const ws=weeklyStageBlock(judgeView.data);if(ws)section.append(ws);}catch(err){console.warn('weekly stage',err);}
  // 3.3.15: the grades, the SEPA parts and the technical parts are in the judgement's 근거 already; what is left for its
  // '가격·조건' fold is the trend template checklist with the numbers behind it and the volume profile line
  const ev=judgeView.evidence;ev.replaceChildren();
  const tl=coin?null:trendList(r,co);
  if(tl)ev.append(el('h5',null,V.tt+' · '+V.ttCount(tl.passed,tl.total)),tl.ul,el('p','vd-dim',V.ttNote));
  if(e?.profile)ev.append(el('h5',null,l10n('verdict.profile')),el('p','vd-dim',e.profile));
 }
 // Chart clicks, quote ticks and cache downloads never replace the result.
 function paintAsk(){section.replaceChildren(header);updateHeader();const empty=el('div','vd-judgment-empty');empty.append(el('strong',null,l10n('judgment.emptyTitle')),el('p',null,l10n('judgment.emptyHint')));section.append(empty);}
 const refresh=()=>{if(!history.length&&!section.contains(header))paintAsk();};
 section._dockRefresh=refresh;paintAsk();
 return new Map([['verdict',section]]);
}
// the 판정 tab is new: show it once in layouts saved before it existed (next to AI); after that it follows the user's tab settings
export function verdictTabPatch(state){
 const FLAG='desk.verdictTab.v1';try{if(localStorage.getItem(FLAG))return null;localStorage.setItem(FLAG,'1');}catch{return null;}
 if(!state||(state.panels||[]).includes('verdict'))return null;
 const order=[...(state.panelOrder||[])].filter(k=>k!=='verdict'),at=order.indexOf('ai');order.splice(at<0?order.length:at+1,0,'verdict');
 return {panels:[...(state.panels||[]),'verdict'],panelOrder:order,...(Array.isArray(state.panelAddable)?{panelAddable:[...new Set([...state.panelAddable,'verdict'])]}:{})};
}
