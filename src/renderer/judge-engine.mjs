import {language} from './i18n.mjs';
import {pivots,sma,ema} from './setup-engine.mjs';
import {stageRun} from './stage-rules.mjs';
// 종합판단 engine: joins what the app already computes into two separate answers and one plan.
//   direction : which side the trend favours (market, trend template, momentum, relative strength, earnings, volume)
//   entry     : whether *now* is a good place to act on that side (the chart spot, how far price ran from the 20 EMA,
//               room to the first support / resistance, contraction) - a strong trend alone never makes an entry
//   plan      : entry / stop / targets taken from the real price structure (swing highs and lows, 52-week extremes,
//               volume-by-price nodes); the first target must pay at least 1.5x the risk
//   facts     : the computed numbers behind it (52-week range, moving averages, trend template values, ATR, levels) for the AI
// Pure functions: no DOM, no network. Anything that cannot be computed is null, never guessed.
const TEXT={
 ko:{
  lens:{balanced:'종합',minervini:'미너비니',oneil:'오닐',qulla:'퀄라매기',weinstein:'와인스타인'},
  lensHint:{
   balanced:'세 방식(미너비니·오닐·퀄라매기)이 공통으로 중요하게 보는 추세·상대강도·시장을 무겁게 봅니다. 세 방식 중 2개 이상이 같은 쪽을 보고, 그중 하나라도 지금을 진입 자리로 볼 때만 진입으로 판단합니다.',
   minervini:'SEPA: 오래 가는 상승 추세 + 실적 + 변동성 수축(VCP) 후 돌파. 손절은 최대 8%.',
   oneil:'CAN SLIM: 실적(C·A)과 시장 방향(M)이 핵심. 하락장·조정장에선 사지 않습니다. 손절 7~8%.',
   qulla:'퀄라매기: 1~6개월 크게 오른 종목이 좁게 다진 뒤 돌파할 때. 실적·매크로는 거의 안 보고 지수 추세만 봅니다. 손절은 짧게(약 1 ATR).',weinstein:'와인스타인: 주봉 30주선이 오르고 종가가 그 위인 2단계에서만 사고, 숏은 4단계(하락)에서만 봅니다. 손절은 30주선 아래, 최대 10%.',
  },
  group:{direction:'방향 (추세가 어느 쪽인가)',entry:'진입 (지금이 들어갈 자리인가)'},
  item:{market:'시장 (나침반)',trend:'추세 템플릿',momentum:'상승 탄력',rs:'상대강도',earnings:'실적',volume:'거래량 (매집)',setup:'자리 (기술 판정)',extension:'추격 여부',room:'손익비 (구조)',tight:'변동성 수축'},
  decision:{long:'롱 진입 자리',longWait:'롱 대기',short:'숏 진입 자리',shortWait:'숏 대기',neutral:'관망',avoid:'회피'},
  say:{
   long:'방향과 자리가 함께 맞습니다. 아래 손절가를 먼저 정하고, 비중을 나눠 들어가는 것을 검토하세요.',
   longWait:'방향은 위쪽이 우세하지만 지금은 들어갈 자리가 아닙니다. 아래 진입가에 닿거나 막는 이유가 풀릴 때 다시 확인하세요.',
   short:'방향과 자리가 함께 하락 쪽입니다. 숏(하락 베팅)은 손실이 커질 수 있으니 손절가를 반드시 지키세요.',
   shortWait:'방향은 아래쪽이 우세하지만 지금은 들어갈 자리가 아닙니다. 이미 많이 내려왔거나 가까운 지지선이 막고 있습니다. 반등이나 지지선 이탈을 기다리세요.',
   neutral:'롱도 숏도 방향이 뚜렷하지 않습니다. 지금은 지켜보는 단계입니다.',
   avoid:'하락 추세라 살 이유가 없고, 시장이 강해서 숏도 위험합니다. 피하는 게 좋습니다.',
  },
  stage:{'-3':'강한 숏','-2':'숏','-1':'약한 숏','0':'관망','1':'약한 롱','2':'롱','3':'강한 롱'},
  act:{enterLong:st=>`${st} 진입${st==='약한 롱'?' (분할·소량)':''}`,enterShort:st=>`${st} 진입${st==='약한 숏'?' (분할·소량)':''}`,enterShortKr:st=>st==='약한 숏'?'보유 축소 검토 (약한 숏)':`매도·보유 축소 (${st})`,watch:st=>st==='관망'?'관망':`관망 · ${st} 쪽`},
  say2:{
   enterLong:'방향과 자리가 함께 맞습니다. 손절가를 먼저 정하고, 단계가 약할수록 적게 나눠 들어가세요.',
   enterShort:'방향과 자리가 함께 하락 쪽입니다. 숏(하락 베팅)은 손실이 커질 수 있으니 손절가를 반드시 지키세요.',
   enterShortKr:'하락 쪽 근거가 강합니다. 국내 개인은 공매도가 어려우니, 갖고 있다면 매도하거나 비중을 줄이는 쪽을, 없다면 사지 않는 쪽을 검토하세요. 숏 박스는 참고용입니다.',
   watchLean:side=>`방향은 ${side} 쪽으로 기울었지만 지금 들어갈 이유가 부족합니다. 아래 조건이 될 때 다시 보세요.`,
   watchNeutral:'롱도 숏도 근거가 뚜렷하지 않습니다. 아래 조건 중 하나가 될 때 다시 보세요.',
  },
  why:{small:'방향 점수 차이가 작음',lowConf:'판단 신뢰도가 낮음 (50 미만)',stale:'시장 자료가 묵음',entry:'진입 적합 점수가 낮음 (60 미만)',waiting:'진입가가 지금 가격과 다름 (대기 계획)',gates:'진입을 막는 이유가 있음'},
  todo:{enterLong:(e,st,t)=>`매수 검토: ${e} 근처에서 사고, ${st} 아래로 마감하면 정리, 1차 목표 ${t}`,enterShort:(e,st,t)=>`숏 검토: ${e} 근처에서 팔고(숏), ${st} 위로 마감하면 정리, 1차 목표 ${t}`,
   enterShortKr:(e,st,t)=>`가지고 있다면 매도·비중 축소 검토 (${e} 근처). 새로 사지는 않기. ${st} 위로 다시 올라서면 다시 보기`,wait:w=>`지금은 기다리기 — ${w}`,none:'지금은 기다리기: 뚜렷한 신호가 나올 때까지 지켜보기'},
  reason:{gate:g=>g,item:(n,t)=>`${n}: ${t}`},
  watchFor:{won:'원',up:p=>`${p} 종가 돌파`,down:p=>`${p} 종가 이탈`,reclaim:p=>`20일선(${p}) 회복`,lose:p=>`20일선(${p}) 이탈`,pullback:p=>`20일선(${p})까지 눌린 뒤 반등`,bounce:p=>`20일선(${p})까지 반등 후 밀림`,
   act:(side,kr)=>side==='long'?'롱':kr?'매도·숏':'숏',line:(c,act)=>`${c.join(', 또는 ')} 시 ${act} 재검토`,both:(u,d,da)=>`위로 ${u} 시 롱, 아래로 ${d} 시 ${da} 재검토`,
   room:p=>`첫 목표 ${p}까지 남은 폭이 손절 폭보다 작음 → 더 유리한 가격에서 다시 보기`,fresh:'나침반 시장 자료 갱신 후 재검토'},
  conf:{high:'높음',mid:'보통',low:'낮음'},
  mlevel:{bull:'강세',soft:'강세 약화',neutral:'중립',bear:'하락'},
  confWhy:(cov,agree)=>`자료 ${cov}% 확보 · 방향 항목 ${agree}%가 같은 쪽`,
  none:'자료 없음',
  market:(state,name,asOf)=>`${name} '${state}' (${asOf})`,
  marketIndex:(name,state,asOf)=>`${name} 지수만으로 임시 판정 '${state}' (${asOf}, 시장 폭 자료 없음)`,
  marketBits:{dist:n=>`분산일 ${n}일`,vix:v=>`VIX ${v.toFixed(1)}`,above50:v=>`50일선 위 종목 ${v.toFixed(0)}%`},
  marketNone:'저장된 시장 판정이 없습니다. 나침반에서 한 번 갱신하면 반영됩니다.',
  trend:(p,t)=>`미너비니 가격 조건 ${t}개 중 ${p}개 충족`,trendShort:'200일 이상 일봉이 없어 이동평균 정렬로 대신 계산',
  momentum:(m1,m3,m6)=>`1개월 ${m1} · 3개월 ${m3} · 6개월 ${m6}`,
  rs:list=>`지수 대비 ${list}`,rsCoin:list=>`비트코인 대비 ${list}`,rsSpan:['3개월','1년'],
  earnNone:'실적 자료 없음 (국내 종목은 옵션 › 연결에서 OpenDART 키, 미국 종목은 SEC/FMP를 넣으면 반영)',
  setup:(state,score)=>`${state} · 기술 점수 ${score}`,
  volume:(ud,act)=>`최근 20봉 상승 거래량 비중 ${Math.round(ud*100)}% · 5일 거래량 50일 평균의 ${act}배`,
  extension:s=>`현재가가 20EMA ${s>=0?'위':'아래'} ATR ${Math.abs(s).toFixed(1)}배`,
  room:(rr,lv,dist)=>`첫 ${lv} ${dist}까지 손익비 1:${rr}`,roomOpen:'위로 막는 저항이 없음 (신고가 구간)',roomOpenShort:'아래로 받치는 지지가 없음 (신저가 구간)',
  tight:c=>`최근 10봉 변동폭이 이전의 ${Math.round(c*100)}%`,
  votes:list=>`다른 관점: ${list}`,vote:(stage,ready)=>stage+(stage==='관망'?'':ready?' 진입':' 대기'),
  gate:{
   split:(n,t)=>`세 방식 중 같은 쪽을 보는 것이 ${t}개 중 ${n}개뿐이라 진입하지 않습니다.`,noneReady:'세 방식 모두 지금은 진입 자리가 아니라고 봅니다.',
   overheated:'과열 구간이라 새로 사지 않고 눌림을 기다립니다.',weinNot2:n=>`와인스타인: 주봉 ${n}단계라 사지 않습니다 (2단계에서만 매수).`,weinNot4:n=>`와인스타인: 주봉 ${n}단계라 숏을 보지 않습니다 (4단계에서만).`,weinNone:'와인스타인: 주봉이 30주 넘게 쌓이지 않아 단계를 정하지 못했습니다.',
   brokenTrend:'하락 추세라 롱은 보지 않습니다.',
   ttFail:'미너비니: 추세 템플릿 가격 조건을 다 갖추지 못하면 매수하지 않습니다.',
   bear:'시장이 하락장이라 롱 진입을 막습니다.',
   oneilM:'오닐: 시장 방향(M)이 상승이 아니면 새로 사지 않습니다.',
   qullaIndex:'퀄라매기: 지수가 하락 추세라 공격하지 않습니다.',
   qullaMove:'퀄라매기: 1~3개월 크게 오른 이력(3개월 +25% 이상)이 없어 대상이 아닙니다.',
   bullShort:'시장이 강세장이라 숏은 흐름을 거스릅니다.',
   rsShort:'지수보다 강한 종목이라 숏 근거가 약합니다.',
   chaseLong:s=>`20EMA보다 ATR ${s.toFixed(1)}배 위로 이미 올라 있습니다. 따라 사면 추격 매수입니다.`,
   chaseShort:s=>`20EMA보다 ATR ${Math.abs(s).toFixed(1)}배 아래로 이미 내려와 있습니다. 따라 팔면 추격 매도입니다.`,
   lowRoom:(rr,lv,price)=>`첫 ${lv} ${price}까지의 실제 손익비가 1:${rr}로 1:1.5에 못 미칩니다. 먹을 폭보다 잃을 폭이 큽니다.`,
   wideStop:(p,cap)=>`구조상 손절폭이 ${p}%로 이 관점의 허용치(${cap}%)보다 큽니다.`,
  },
  earnCrypto:'코인은 회사 실적이 없어 보지 않습니다',trendCoin:'코인은 미너비니 추세 템플릿 대신 이동평균 정렬로 계산',marketBtc:(lv,at)=>`비트코인 추세 '${lv}' (${at} 기준, 50·200일선)`,rsBtc:'비트코인 자체라 비교할 기준이 없습니다',
  warn:{
   krShort:'국내 개인 투자자는 공매도가 사실상 어렵습니다. 숏 자리는 참고만 하세요.',
   crypto:'코인: 실적이 없어 실적 비중을 다른 항목에 나눴고(비트코인은 상대강도도), 시장은 비트코인 추세로 봅니다. 24시간 거래되고 거래소마다 거래량이 달라 거래량 항목은 참고만 하세요.',
   fewBars:n=>`일봉이 ${n}개뿐이라 52주·200일선 계산이 불완전하고 신뢰도를 낮췄습니다.`,
   staleMarket:n=>`시장 판정이 차트보다 ${n}일 오래된 자료입니다. 시장 항목을 믿기 어려워 신뢰도를 낮췄습니다.`,
   noEarnings:w=>`실적 자료가 없습니다. 이 관점은 방향 판단에서 실적 비중이 ${w}%라 신뢰도를 그만큼 낮췄습니다.`,
   tightStop:'손절폭이 하루 평균 변동폭(ATR)보다 작아 흔들려 나가기 쉬워서 1 ATR로 넓혔습니다.',
  },
  level:{support:'지지선',resistance:'저항선',swingHigh:'스윙 고점',swingLow:'스윙 저점',high52:'52주 고점',low52:'52주 저점',node:'매물대',flipHigh:'옛 고점 (지지 전환)',flipLow:'옛 저점 (저항 전환)'},
  plan:{long:'롱',short:'숏',now:'현재가 진입',trigger:'저항 돌파 시 진입',triggerShort:'지지 이탈 시 진입',reclaim:'20EMA 회복 시 진입',lose:'20EMA 이탈 시 진입',
   pullback:'20EMA 눌림 대기',bounce:'20EMA 반등 대기',
   why:{support:(n,pr)=>`${n} ${pr} 아래`,resistance:(n,pr)=>`${n} ${pr} 위`,atr:n=>`ATR ${n}배`,min:'최소 1 ATR'},
   target:(n,pr)=>`${n} ${pr}`,measured:'저항 없음 → 손익비 기준',measuredShort:'지지 없음 → 손익비 기준'},
 },
 en:{
  lens:{balanced:'Balanced',minervini:'Minervini',oneil:"O'Neil",qulla:'Qullamaggie',weinstein:'Weinstein'},
  lensHint:{
   balanced:'Leans on what all three styles (Minervini, O\'Neil, Qullamaggie) share: trend, relative strength and the market. An entry needs at least two styles on the same side and one of them ready now.',
   minervini:'SEPA: long stage-2 trend + earnings + a volatility contraction (VCP) breakout. Stop at most 8%.',
   oneil:'CAN SLIM: earnings (C, A) and market direction (M) first. No buys in a falling or correcting market. Stop 7-8%.',
   qulla:'Qullamaggie: big 1-6 month movers breaking out of a tight range. Ignores earnings and macro, only the index trend. Tight stop (about 1 ATR).',weinstein:'Weinstein: buys only in stage 2 (rising 30-week line with price above it) and shorts only in stage 4. Stop under the 30-week line, at most 10%.',
  },
  group:{direction:'Direction (which way the trend leans)',entry:'Entry (is now a place to act)'},
  item:{market:'Market (Compass)',trend:'Trend template',momentum:'Momentum',rs:'Relative strength',earnings:'Earnings',volume:'Volume (accumulation)',setup:'Spot (technical)',extension:'Chasing',room:'R:R (structure)',tight:'Contraction'},
  decision:{long:'Long entry',longWait:'Long - wait',short:'Short entry',shortWait:'Short - wait',neutral:'Stand aside',avoid:'Avoid'},
  say:{
   long:'Direction and spot line up. Fix the stop below first and consider scaling in.',
   longWait:'The trend leans up but this is not an entry. Check again at the entry price below or when the blocking reasons clear.',
   short:'Direction and spot both point down. Shorts can lose a lot: respect the stop.',
   shortWait:'The trend leans down but this is not an entry: price already fell far or support is close. Wait for a bounce or a support break.',
   neutral:'Neither side has a clear direction. Keep watching.',
   avoid:'Downtrend, so no reason to buy; but the market is strong, so shorting is risky too. Better to avoid.',
  },
  stage:{'-3':'Strong short','-2':'Short','-1':'Weak short','0':'Stand aside','1':'Weak long','2':'Long','3':'Strong long'},
  act:{enterLong:st=>`${st} entry${st==='Weak long'?' (small, scaled)':''}`,enterShort:st=>`${st} entry${st==='Weak short'?' (small, scaled)':''}`,enterShortKr:st=>st==='Weak short'?'Consider trimming (weak short)':`Sell / trim (${st})`,watch:st=>st==='Stand aside'?'Stand aside':`Stand aside · leaning ${st.toLowerCase()}`},
  say2:{
   enterLong:'Direction and spot line up. Fix the stop first; the weaker the stage, the smaller the size.',
   enterShort:'Direction and spot both point down. Shorts can lose a lot: respect the stop.',
   enterShortKr:'The downside case is strong. Retail shorting is hard in Korea: if you hold it, consider selling or trimming; if not, do not buy. The short box is a reference.',
   watchLean:side=>`The trend leans ${side}, but there is not enough reason to act now. Look again at the condition below.`,
   watchNeutral:'Neither side has a clear case. Look again when one of the conditions below happens.',
  },
  why:{small:'small gap between the direction scores',lowConf:'low confidence (under 50)',stale:'stale market data',entry:'low entry fit (under 60)',waiting:'the entry price differs from today (waiting plan)',gates:'something blocks the entry'},
  todo:{enterLong:(e,st,t)=>`Consider buying near ${e}; exit on a close below ${st}; first target ${t}`,enterShort:(e,st,t)=>`Consider a short near ${e}; exit on a close above ${st}; first target ${t}`,
   enterShortKr:(e,st,t)=>`If you hold it, consider selling or trimming near ${e}; do not buy new. Look again if it closes back above ${st}`,wait:w=>`Wait for now — ${w}`,none:'Wait for now: watch until a clear signal appears'},
  reason:{gate:g=>g,item:(n,t)=>`${n}: ${t}`},
  watchFor:{won:'',up:p=>`a close above ${p}`,down:p=>`a close below ${p}`,reclaim:p=>`a 20-day reclaim (${p})`,lose:p=>`a 20-day loss (${p})`,pullback:p=>`a pullback to the 20-day (${p}) that holds`,bounce:p=>`a bounce to the 20-day (${p}) that fails`,
   act:(side,kr)=>side==='long'?'long':kr?'selling / short':'short',line:(c,act)=>`re-check ${act} on ${c.join(' or ')}`,both:(u,d,da)=>`re-check long on ${u}, ${da} on ${d}`,
   room:p=>`the room to the first target ${p} is smaller than the stop → look again at a better price`,fresh:'re-check after the Market Compass refresh'},
  conf:{high:'high',mid:'medium',low:'low'},
  mlevel:{bull:'bull',soft:'bull weakening',neutral:'neutral',bear:'bear'},
  confWhy:(cov,agree)=>`${cov}% of the data available · ${agree}% of the direction items agree`,
  none:'no data',
  market:(state,name,asOf)=>`${name} '${state}' (${asOf})`,
  marketIndex:(name,state,asOf)=>`${name} index-only reading '${state}' (${asOf}, no breadth data)`,
  marketBits:{dist:n=>`${n} distribution days`,vix:v=>`VIX ${v.toFixed(1)}`,above50:v=>`${v.toFixed(0)}% above the 50-day`},
  marketNone:'No saved market state. Refresh once in Market Compass.',
  trend:(p,t)=>`${p} of ${t} Minervini price conditions met`,trendShort:'Under 200 daily bars: judged by moving-average alignment',
  momentum:(m1,m3,m6)=>`1m ${m1} · 3m ${m3} · 6m ${m6}`,
  rs:list=>`vs the index ${list}`,rsCoin:list=>`vs Bitcoin ${list}`,rsSpan:['3m','1y'],
  earnNone:'No earnings data (add an OpenDART key for Korean stocks, SEC/FMP for US stocks, in Options › Connections)',
  setup:(state,score)=>`${state} · technical score ${score}`,
  volume:(ud,act)=>`up-volume share ${Math.round(ud*100)}% (20 bars) · 5-day volume ${act}x the 50-day average`,
  extension:s=>`price ${Math.abs(s).toFixed(1)} ATR ${s>=0?'above':'below'} the 20 EMA`,
  room:(rr,lv,dist)=>`R:R 1:${rr} to the first ${lv} ${dist}`,roomOpen:'no resistance above (new highs)',roomOpenShort:'no support below (new lows)',
  tight:c=>`last 10 bars range ${Math.round(c*100)}% of before`,
  votes:list=>`Other styles: ${list}`,vote:(stage,ready)=>stage+(stage==='Stand aside'?'':ready?' (enter)':' (wait)'),
  gate:{
   split:(n,t)=>`Only ${n} of ${t} styles lean the same way: no entry.`,noneReady:'None of the three styles sees an entry now.',
   overheated:'Overheated: no new buy, wait for a pullback.',weinNot2:n=>`Weinstein: weekly stage ${n}, no buy (buys only in stage 2).`,weinNot4:n=>`Weinstein: weekly stage ${n}, no short (shorts only in stage 4).`,weinNone:'Weinstein: fewer than 30 weekly bars, so no stage yet.',
   brokenTrend:'Downtrend: no long.',
   ttFail:'Minervini: no buy unless every trend template price condition is met.',
   bear:'Falling market: long entries blocked.',
   oneilM:"O'Neil: no new buys unless the market (M) is in an uptrend.",
   qullaIndex:'Qullamaggie: the index is trending down, no offense.',
   qullaMove:'Qullamaggie: no big prior move (3 months +25%), not a candidate.',
   bullShort:'Bull market: a short goes against the tide.',
   rsShort:'Stronger than the index: weak short case.',
   chaseLong:s=>`Already ${s.toFixed(1)} ATR above the 20 EMA: buying now is chasing.`,
   chaseShort:s=>`Already ${Math.abs(s).toFixed(1)} ATR below the 20 EMA: selling now is chasing.`,
   lowRoom:(rr,lv,price)=>`R:R to the first ${lv} ${price} is only 1:${rr}, under 1:1.5.`,
   wideStop:(p,cap)=>`The structural stop is ${p}% away, more than this style allows (${cap}%).`,
  },
  earnCrypto:'A coin has no company earnings, so they are not used',trendCoin:'For a coin: moving-average alignment instead of the Minervini trend template',marketBtc:(lv,at)=>`Bitcoin trend '${lv}' (as of ${at}, 50/200-day lines)`,rsBtc:'This is Bitcoin itself, nothing to compare it with',
  warn:{
   krShort:'Retail short selling is practically unavailable in Korea. Treat the short plan as a reference.',
   crypto:'Crypto: no earnings, so their weight is spread over the other items, and the market is read from the Bitcoin trend. It trades 24/7 and volume differs by exchange, so treat the volume item as a reference.',
   fewBars:n=>`Only ${n} daily bars: 52-week and 200-day values are incomplete, confidence lowered.`,
   staleMarket:n=>`The market state is ${n} days older than the chart: confidence lowered.`,
   noEarnings:w=>`No earnings data. Earnings are ${w}% of this style's direction score: confidence lowered by as much.`,
   tightStop:'The stop was tighter than one day\'s average range (ATR): widened to 1 ATR.',
  },
  level:{support:'support',resistance:'resistance',swingHigh:'swing high',swingLow:'swing low',high52:'52-week high',low52:'52-week low',node:'volume node',flipHigh:'old high (now support)',flipLow:'old low (now resistance)'},
  plan:{long:'Long',short:'Short',now:'enter at market',trigger:'enter on a resistance break',triggerShort:'enter on a support break',reclaim:'enter on a 20 EMA reclaim',lose:'enter on a 20 EMA loss',
   pullback:'wait for a 20 EMA pullback',bounce:'wait for a 20 EMA bounce',
   why:{support:(n,pr)=>`below ${n} ${pr}`,resistance:(n,pr)=>`above ${n} ${pr}`,atr:n=>`${n} ATR`,min:'at least 1 ATR'},
   target:(n,pr)=>`${n} ${pr}`,measured:'no resistance: R:R based',measuredShort:'no support: R:R based'},
 },
};
export const judgeText=()=>TEXT[language==='en'?'en':'ko'];
export const LENSES=['balanced','minervini','oneil','qulla','weinstein'];
// weights per lens, each group sums to 100 (0 = the style ignores the item)
export const WEIGHTS={
 // 종합: trend, relative strength and the market are what all three styles agree on; earnings counts less (two of the three
 // styles use it and it is often missing, e.g. Korean stocks); contraction (VCP / tight base) is shared by Minervini and Qullamaggie
 balanced: {direction:{market:20,trend:25,momentum:15,rs:20,earnings:10,volume:10},entry:{setup:30,extension:25,room:25,tight:20}},
 minervini:{direction:{market:15,trend:30,momentum:5,rs:20,earnings:20,volume:10},entry:{setup:30,extension:20,room:25,tight:25}},
 oneil:    {direction:{market:25,trend:10,momentum:5,rs:15,earnings:35,volume:10},entry:{setup:35,extension:25,room:30,tight:10}},
 qulla:    {direction:{market:20,trend:15,momentum:40,rs:15,earnings:0,volume:10},entry:{setup:30,extension:20,room:20,tight:30}},
 weinstein:{direction:{market:15,trend:30,momentum:10,rs:25,earnings:5,volume:15},entry:{setup:40,extension:20,room:25,tight:15}},
};
// crypto: no company behind it, so the earnings weight is spread over the other direction items in proportion; whole numbers
// summing to 100 (largest remainder first)
// (Bitcoin itself also drops relative strength: there is nothing to measure it against)
export function cryptoWeights(W,drop=['earnings']){
 const d={...W.direction},e=drop.reduce((a,k)=>a+(d[k]||0),0);for(const k of drop)d[k]=0;if(!e)return W;
 const ks=Object.keys(d).filter(k=>d[k]>0),raw=Object.fromEntries(ks.map(k=>[k,d[k]*100/(100-e)]));for(const k of ks)d[k]=Math.floor(raw[k]);
 let left=100-ks.reduce((a,k)=>a+d[k],0);for(const k of [...ks].sort((a,b)=>(raw[b]%1)-(raw[a]%1))){if(left<=0)break;d[k]++;left--;}
 return {...W,direction:d};
}
export const isCrypto=symbol=>/USDT$|^KRW-/.test(String(symbol||''));
// stop rules per lens: ATR multiple when there is no usable structure, the largest loss allowed, R:R of the target when nothing is above / below
const RISK={balanced:{atr:2,cap:10,rr:2.5},minervini:{atr:2.5,cap:8,rr:3},oneil:{atr:2.5,cap:8,rr:3},qulla:{atr:1,cap:6,rr:3},weinstein:{atr:2.5,cap:10,rr:3}};
const MIN_RR=1.5,CHASE_LONG=2,CHASE_SHORT=-1.5;
const fin=v=>typeof v==='number'&&Number.isFinite(v);
const clamp=v=>Math.max(0,Math.min(100,Math.round(v)));
const pct=v=>fin(v)?(v>=0?'+':'')+v.toFixed(1)+'%':'-';
const r2=v=>fin(v)?+v.toFixed(v>=1000?0:v>=1?2:4):null;
export const priceText=(v,kr)=>!fin(v)?'-':kr?Math.round(v).toLocaleString('ko-KR'):v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:v>=1?2:4});
// the Market Compass state is stored as text in the UI language; read it in either language
export function marketLevel(state){const s=String(state||'');if(/강세장|Bull market/.test(s))return 'bull';if(/강세 약화|weakening/i.test(s))return 'soft';if(/하락장|Bear market/.test(s))return 'bear';if(/조정|neutral|correction/i.test(s))return 'neutral';return null;}
// a quick reading from one index's daily bars when the saved breadth reading is stale: close vs the 50 / 200-day averages and the 50-day slope
export function indexMarket(bars){
 const c=(bars||[]).map(b=>b.close).filter(fin);if(c.length<210)return null;
 const e=c.length-1,m50=sma(c,50),m200=sma(c,200),p=c[e],up50=m50[e]>m50[e-20],lv=p>m50[e]&&m50[e]>m200[e]&&up50?'bull':p<m50[e]&&m50[e]<m200[e]&&!up50?'bear':p>m200[e]?'soft':'neutral';
 return {level:lv,trend:lv==='bull'?'up':lv==='bear'?'down':'mixed',close:p,ma50:m50[e],ma200:m200[e]};
}
function atrOf(bars,n=14){if(bars.length<n+1)return null;let s=0;for(let i=bars.length-n;i<bars.length;i++){const b=bars[i],pc=bars[i-1].close;s+=Math.max(b.high-b.low,Math.abs(b.high-pc),Math.abs(b.low-pc));}return s/n;}
// price structure: swing highs / lows of the last year, the 52-week extremes and the volume-by-price nodes, merged when closer than 0.5 ATR
export function structureLevels(bars,tech,atr){
 const yr=bars.slice(-260),pv=pivots(yr,4),T=judgeText().level,raw=[];
 for(const h of pv.highs)raw.push({price:h.price,kind:'swingHigh',time:h.time});
 for(const l of pv.lows)raw.push({price:l.price,kind:'swingLow',time:l.time});
 raw.push({price:Math.max(...yr.map(b=>b.high)),kind:'high52'},{price:Math.min(...yr.map(b=>b.low)),kind:'low52'});
 for(const n of tech?.volumeProfile?.nodes||[])raw.push({price:n.price,kind:'node'});
 raw.sort((a,b)=>a.price-b.price);const out=[];
 for(const x of raw){const last=out.at(-1);if(last&&x.price-last.price<atr*.5){last.kinds.add(x.kind);last.touch++;continue;}out.push({price:x.price,kinds:new Set([x.kind]),touch:1});}
 // named from today's price: below it a level is a support (an old swing high there has flipped), above it a resistance
 const p=bars.at(-1).close,name=l=>{const below=l.price<p,order=below?['low52','swingLow','node','swingHigh']:['high52','swingHigh','node','swingLow'],k=order.find(x=>l.kinds.has(x));return k==='swingHigh'&&below?T.flipHigh:k==='swingLow'&&!below?T.flipLow:T[k];};
 return out.map(l=>({price:l.price,name:name(l),kinds:[...l.kinds],touch:l.touch}));
}
// entry / stop / targets for one side. Chasing (too far from the 20 EMA) moves the entry back to the 20 EMA and marks it as waiting.
export function planOf({bars,tech,lens='balanced',direction,levels,kr=false}){
 const R=RISK[lens]||RISK.balanced,T=judgeText(),P=T.plan,e=bars.length-1,p=bars[e].close,atr=atrOf(bars)||p*.02,code=tech?.stateCode;
 const c=bars.map(b=>b.close),e20=ema(c,20)[e]??p,stretch=(p-e20)/atr,lv=levels||structureLevels(bars,tech,atr),pt=v=>priceText(v,kr),notes=[];
 const above=x=>lv.filter(l=>l.price>x).sort((a,b)=>a.price-b.price),below=x=>lv.filter(l=>l.price<x).sort((a,b)=>b.price-a.price);
 let entry,how,waiting=false;
 if(direction==='long'){
  const r1=above(p)[0];
  if(stretch>CHASE_LONG){entry=e20+atr*.3;how=P.pullback;waiting=true;}
  else if(['breakout','pullback','trend'].includes(code)){entry=p;how=P.now;}
  else if(r1&&r1.price-p<=atr*3&&p>=e20-atr*.5){entry=r1.price+atr*.1;how=P.trigger;waiting=true;}
  else if(p<e20){entry=e20+atr*.1;how=P.reclaim;waiting=true;}
  else{entry=p;how=P.now;}
 }else{
  const s1=below(p)[0];
  if(stretch<CHASE_SHORT){entry=e20-atr*.3;how=P.bounce;waiting=true;}
  else if(['breakdown','downtrend'].includes(code)){entry=p;how=P.now;}
  else if(s1&&p-s1.price<=atr*3&&p<=e20+atr*.5){entry=s1.price-atr*.1;how=P.triggerShort;waiting=true;}
  else if(p>e20){entry=e20-atr*.1;how=P.lose;waiting=true;}
  else{entry=p;how=P.now;}
 }
 const long=direction==='long',sign=long?1:-1;
 // stop: beyond the first structure level at least 0.5 ATR away from the entry, with a 0.3 ATR buffer; otherwise the lens ATR multiple
 const guard=(long?below(entry):above(entry)).find(l=>Math.abs(entry-l.price)>=atr*.5);
 let stop,why;
 if(guard&&Math.abs(entry-guard.price)/entry*100<=R.cap*1.5){stop=guard.price-sign*atr*.3;why=long?P.why.support(guard.name,pt(guard.price)):P.why.resistance(guard.name,pt(guard.price));}
 else{stop=entry-sign*atr*R.atr;why=P.why.atr(R.atr);}
 if(Math.abs(entry-stop)<atr){stop=entry-sign*atr;why+=' · '+P.why.min;notes.push(T.warn.tightStop);}
 const risk=Math.abs(entry-stop),lossPct=+(risk/entry*100).toFixed(2);
 // targets: the next structure levels in the trade's direction, at least 0.5 ATR past both the entry and today's price
 // (a waiting entry sits back at the 20 EMA: the levels between it and today's price are only the way back, not a target)
 const from=long?Math.max(entry,p):Math.min(entry,p),ahead=(long?above(from):below(from)).filter(l=>Math.abs(l.price-from)>=atr*.5);
 let t1,t1Name,t2=null,t2Name='',open=false;
 if(ahead.length){t1=ahead[0].price;t1Name=ahead[0].name;if(ahead[1]){t2=ahead[1].price;t2Name=ahead[1].name;}}
 else{t1=entry+sign*risk*R.rr;t1Name=long?P.measured:P.measuredShort;open=true;}
 if(!long)t1=Math.max(t1,entry*.05);
 const rr1=+(Math.abs(t1-entry)/risk).toFixed(2);
 return {direction,entry,stop,target:t1,targetName:t1Name,target2:t2,target2Name:t2Name,open,how,waiting,why:[why],rr:rr1,atr,price:p,ema20:e20,stretch,lossPct,cap:R.cap,
  gainPct:+(Math.abs(t1-entry)/entry*100).toFixed(2),firstLevel:open?null:{name:t1Name,price:t1},notes};
}
function directionItems({bars,tech,sepa,rs,market}){
 const T=judgeText(),c=bars.map(b=>b.close),e=c.length-1,p=c[e],I={};
 const ret=k=>e>=k&&c[e-k]>0?(p/c[e-k]-1)*100:null;
 // market: the Market Compass snapshot (state, distribution days, VIX) or, when it is stale, the index-only reading
 {const r=market?.result,ix=market?.index,lv=ix?.level||marketLevel(r?.state);
  if(lv){let s={bull:90,soft:55,neutral:45,bear:10}[lv];const bits=[];
   if(ix)bits.push(T.marketIndex(market.indexName,T.mlevel[lv],market.indexAsOf));
   else{bits.push(T.market(r.state,market.name,r.asOf));const dd=r.volume?.distributionDays,vix=r.volatility?.vix,a50=r.metrics?.above50;
    if(fin(dd)){bits.push(T.marketBits.dist(dd));if(dd>=5)s-=10;else if(dd<=2)s+=5;}
    if(fin(vix)){bits.push(T.marketBits.vix(vix));if(vix>=30)s-=10;}
    if(fin(a50))bits.push(T.marketBits.above50(a50));}
   const asOf=ix?market.indexAsOf:r.asOf,stale=asOf?Math.round((bars.at(-1).time*1000-Date.parse(asOf))/864e5):0;
   I.market={long:clamp(s),short:clamp(100-s),text:bits.join(' · '),level:lv,trend:ix?ix.trend:r.trend,stale,indexOnly:!!ix};}
  else I.market={long:null,short:null,text:T.marketNone};}
 // trend template (seven price conditions); without 200 bars fall back to the moving-average alignment part
 {const tt=tech?.trendTemplate;
  if(tt?.available)I.trend={long:clamp(tt.passed/tt.total*100),short:clamp((1-tt.passed/tt.total)*100),text:T.trend(tt.passed,tt.total),passed:tt.passed,total:tt.total};
  else{const s=tech?.components?.trend?.score;I.trend=fin(s)?{long:s,short:100-s,text:T.trendShort}:{long:null,short:null,text:T.none};}}
 // momentum: the size of the move over 1 / 3 / 6 months
 {const m1=ret(21),m3=ret(63),m6=ret(126);
  if(fin(m3)){const s=50+m3*1.2+(fin(m1)?m1*.8:0)+(fin(m6)?m6*.2:0);I.momentum={long:clamp(s),short:clamp(100-s),text:T.momentum(pct(m1),pct(m3),pct(m6)),m1,m3,m6};}
  else I.momentum={long:null,short:null,text:T.none};}
 // relative strength versus the index (3 months, 1 year)
 {const have=[[rs?.rsVsBenchmark63,T.rsSpan[0]],[rs?.rsVsBenchmark252,T.rsSpan[1]]].filter(([x])=>fin(x));
  if(have.length){const avg=have.reduce((a,[x])=>a+x,0)/have.length,s=50+avg*2;I.rs={long:clamp(s),short:clamp(100-s),text:T.rs(have.map(([x,span])=>span+' '+pct(x)).join(' · ')),avg};}
  else I.rs={long:null,short:null,text:T.none};}
 // earnings: the SEPA earnings score (EPS / sales growth, acceleration, ROE)
 {const pe=sepa?.pillars?.find(x=>x.key==='earnings');I.earnings=pe&&fin(pe.score)?{long:pe.score,short:clamp(100-pe.score),text:pe.text}:{long:null,short:null,text:T.earnNone};}
 // volume: accumulation (up-volume share) and recent activity
 {const v=tech?.components?.volume?.score,d=tech?.details||{};I.volume=fin(v)?{long:v,short:clamp(100-v),text:fin(d.upDownVolume)?T.volume(d.upDownVolume,d.volumeVsAvg):''}:{long:null,short:null,text:T.none};}
 return I;
}
function entryItems({tech,plans}){
 const T=judgeText(),I={},code=tech?.stateCode,d=tech?.details||{};
 // the chart spot. Short side: a fresh breakdown or a failed bounce is the place, a long fall is not
 {const L={breakout:90,pullback:85,setup:75,base:60,trend:60,range:40,overheated:20,weakening:30,downtrend:10,breakdown:5},S={breakdown:80,weakening:75,downtrend:50,range:40,overheated:35,base:20,trend:15,setup:10,pullback:10,breakout:5};
  I.setup=code in L?{long:L[code],short:S[code],text:T.setup(tech.state,tech.score),code}:{long:null,short:null,text:tech?.state||T.none,code};}
 // chasing: how far price already ran from the 20 EMA, in ATR
 {const s=plans.long.stretch,band=x=>x<=1?90:x<=1.5?75:x<=2?55:x<=3?30:10;
  I.extension={long:s<-.5?(s<-1.5?30:50):band(s),short:s>.5?(s>1.5?30:50):band(-s),text:T.extension(s),stretch:s};}
 // room: R:R from the entry to the first structure level in the trade's direction
 {const sc=pl=>pl.open?85:pl.rr>=3?100:pl.rr>=2?80:pl.rr>=MIN_RR?65:pl.rr>=1?35:10,txt=pl=>pl.open?(pl.direction==='long'?T.roomOpen:T.roomOpenShort):T.room(pl.rr,pl.targetName,pct((pl.target/pl.entry-1)*100));
  I.room={long:sc(plans.long),short:sc(plans.short),text:{long:txt(plans.long),short:txt(plans.short)}};}
 // contraction before the move (VCP / flag); it matters for a long breakout only
 {I.tight=fin(d.contraction)?{long:d.contraction<.6?95:d.contraction<.75?85:d.contraction<.9?70:d.contraction<1.1?55:d.contraction<1.3?40:25,short:null,text:T.tight(d.contraction)}:{long:null,short:null,text:T.none};}
 return I;
}
const weighted=(I,W,side)=>{const keys=Object.keys(W).filter(k=>W[k]>0&&fin(I[k]?.[side])),tw=keys.reduce((a,k)=>a+W[k],0);return {score:tw?clamp(keys.reduce((a,k)=>a+I[k][side]*W[k],0)/tw):null,used:tw};};
// the numbers behind the judgement, for the AI (and the "facts" list on screen)
export function factsOf({bars,tech,plans,levels,atr}){
 const c=bars.map(b=>b.close),e=c.length-1,p=c[e],tt=tech?.trendTemplate,v=tt?.values||{},yr=bars.slice(-252);
 const hi52=Math.max(...yr.map(b=>b.high)),lo52=Math.min(...yr.map(b=>b.low)),m50=sma(c,50)[e],m150=sma(c,150)[e],s200=sma(c,200),m200=s200[e];
 const slope=k=>fin(s200[e])&&fin(s200[e-k])?+((s200[e]/s200[e-k]-1)*100).toFixed(2):null;
 return {bars:bars.length,yearBars:yr.length,price:p,high52:hi52,low52:lo52,fromHigh52:+((p/hi52-1)*100).toFixed(2),fromLow52:+((p/lo52-1)*100).toFixed(2),
  sma50:r2(m50),sma150:r2(m150),sma200:r2(m200),sma200Slope1m:slope(21),sma200Slope5m:slope(105),ema20:r2(plans.long.ema20),atr:r2(atr),atrPct:+(atr/p*100).toFixed(2),stretchAtr:+plans.long.stretch.toFixed(2),rsi:tech?.details?.rsi??null,
  trendTemplate:tt?.available?tt.checks.map(x=>({name:x.name,ok:x.ok})):null,trendValues:v,
  supports:levels.filter(l=>l.price<p).sort((a,b)=>b.price-a.price).slice(0,3),resistances:levels.filter(l=>l.price>p).sort((a,b)=>a.price-b.price).slice(0,3)};
}
// Stage analysis (Weinstein's four stages, which Minervini's SEPA buys only in stage 2).
// 3.3.22: read with the same rules as the 스테이지 단계 박스 chart indicator (stage-rules.mjs), so the card and the chart agree.
// Price only, so it works for a coin too; SEPA itself (earnings) cannot be measured for a coin.
const STAGE_TEXT={
 ko:{name:{1:'1단계 · 바닥 다지기',2:'2단계 · 상승기',3:'3단계 · 천장권',4:'4단계 · 하락기'},
  text:{1:'30주(150일) 이평이 더 내려가지 않고 가격이 그 언저리에서 바닥을 다집니다. 바닥 고점을 넘어서면 2단계로 봅니다. 아직 사지 않는 단계입니다.',2:'가격이 오르는 30주 이평 위에 있습니다. 와인스타인·미너비니가 사는 유일한 단계입니다.',
   3:'오르던 가격이 30주 이평 근처로 내려와 천장을 다집니다. 새로 사지 않고 수익을 지킬 단계입니다.',4:'가격이 30주 이평 아래로 내려갔고 이평이 내려가거나 천장 저점을 깼습니다. 사지 않는 단계입니다.'},
  held:(w,fresh)=>fresh?'새로 시작한 단계':w+'주째',ma:{up:'30주 이평 상승',flat:'30주 이평 횡보',down:'30주 이평 하락'},basis:'차트의 스테이지 단계 박스와 같은 기준 (일봉, 30주 = 150일 이평)',short:n=>`일봉이 ${n}개뿐이라 단계를 아직 정할 수 없습니다`,
  label:'스테이지 · 일봉',coinLabel:'스테이지 · 일봉',trail:'최근 6개월 단계 흐름',coinNote:'코인은 실적이 없어 SEPA 자체는 측정할 수 없습니다. 가격 추세로 본 단계만 참고하세요.',
  coinLimit:n=>`${n} 관점의 실적 조건(분기 EPS·매출 성장 등)은 코인에 실적이 없어 측정할 수 없습니다. 추세·단계·상대강도·비트코인 시장만으로 본 판정이라 주식보다 근거가 적습니다.`,
  gateStage:n=>`미너비니는 2단계에서만 삽니다 (지금 ${n}단계)`,
  strictLabel:'스테이지 · 와인스타인 원론',strictBasis:'와인스타인 원론 기준: 주봉 종가, 30주 이평과 4주 기울기, 2단계 돌파는 거래량 2배 이상과 Mansfield RS 0 이상(지수 대비 52주)',
  rs:v=>'RS '+(v>0?'+':'')+Math.round(v),rsNone:'RS 계산 불가 (지수 자료 부족)',confirmed:'거래량·RS 확인 돌파',unconfirmed:'거래량 미확인 (이평 상승으로 진입)',pending:n=>`이번 주 종가 기준 ${n}단계 예정`},
 en:{name:{1:'Stage 1 · basing',2:'Stage 2 · advancing',3:'Stage 3 · topping',4:'Stage 4 · declining'},
  text:{1:'The 30-week (150-day) line has stopped falling and price is basing around it. A close over the base high starts stage 2; not a buy yet.',2:'Price is above a rising 30-week line. The only stage Weinstein and Minervini buy.',
   3:'The advance has slipped back to the 30-week line and is topping. Do not add; protect gains.',4:'Price is under the 30-week line, and the line is falling or the top low has broken. Not a buy.'},
  held:(w,fresh)=>fresh?'just started':w+' weeks in',ma:{up:'30-week line rising',flat:'30-week line flat',down:'30-week line falling'},basis:'Weinstein stage rules on daily bars (30 weeks = 150-day line)',short:n=>`Only ${n} daily bars, too few to read the stage`,
  label:'Stage · daily',coinLabel:'Stage · daily',trail:'Stage path, last 6 months',coinNote:'A coin has no earnings, so SEPA itself cannot be measured. The stage below is read from price only.',
  coinLimit:n=>`The ${n} earnings conditions (quarterly EPS, sales growth) cannot be measured for a coin. This verdict reads trend, stage, relative strength and the Bitcoin market only, so it rests on less evidence than for a stock.`,
  gateStage:n=>`Minervini buys only in stage 2 (now stage ${n})`,
  strictLabel:'Stage · Weinstein strict',strictBasis:'Weinstein strict: weekly closes, 30-week line and its 4-week slope, a stage 2 breakout needs 2x volume and Mansfield RS over 0 (52 weeks against the index)',
  rs:v=>'RS '+(v>0?'+':'')+Math.round(v),rsNone:'RS not available (too little index data)',confirmed:'breakout confirmed by volume and RS',unconfirmed:'volume not confirmed (entered as the line turned up)',pending:n=>`this week's close points to stage ${n}`}};
export const stageWords=()=>STAGE_TEXT[language==='en'?'en':'ko'];
// 3.3.25: opt.rule 'strict' reads Weinstein's book rules (stage-rules.mjs strict mode) with opt.index (the market index's daily bars) for RS
export function stageOf(bars,coin=false,opt={}){
 const strict=opt.rule==='strict',list=bars||[],S=stageWords(),run=stageRun(list,5,strict?{mode:'strict'}:{},strict?opt.index:null),last=run.last;
 if(!last||!last.stage)return null;   // fewer than about 170 daily bars: no card, as before
 const n=last.stage,days=last.held+1,weeks=Math.floor(days/5),trend=last.rising?S.ma.up:last.falling?S.ma.down:S.ma.flat;
 const trail=run.bars.slice(-130).map(b=>b.stage);
 return {n,trail,trailLabel:S.trail,name:S.name[n],text:S.text[n],note:S.held(weeks,days<5)+' · '+trend+(strict?' · '+(last.mrs==null?S.rsNone:S.rs(last.mrs))+(n===2?' · '+(last.confirmed?S.confirmed:S.unconfirmed):'')+(last.pending&&last.pending!==n?' · '+S.pending(last.pending):''):''),approx:strict?S.strictBasis:S.basis,label:strict?S.strictLabel:coin?S.coinLabel:S.label,coin,coinNote:coin?S.coinNote:''};
}
// the whole judgement. bars: daily bars (oldest first), tech: setup-engine evaluate(), sepa: sepaVerdict(), rs: {rsVsBenchmark63, rsVsBenchmark252},
// market: {name, result} of the Market Compass snapshot, plus {index, indexName, indexAsOf} when the index-only reading replaces a stale one
export function judge({bars,tech,sepa,rs,market,lens='balanced',symbol='',weekly=null}){
 const crypto=isCrypto(symbol),btc=/^(BTCUSDT|KRW-BTC)$/.test(symbol);
 const T=judgeText();if(!Array.isArray(bars)||bars.length<60||!tech?.ok)return {ok:false,reason:tech?.reason||T.none};
 const kr=/^\d/.test(symbol),W=crypto?cryptoWeights(WEIGHTS[lens]||WEIGHTS.balanced,btc?['earnings','rs']:['earnings']):WEIGHTS[lens]||WEIGHTS.balanced,atr=atrOf(bars)||bars.at(-1).close*.02,levels=structureLevels(bars,tech,atr);
 const plans={long:planOf({bars,tech,lens,direction:'long',levels,kr}),short:planOf({bars,tech,lens,direction:'short',levels,kr})};
 const st=stageOf(bars,crypto);
 const D=directionItems({bars,tech,sepa,rs,market});if(crypto){D.earnings={long:null,short:null,text:T.earnCrypto};if(btc)D.rs={long:null,short:null,text:T.rsBtc};else if(D.rs.long!=null)D.rs.text=D.rs.text.replace(T.rs(''),T.rsCoin(''));
  // the Minervini trend template is a stock (SEPA) rule: a coin's trend item is the moving-average alignment instead
  {const s=tech?.components?.trend?.score;D.trend=fin(s)?{long:s,short:100-s,text:T.trendCoin}:{long:null,short:null,text:T.none};}if(D.market.level)D.market.text=T.marketBtc(T.mlevel[D.market.level],market?.indexAsOf||'');}
 const E=entryItems({tech,plans});
 const dir={long:weighted(D,W.direction,'long'),short:weighted(D,W.direction,'short')},ent={long:weighted(E,W.entry,'long'),short:weighted(E,W.entry,'short')};
 const side=(dir.long.score??0)>=(dir.short.score??0)?'long':'short',ds=dir[side].score??0,plan=plans[side];
 // rules that block an entry on each side
 const code=E.setup.code,lv=D.market.level,gates={long:[],short:[]};
 if(code==='overheated')gates.long.push(T.gate.overheated);
 if(code==='breakdown'||code==='downtrend')gates.long.push(T.gate.brokenTrend);
 if(lv==='bear')gates.long.push(T.gate.bear);
 if(lens==='minervini'&&D.trend.passed!=null&&D.trend.passed<D.trend.total)gates.long.push(T.gate.ttFail);
 if(lens==='oneil'&&lv&&lv!=='bull')gates.long.push(T.gate.oneilM);
 if(crypto&&lens==='minervini'&&st&&st.n!==2)gates.long.push(stageWords().gateStage(st.n));
 if(lens==='qulla'&&D.market.trend==='down')gates.long.push(T.gate.qullaIndex);
 // 3.2.87: 와인스타인 = the weekly stage (weekly-stage.mjs): long only in stage 2, short only in stage 4
 if(lens==='weinstein'){const ws=weekly?.last;if(!ws){gates.long.push(T.gate.weinNone);gates.short.push(T.gate.weinNone);}else{if(ws.stage!==2)gates.long.push(T.gate.weinNot2(ws.stage));if(ws.stage!==4)gates.short.push(T.gate.weinNot4(ws.stage));}}
 if(lens==='qulla'&&fin(D.momentum.m3)&&D.momentum.m3<25)gates.long.push(T.gate.qullaMove);
 if(lv==='bull')gates.short.push(T.gate.bullShort);
 if(fin(D.rs.avg)&&D.rs.avg>5)gates.short.push(T.gate.rsShort);
 if(plans.long.stretch>CHASE_LONG)gates.long.push(T.gate.chaseLong(plans.long.stretch));
 if(plans.short.stretch<CHASE_SHORT)gates.short.push(T.gate.chaseShort(plans.short.stretch));
 for(const s of ['long','short']){const pl=plans[s];if(!pl.open&&pl.rr<MIN_RR)gates[s].push(T.gate.lowRoom(pl.rr,pl.targetName,priceText(pl.target,kr)));if(pl.lossPct>pl.cap)gates[s].push(T.gate.wideStop(pl.lossPct,pl.cap));}
 // 종합 also asks the three styles: an entry needs a majority on the same side and at least one of them ready now
 let votes=null;
 if(lens==='balanced'){
  const lean=side==='long'?1:-1;votes=['minervini','oneil','qulla'].map(l=>{const v=judge({bars,tech,sepa,rs,market,lens:l,symbol});return v.ok?{lens:l,name:v.lensName,label:T.vote(v.stageText,v.ready),same:Math.sign(v.stage)===lean,ready:v.ready&&v.side===side}:null;}).filter(Boolean);
  if(votes.length>=2){const same=votes.filter(v=>v.same).length;if(same*2<=votes.length)gates[side].push(T.gate.split(same,votes.length));else if(!votes.some(v=>v.ready))gates[side].push(T.gate.noneReady);}
 }
 // confidence: data coverage, agreement of the direction items, history length, market freshness and missing earnings
 const keys=Object.keys(W.direction).filter(k=>W.direction[k]>0),have=keys.filter(k=>fin(D[k]?.[side])),wsum=ks=>ks.reduce((a,k)=>a+W.direction[k],0);
 const cov=wsum(have)/100,agree=have.length?wsum(have.filter(k=>D[k][side]>=55))/wsum(have):0,warnings=[];
 let f=bars.length>=252?1:bars.length>=200?.85:.65;if(bars.length<252)warnings.push(T.warn.fewBars(bars.length));
 const stale=D.market.stale>4;if(stale){f*=.85;warnings.push(T.warn.staleMarket(D.market.stale));}
 const ew=W.direction.earnings;if(ew>0&&D.earnings.long==null){f*=1-ew/100;warnings.push(T.warn.noEarnings(ew));}
 if(kr&&side==='short')warnings.push(T.warn.krShort);
 if(crypto)warnings.push(T.warn.crypto);
 if(crypto&&(lens==='minervini'||lens==='oneil'))warnings.unshift(stageWords().coinLimit(T.lens[lens]));

 for(const n of plan.notes)warnings.push(n);
 const confidence=clamp((cov*.4+agree*.6)*f*100);
 // stage: the gap between the long and short direction scores, one step weaker when the confidence is low
 const gap=(dir.long.score??0)-(dir.short.score??0),mag=Math.abs(gap)>=40?3:Math.abs(gap)>=20?2:Math.abs(gap)>=8?1:0,stage=Math.sign(gap)*Math.max(0,mag-(confidence<50&&mag?1:0)),stageText=T.stage[String(stage)];
 // action: enter only when the stage leans, the entry fits now and the market data is fresh; everything else is 'stand aside' with what to wait for
 const es=ent[side].score??0,whyWatch=[];
 if(!stage)whyWatch.push(mag?T.why.lowConf:T.why.small);
 if(stale)whyWatch.push(T.why.stale);
 if(stage){if(plan.waiting)whyWatch.push(T.why.waiting);else if(es<60)whyWatch.push(T.why.entry);if(gates[side].length)whyWatch.push(T.why.gates);}
 const ready=!!stage&&!stale&&!plan.waiting&&es>=60&&!gates[side].length,action=ready?'enter':'watch';
 const decision=ready?side:stage?side+'Wait':'neutral',krShort=kr&&side==='short';
 const decisionText=ready?(side==='long'?T.act.enterLong(stageText):krShort?T.act.enterShortKr(stageText):T.act.enterShort(stageText)):T.act.watch(stageText);
 const say=ready?(side==='long'?T.say2.enterLong:krShort?T.say2.enterShortKr:T.say2.enterShort):stage?T.say2.watchLean(stageText.replace(/^(강한|약한) /,'').replace(/^(Strong|Weak) /,'').toLowerCase()):T.say2.watchNeutral;
 // what to wait for, in one line
 const W2=T.watchFor,pt=v=>priceText(v,kr)+(kr?W2.won:''),px=bars.at(-1).close,near=dn=>levels.filter(l=>dn>0?l.price>px:l.price<px).sort((a,b)=>dn*(a.price-b.price))[0];
 let watchFor=null;
 if(!ready){
  const u=near(1),d=near(-1);
  if(stale)watchFor=W2.fresh;
  else if(!stage)watchFor=u&&d?W2.both(W2.up(pt(u.price)),W2.down(pt(d.price)),W2.act('short',kr)):u?W2.line([W2.up(pt(u.price))],W2.act('long',kr)):d?W2.line([W2.down(pt(d.price))],W2.act('short',kr)):null;
  else if(!plan.waiting&&!plan.open&&plan.rr<MIN_RR)watchFor=W2.room(pt(plan.target));
  else{const L=side==='long',key=Object.entries(T.plan).find(([k,v])=>v===plan.how)?.[0],c=[];
   if(key==='pullback'||key==='bounce'||key==='reclaim'||key==='lose')c.push(W2[key](pt(plan.entry)));
   else if(key==='trigger'||key==='triggerShort')c.push((L?W2.up:W2.down)(pt(plan.entry)));
   const lv2=L?u:d;if(lv2&&!(key==='trigger'||key==='triggerShort'))c.push((L?W2.up:W2.down)(pt(lv2.price)));
   watchFor=c.length?W2.line(c,W2.act(side,kr)):null;}
 }

 const list=(I,Wg,group)=>Object.keys(Wg).map(k=>({key:k,group,name:T.item[k],weight:Wg[k],long:I[k].long,short:I[k].short,score:I[k][side],text:typeof I[k].text==='object'?I[k].text[side]:I[k].text}));
 return {ok:true,kr,lens,lensName:T.lens[lens],lensHint:T.lensHint[lens],votes,votesText:votes?.length?T.votes(votes.map(v=>v.name+' '+v.label).join(' / ')):'',decision,decisionText,say,side,ready,action,stage,stageText,watchFor,whyWatch,gap,
  direction:{long:dir.long.score,short:dir.short.score},entry:{long:ent.long.score,short:ent.short.score},score:ds,entryScore:es,
  long:dir.long.score,short:dir.short.score,confidence,confidenceText:confidence>=70?T.conf.high:confidence>=50?T.conf.mid:T.conf.low,confidenceWhy:T.confWhy(Math.round(cov*100),Math.round(agree*100)),
  gates:gates[side],warnings,plan:stage?plan:null,plans,sepaStage:st,price:bars.at(-1).close,time:bars.at(-1).time,bars:bars.length,
  facts:factsOf({bars,tech,plans,levels,atr}),groups:T.group,
  items:[...list(D,W.direction,'direction'),...list(E,W.entry,'entry')]};
}
// the short version on top of the 판정 tab and in the floating summary: the conclusion, the three reasons that weigh most, what to do now
export function summaryOf(r){
 if(!r?.ok)return null;const T=judgeText();
 const lean=r.stage?Math.sign(r.stage):r.side==='long'?1:-1,reasons=[];
 // a blocking rule matters most when the answer is 'wait'; then the direction items that pull hardest toward the side the stage leans to
 if(!r.ready&&r.gates.length)reasons.push(T.reason.gate(r.gates[0]));
 const pull=r.items.filter(it=>it.group==='direction'&&it.weight&&it.long!=null&&it.short!=null).map(it=>({it,v:it.weight*(it.long-it.short)*lean})).sort((a,b)=>b.v-a.v);
 for(const {it}of pull){if(reasons.length>=3)break;const text=it.text||'';reasons.push(T.reason.item(it.name,text));}
 if(reasons.length<3&&r.ready&&r.gates.length)reasons.push(T.reason.gate(r.gates[0]));
 const p=r.plan,pt=v=>p?priceText(v,r.kr):'';
 const todo=r.ready&&p?(p.direction==='long'?T.todo.enterLong:r.kr?T.todo.enterShortKr:T.todo.enterShort)(pt(p.entry),pt(p.stop),pt(p.target)):r.watchFor?T.todo.wait(r.watchFor):T.todo.none;
 return {line:r.decisionText,say:r.say,stage:r.stage,reasons:reasons.slice(0,3),todo};
}
