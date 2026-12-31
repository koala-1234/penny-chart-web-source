import {companyBasis} from './company-basis.mjs';
import {language,t as l10n} from './i18n.mjs';
import {evaluate} from './setup-engine.mjs';
import {load,engineOptions} from './setup-config.mjs';
import {lookupSymbol} from './universe.mjs';
import {TossDataFeed,call} from './toss-feed.mjs';
import {verdictPlain,plainReason} from './verdict-explain.mjs';
import {sepaVerdict,sepaText,marketStateFor} from './sepa-verdict.mjs';
import {ensureKrMarket,krMarketBusy,krPackId} from './kr-market.mjs';
import {SNAPSHOT_PREFIX,saveMarketSnapshot} from './market-snapshot.mjs';
import {loadMarketData,marketToday,KR_COMPASS,isKrUniverse} from './market-data.mjs';
import {analyzeMarket,regimeSettings} from './market-regime.mjs';
import {getDrawingTool,sanitizeDrawing} from './vendor/openalgo-charts.draw.mjs';
import {judge,judgeText,LENSES,indexMarket,priceText,summaryOf} from './judge-engine.mjs';
import {VP_ID,profileOf} from './volume-profile.mjs';
import {isCrypto,stageOf} from './judge-engine.mjs';
import {weeklyStageOf} from './weekly-stage-view.mjs';
import {loadView,viewPanel,viewText,semiGauge,roseGauge,CARD_BLOCKS,VIEW_CSS} from './judge-view.mjs';
import {renderSctr} from './sctr-readout.mjs';
import {renderSeasonality} from './seasonality-view.mjs';
// 판정 tab > the conclusion: one block that collects what the app already knows about the active chart (Market Compass, SEPA, the technical
// verdict), scores it with judge-engine.mjs, draws the long/short position box and hands the whole bundle to an AI site.
// The AI site gets the bundle through the clipboard: the site opens in the user's own browser and the user pastes it (Ctrl+V).
// The chart picture is an optional second paste: chat sites take either the text or the picture from one paste, so it is a separate copy.
// Nothing is typed into the site and no account data is touched.
const TEXT={
 ko:{chat:'대화',judge:'종합판단',lens:'관점',refresh:'판정',run:'판정',master:{balanced:'종합',minervini:'미너비니',oneil:'오닐',qulla:'퀄라매기',weinstein:'와인스타인'},method:{balanced:'세 대가 공통',minervini:'SEPA',oneil:'CAN SLIM',qulla:'돌파 매매',weinstein:'단계 분석'},pickMaster:'누구 방식으로 볼까요',stageShort:['바닥','상승','천장','하락'],loading:'자료를 모으는 중입니다…',noChart:'차트를 먼저 여세요.',excluded:'지수·매크로 차트는 사고팔 대상이 아니라 종합판단을 하지 않습니다.',btcMarket:'비트코인',coinNo:'(코인 제외)',stockOnly:n=>`${n} 관점은 실적·주식 상대강도 같은 주식 기준이 중심이라 코인에는 쓰지 않습니다. 종합 관점으로 판정했습니다.`,
  noBars:'일봉을 불러오지 못했습니다. 일봉 차트를 한 번 열어 주세요.',dirScore:'방향',entryScore:'진입 적합',confidence:'판단 신뢰도',longShort:(l,s)=>`롱 ${l} · 숏 ${s}`,ready:'지금 진입 가능',notReady:'지금은 대기',
  weight:w=>`비중 ${w}`,off:'이 관점은 안 봄',gates:'진입을 막는 이유',warnings:'신뢰도를 낮춘 이유 · 주의',plan:'진입 계획',planWait:'진입 계획 (대기: 아래 진입가에 닿을 때)',stage:'단계',waitFor:'기다릴 것',whyWatch:'관망인 이유',planRef:'참고 계획 (관망 중: 진입 전)',
  entry:'진입',stop:'손절',target:'1차 목표',target2:'2차 목표',rr:'손익비 (1차)',draw:'차트에 롱숏 박스 그리기',drawWait:'대기 박스 그리기 (아직 진입 전)',clear:'박스 지우기',drawn:'차트에 박스를 그렸습니다. 박스를 끌어 가격을 바꿀 수 있습니다.',drawnWait:'대기 박스를 흐리게 그렸습니다. 진입가에 닿기 전까지는 참고용입니다.',cleared:'종합판단 박스를 지웠습니다.',noPlan:'방향이 뚜렷하지 않아 진입 계획이 없습니다 (관망).',
  facts:'계산한 핵심 숫자',high52:'52주 고점',low52:'52주 저점',ma:'50 · 150 · 200일선',slope:'200일선 기울기 (1개월 · 5개월)',atr:'ATR (하루 평균 변동폭)',supports:'아래 지지선',resistances:'위 저항선',tt:'추세 템플릿 조건',
  send:'AI 사이트로 보내기',site:'AI 사이트',withImage:'차트 이미지도 보내기 (2단계)',copied:s=>`자료를 복사했고 ${s}를 열었습니다. 입력창에 Ctrl+V로 붙여넣으세요.`,copiedImg:s=>`1단계: 자료를 복사했고 ${s}를 열었습니다. 입력창에 Ctrl+V로 붙여넣은 뒤, 아래 '2단계' 버튼을 누르고 한 번 더 Ctrl+V 하세요.`,
  step2:'2단계: 차트 이미지 복사',imgCopied:'차트 이미지(롱숏 박스 포함)를 복사했습니다. 같은 입력창에 Ctrl+V로 한 번 더 붙여넣고 보내세요.',imgFail:'차트 이미지를 복사하지 못했습니다: ',copyFail:'클립보드 복사에 실패했습니다. Penny Chart 창을 한 번 클릭한 뒤 다시 누르세요.',openFail:'사이트를 열지 못했습니다: ',
  askApp:'앱 AI(CLI)에게 묻기',sendHint:'숫자·계산 결과·일봉 260개가 클립보드로 복사되고, 고른 사이트가 기본 브라우저에서 열립니다. 로그인은 그 사이트에서 직접 하세요. 이미지는 사이트가 글과 그림 중 하나만 받는 경우가 많아 따로 한 번 더 붙여넣습니다.',
  disclaimer:'앱에 있는 자료로 계산한 참고 점수입니다. 투자 조언이 아니며, 매매 결정과 책임은 본인에게 있습니다.',asOf:'기준',barsUsed:'개 일봉으로 계산',top3:'가장 크게 본 이유',todo:'지금 할 일',more:'자세히 (항목 점수 · 주의 · 근거)',marks:'차트에 주요 지점 그리기',unmark:'그린 것 지우기',marked:n=>`차트에 ${n}개를 그렸습니다 (지지·저항, 52주 고저, 매물대). '그린 것 지우기'로 한 번에 지웁니다.`,unmarked:'판정이 그린 것을 지웠습니다.',
  sup:'지지',res:'저항',hi52:'52주 고점',lo52:'52주 저점',aiLine:'AI',
  aiTitle:'AI 보완',aiHint:'위 판정은 앱 자료로 바로 낸 1차 판정입니다. AI에게 같은 자료를 보내 한 번 더 검토받을 수 있습니다.',aiRun:'앱 AI로 보완 받기',aiRunning:e=>`${e}가 검토하는 중입니다…`,aiStop:'멈추기',aiNoCli:'앱에 연결된 AI(CLI)가 없습니다. 아래에서 AI 사이트로 보내고, 받은 답을 붙여 넣으세요.',
  aiPaste:'사이트에서 받은 답 붙여넣기',aiPasteSave:'답 저장',aiPasteHint:'AI 사이트의 답을 그대로 붙여 넣으면 이 종목 판정 아래에 보관하고, 앱 판정과 다른 점을 표시합니다.',aiSaved:'답을 저장했습니다.',aiFail:'AI 실행에 실패했습니다: ',
  aiFrom:(src,at)=>`${src} · ${at}`,aiApp:'앱 AI',aiSite:'AI 사이트',agree:{yes:'AI도 동의',part:'AI는 일부만 동의',no:'AI는 다르게 봄',none:'AI 의견 (요약 블록 없음)'},cmp:['','앱 판정','AI'],cmpRows:{line:'결론',entry:'진입',stop:'손절',target:'목표'},aiLines:n=>`AI가 제안한 선 ${n}개를 차트에 그렸습니다.`,aiClear:'답 지우기',aiDraw:n=>`AI가 말한 선 ${n}개 그리기`,aiEntry:'진입',aiEntryHint:(e,s,t)=>`AI가 말한 진입 ${e} · 손절 ${s} · 목표 ${t}를 박스로 그립니다`,aiNoEntry:'AI가 진입·손절 가격을 주지 않아(관망 등) 진입 박스를 그릴 수 없습니다.',aiEntryDone:e=>`AI 진입 박스를 그렸습니다 (진입 ${e}).`,imgSent:'차트 이미지 함께 보냄',imgFailed:'차트 이미지 캡처 실패',withImageApp:'차트 이미지도 함께 보내기',finLoading:'실적·상대강도 자료를 불러오는 중입니다. 도착하면 다시 계산합니다…',
  mkStale:(n,name)=>`시장 판정(${name})이 ${n}일 묵은 자료입니다.`,mkRunTitle:(n,name)=>`${name} 시장 자료를 새로 받는 중${n!=null?` (${n}일 전 자료)`:''}`,mkRun:j=>`${j.phase==='update'?`${j.updated||0}${j.size?'/'+j.size:''}종목 · `:''}끝나면 판정을 자동으로 다시 계산합니다.`,mkIndex:'그동안 시장 항목은 지수만 보고 판정합니다.',mkFail:e=>`다시 받기에 실패했습니다 (${e}). 나침반에서 '갱신'을 눌러 주세요. 시장 항목은 지수만으로 본 임시 판정입니다.`,mkDone:'시장 자료를 새로 받아 다시 계산했습니다.'},
 en:{chat:'Chat',judge:'Overall',lens:'Style',refresh:'Judge',run:'Judge',master:{balanced:'Balanced',minervini:'Minervini',oneil:"O'Neil",qulla:'Qullamaggie',weinstein:'Weinstein'},method:{balanced:'All three',minervini:'SEPA',oneil:'CAN SLIM',qulla:'Breakouts',weinstein:'Stage analysis'},pickMaster:'Whose method',stageShort:['Base','Advance','Top','Decline'],loading:'Collecting data…',noChart:'Open a chart first.',excluded:'Index and macro charts are not something to buy or sell, so they are not judged.',btcMarket:'Bitcoin',coinNo:'(not for crypto)',stockOnly:n=>`The ${n} style rests on stock criteria such as earnings and stock relative strength, so it is not used for crypto. Judged with the balanced style.`,
  noBars:'Could not load daily bars. Open a daily chart once.',dirScore:'Direction',entryScore:'Entry fit',confidence:'Confidence',longShort:(l,s)=>`long ${l} · short ${s}`,ready:'entry now',notReady:'wait',
  weight:w=>`weight ${w}`,off:'ignored by this style',gates:'What blocks an entry',warnings:'Why confidence is lower · cautions',plan:'Entry plan',planWait:'Entry plan (waiting: when price reaches the entry)',stage:'Stage',waitFor:'Wait for',whyWatch:'Why stand aside',planRef:'Reference plan (standing aside: not entered)',
  entry:'Entry',stop:'Stop',target:'Target 1',target2:'Target 2',rr:'R:R (target 1)',draw:'Draw the long/short box',drawWait:'Draw a waiting box (not entered yet)',clear:'Remove box',drawn:'Box drawn on the chart. Drag it to change the prices.',drawnWait:'Drew a faded waiting box. It is a reference until price reaches the entry.',cleared:'Removed the box.',noPlan:'No clear direction, no entry plan (stand aside).',
  facts:'Key computed numbers',high52:'52-week high',low52:'52-week low',ma:'50 · 150 · 200-day MA',slope:'200-day slope (1m · 5m)',atr:'ATR (average daily range)',supports:'Supports below',resistances:'Resistances above',tt:'Trend template conditions',
  send:'Send to AI site',site:'AI site',withImage:'Also send the chart image (step 2)',copied:s=>`Copied the data and opened ${s}. Paste it with Ctrl+V.`,copiedImg:s=>`Step 1: copied the data and opened ${s}. Paste with Ctrl+V, then press 'Step 2' below and paste once more.`,
  step2:'Step 2: copy the chart image',imgCopied:'Copied the chart image (with the box). Paste it into the same box with Ctrl+V and send.',imgFail:'Could not copy the chart image: ',copyFail:'Copy to the clipboard failed. Click the Penny Chart window once and try again.',openFail:'Could not open the site: ',
  askApp:'Ask the app AI (CLI)',sendHint:'Numbers, results and 260 daily bars go to the clipboard and the site opens in your default browser. Sign in on the site yourself. The image is a second paste because sites often take only the text or only the picture.',
  disclaimer:'A reference score computed from the data in the app. Not investment advice; the decision and its risk are yours.',asOf:'as of',barsUsed:' daily bars used',top3:'What weighs most',todo:'What to do now',more:'Details (item scores · cautions · evidence)',marks:'Draw key levels on the chart',unmark:'Remove what was drawn',marked:n=>`Drew ${n} items (support/resistance, 52-week high/low, volume profile). Remove clears them at once.`,unmarked:'Removed what the verdict drew.',
  sup:'Support',res:'Resistance',hi52:'52w high',lo52:'52w low',aiLine:'AI',
  aiTitle:'AI review',aiHint:'The verdict above is the first reading from the app data. You can send the same data to an AI for a second look.',aiRun:'Review with the app AI',aiRunning:e=>`${e} is reviewing…`,aiStop:'Stop',aiNoCli:'No AI (CLI) is connected to the app. Send to an AI site below and paste its answer.',
  aiPaste:'Paste the answer from the site',aiPasteSave:'Save answer',aiPasteHint:'Paste the answer from the AI site as is: it is kept under this verdict and the differences from the app are marked.',aiSaved:'Answer saved.',aiFail:'AI run failed: ',
  aiFrom:(src,at)=>`${src} · ${at}`,aiApp:'App AI',aiSite:'AI site',agree:{yes:'AI agrees',part:'AI partly agrees',no:'AI disagrees',none:'AI opinion (no summary block)'},cmp:['','App','AI'],cmpRows:{line:'Decision',entry:'Entry',stop:'Stop',target:'Target'},aiLines:n=>`Drew ${n} lines the AI suggested.`,aiClear:'Clear answer',aiDraw:n=>`Draw the ${n} AI lines`,aiEntry:'Entry',aiEntryHint:(e,s,t)=>`Draws the AI's entry ${e} · stop ${s} · target ${t} as a box`,aiNoEntry:'The AI gave no entry and stop (e.g. stand aside), so there is no entry box to draw.',aiEntryDone:e=>`Drew the AI entry box (entry ${e}).`,imgSent:'chart image sent',imgFailed:'chart image capture failed',withImageApp:'Also send the chart image',finLoading:'Loading earnings and relative strength; recalculating when they arrive…',
  mkStale:(n,name)=>`The market state (${name}) is ${n} days old.`,mkRunTitle:(n,name)=>`Updating ${name} market data${n!=null?` (${n} days old)`:''}`,mkRun:j=>`${j.phase==='update'?`${j.updated||0}${j.size?'/'+j.size:''} symbols · `:''}The verdict is recalculated when it finishes.`,mkIndex:'Until then the market item reads the index only.',mkFail:e=>`Refresh failed (${e}). Press refresh in Market Compass. The market item is an index-only reading.`,mkDone:'Market data refreshed and recalculated.'},
};
const P=()=>TEXT[language==='en'?'en':'ko'];
// 3.3.15 판정 tab: the 1-10 direction cells, the price ladder and the 근거 tiles and summary
const V2={ko:{short:'숏',aside:'관망',long:'롱',grounds:'근거',strong:'유리',weak:'불리',missing:'자료 없음',legend:'← 불리 · 50 · 유리 →',facts:'가격·조건 (핵심 숫자 · 지지·저항 · 추세 템플릿)',stock:'종목',spot:'자리 (기술)',now:'현재가',away:'남음',level:{up:'강함',mid:'보통',down:'약함',none:'자료 없음'}},
 en:{short:'Short',aside:'Aside',long:'Long',grounds:'Evidence',strong:'For',weak:'Against',missing:'No data',legend:'← against · 50 · for →',facts:'Prices and conditions (key numbers · levels · trend template)',stock:'Stock',spot:'Spot (technical)',now:'Price',away:'away',level:{up:'strong',mid:'neutral',down:'weak',none:'no data'}}};
const VT=()=>V2[language==='en'?'en':'ko'];
// AI 보완 subject line and history (3.3.15)
const AH={ko:{daily:'일봉',basis:d=>d+' 봉 기준',ran:'실행',title:n=>'지난 AI 결과 ('+n+')',all:'모든 종목 보기',empty:'저장된 AI 결과가 없습니다.',failed:'실패',del:'삭제',
  other:(now,was)=>'지금 차트는 '+now+'입니다. 이 판정과 AI 보완은 '+was+' 기준이라 AI 결과를 숨겼습니다. 판정을 다시 누르면 '+now+'로 바뀝니다. 지난 결과는 아래 목록에서 볼 수 있습니다.',
  readonly:'지금 판정 중인 종목의 결과가 아니라서 차트에 그리기는 꺼져 있습니다.'},
 en:{daily:'Daily',basis:d=>'bar of '+d,ran:'Ran',title:n=>'Past AI results ('+n+')',all:'Show all symbols',empty:'No saved AI results yet.',failed:'Failed',del:'Delete',
  other:(now,was)=>'The chart now shows '+now+'. This verdict and its AI review are for '+was+', so the AI result is hidden. Run the verdict again to switch to '+now+'. Past results are in the list below.',
  readonly:'This result is not for the symbol being judged, so drawing on the chart is off.'}};
const HT=()=>AH[language==='en'?'en':'ko'];
const ROSE={ko:{dir:'방향 점수',dirQ:'오를 쪽인가 내릴 쪽인가 (어느 쪽을 볼지)',entry:'진입 점수',entryQ:'지금 들어가기 좋은 자리·가격인가 (언제 들어갈지)',side:{long:'롱 기준',short:'숏 기준'},none:'자료 없음',pts:'점',off:'이 관점에서 안 보는 항목: ',hint:'조각 폭 = 비중 · 길이 = 점수 (안쪽 0 → 바깥 100, 원 하나 = 25점)',tip:(n,s,w)=>`${n}: ${s}점 · 비중 ${w}%`,weight:w=>`비중 ${w}%`},
 en:{dir:'Direction',dirQ:'is it headed up or down (which side)',entry:'Entry',entryQ:'is now a good spot and price to get in (when)',side:{long:'long side',short:'short side'},none:'no data',pts:'',off:'Not used by this style: ',hint:'Slice width = weight · length = score (center 0 to edge 100, one ring = 25)',tip:(n,s,w)=>`${n}: ${s} · weight ${w}%`,weight:w=>`weight ${w}%`}};
// 3.2.95: on the short side the ring shows short scores, so the names read the bearish way, the slices are red-family
// and the numbers carry a minus sign (숏 90점 = 롱 10점 → -90)
ROSE.ko.shortName={market:'시장 약세 (나침반)',trend:'하락 추세',momentum:'하락 탄력',rs:'상대 약세',earnings:'실적 약세',volume:'거래량 (매도)'};
ROSE.en.shortName={market:'Market weakness (compass)',trend:'Downtrend',momentum:'Downside momentum',rs:'Relative weakness',earnings:'Earnings weakness',volume:'Volume (selling)'};
ROSE.ko.tipShort=(n,s,l,w)=>`${n}: ${s}점 (롱 ${l}점) · 비중 ${w}%`;ROSE.en.tipShort=(n,s,l,w)=>`${n}: ${s} (long ${l}) · weight ${w}%`;
const RT=()=>ROSE[language==='en'?'en':'ko'];
// direction numbers carry the side: + long, - short (0 has no sign)
const signed=(v,side)=>v==null||!Number.isFinite(+v)?null:+v===0?'0':(side==='short'?'-':'+')+v;
const AIX={ko:{app:'앱에서 바로',appHint:'연결된 AI가 이 앱 안에서 검토합니다. 답은 아래에 바로 붙습니다.',site:'AI 사이트로',siteHint:'자료를 복사하고 사이트를 엽니다. 입력창에 Ctrl+V로 붙여 넣으세요.',engine:'AI',model:'모델',
  defModel:m=>m?`기본 (${m})`:'기본 모델',run:'보완 받기',copyOpen:'복사하고 열기',imgApp:'차트 이미지도 함께 보내기 (AI가 차트 그림을 직접 봅니다)',imgSite:'차트 이미지도 보내기 — 사이트가 열린 뒤 나오는 ‘2단계’ 버튼으로 이미지를 복사해 한 번 더 붙여 넣습니다'},
 en:{app:'In the app',appHint:'A connected AI reviews it inside the app; the answer appears below.',site:'On an AI site',siteHint:'Copies the data and opens the site; paste with Ctrl+V.',engine:'AI',model:'Model',
  defModel:m=>m?`Default (${m})`:'Default model',run:'Review',copyOpen:'Copy and open',imgApp:'Also send the chart image (the AI looks at the chart itself)',imgSite:'Also send the chart image: after the site opens, the ‘Step 2’ button copies it for a second paste'}};
const AX=()=>AIX[language==='en'?'en':'ko'];
// why each drawn mark is there: shown on the chart next to the line and listed in the 판정 tab
const MARKS={ko:{title:'차트에 그린 것 — 왜 그렸나',sup:'지지: 내려오면 받쳐 줄 가능성이 큰 가격',res:'저항: 올라가면 막힐 가능성이 큰 가격',hi52:'52주 고점: 1년 중 가장 높은 가격. 뚫고 올라가면 위에 물린 사람이 없어 강한 신호',lo52:'52주 저점: 1년 중 가장 낮은 가격. 깨지면 약한 신호',
  profile:'볼륨 프로파일(보이는 구간): 화면에 보이는 봉들의 가격대별 거래량. 오른쪽 가로 막대가 긴 가격일수록 많이 사고판 곳이라 지지·저항이 되기 쉽고, 노란 점선 POC는 가장 많이 거래된 가격입니다. 차트를 옮기거나 확대하면 다시 계산됩니다',va:'거래 70% 구간',ai:'AI가 제안한 선',
  kind:{swingLow:'최근 내려오다 꺾여 오른 바닥',swingHigh:'최근 오르다 꺾여 내린 꼭대기',node:'거래가 많이 몰린 가격(매물대)',high52:'52주 고점',low52:'52주 저점'},flip:{swingHigh:'예전 꼭대기인데 지금 가격이 그 위라 받쳐 줄 자리',swingLow:'예전 바닥인데 지금 가격이 그 아래라 막힐 자리'},touch:n=>`근거 ${n}개가 겹친 가격`},
 en:{title:'What was drawn and why',sup:'Support: a price likely to hold on the way down',res:'Resistance: a price likely to stop a rise',hi52:'52-week high: the highest price of the year. Above it nobody is stuck at a loss, a strong sign',lo52:'52-week low: the lowest price of the year. Below it is a weak sign',
  profile:'Volume profile (visible range): volume traded at each price over the bars on screen. Long bars are prices where many traded and tend to act as support or resistance; the dashed POC is the price with the most volume. It follows scrolling and zoom',va:'value area',ai:'Line suggested by the AI',
  kind:{swingLow:'a recent low where the price turned up',swingHigh:'a recent high where the price turned down',node:'a price where much volume traded',high52:'52-week high',low52:'52-week low'},flip:{swingHigh:'an old high the price is now above, so it may hold',swingLow:'an old low the price is now below, so it may stop a rise'},touch:n=>`${n} reasons meet here`}};
const MK=()=>MARKS[language==='en'?'en':'ko'];
// the indicators each style reads on a daily chart; the colors are fixed so the app can find its own lines again
// the moving averages go in as one 이동평균 묶음 (ma-bundle.mjs, ten lines): the style's lines on, the rest off; slot 10's color marks the style
const ribbon=(mas,tag)=>{const set={};for(let k=1;k<=10;k++){const m=mas[k-1];set['show'+k]=!!m;if(m){set['type'+k]=m[0];set['length'+k]=m[1];set['color'+k]=m[2];}}set.color10=tag;return {id:'ma-bundle',set};};
const LENS_STUDIES={
 balanced:[ribbon([['EMA',20,'#5fb3f9'],['SMA',50,'#f0a35e'],['SMA',200,'#e05d75']],'#010101'),{id:'volume',set:{showMA:true,maPeriod:50,colorByDirection:true,maColor:'#e6b53d'}}],
 minervini:[ribbon([['SMA',50,'#5fb3f9'],['SMA',150,'#f0a35e'],['SMA',200,'#e05d75']],'#020202'),{id:'volume',set:{showMA:true,maPeriod:50,colorByDirection:true,maColor:'#e6b53e'}},{id:'rs-line',set:{index:'auto',color:'#4fc3f7'}}],
 oneil:[ribbon([['SMA',50,'#5fb3f9'],['SMA',200,'#e05d75']],'#030303'),{id:'volume',set:{showMA:true,maPeriod:50,colorByDirection:true,maColor:'#e6b53f'}},{id:'rs-line',set:{index:'auto',color:'#4fc3f8'}}],
 qulla:[ribbon([['EMA',10,'#5fb3f9'],['EMA',20,'#f0a35e'],['SMA',50,'#e05d75']],'#040404'),{id:'average-daily-range',set:{length:20,color:'#b48cf2'}},{id:'volume',set:{showMA:true,maPeriod:20,colorByDirection:true,maColor:'#e6b540'}}],
 weinstein:[ribbon([['SMA',50,'#5fb3f9'],['SMA',150,'#f0a35e']],'#050505'),{id:'volume',set:{showMA:true,maPeriod:50,colorByDirection:true,maColor:'#e6b540'}}],
};
const LENS_TEXT={ko:{askTitle:n=>`${n} 관점의 보조지표를 켤까요?`,askBody:s=>`${s} 차트에 이 관점이 판단할 때 보는 지표를 띄웁니다.`,askYes:'켜기',askNo:'괜찮아요',askNever:'다시 묻지 않기',show:n=>`${n} 지표 띄우기`,hide:'관점 지표 내리기',added:n=>`이 관점이 보는 지표 ${n}개를 차트에 띄웠습니다. 같은 버튼으로 내립니다.`,removed:'관점 지표를 내렸습니다.',
  what:{balanced:'20일 지수선(파랑)·50일선(주황)·200일선(빨강)과 거래량(50일 평균선). 주가가 선들 위에 있고 선이 위에서부터 짧은·긴 순서면 오르는 흐름입니다. 오를 때 거래량이 평균보다 크면 힘이 실린 것입니다.',
   minervini:'50일선(파랑)·150일선(주황)·200일선(빨강), 거래량(50일 평균선), RS선(하늘색, 종목 ÷ 지수). 미너비니는 주가 > 50 > 150 > 200일선 순서, 200일선이 오르는 중인지를 먼저 봅니다. 거래량은 오를 때 늘고 쉴 때 줄어야 좋고, RS선은 오른쪽 위로 올라가야(시장보다 강해야) 좋습니다.',
   oneil:'50일선(파랑)·200일선(빨강), 거래량(50일 평균선), RS선(하늘색, 종목 ÷ 지수). 오닐은 바닥 모양을 만든 뒤 위로 뚫는 날 거래량이 50일 평균보다 크게(40% 이상) 늘었는지를 봅니다. RS선이 주가보다 먼저 신고가를 내면 강한 신호이고, 50일선 아래로 크게 빠지면 경고입니다.',
   qulla:'10일·20일 지수선(파랑·주황)·50일선(빨강), 일평균 변동폭(ADR), 거래량(20일 평균선). 퀄라매기는 크게 오른 뒤 10·20일선을 따라 좁게 쉬다가 뚫는 자리를 노리고, ADR이 큰(움직임이 큰) 종목을 고릅니다.',weinstein:'10주선(파랑, 50일)·30주선(주황, 150일), 거래량(50일 평균선). 와인스타인은 30주선 위에서 오르는 2단계만 삽니다.'}},
 en:{askTitle:n=>`Turn on the ${n} indicators?`,askBody:s=>`Adds the indicators this style reads to the ${s} chart.`,askYes:'Turn on',askNo:'Not now',askNever:'Don\'t ask again',show:n=>`Show ${n} indicators`,hide:'Hide the style indicators',added:n=>`Added ${n} indicators this style reads. The same button removes them.`,removed:'Removed the style indicators.',
  what:{balanced:'EMA 20 (blue), SMA 50 (orange), SMA 200 (red) and volume with its 50-day average. Price above the lines, short over long, is an uptrend; volume above average on up days shows demand.',
   minervini:'SMA 50 (blue), 150 (orange), 200 (red), volume with its 50-day average and the RS line (light blue, stock / index). Minervini wants price > 50 > 150 > 200 and a rising 200-day line; volume should grow on advances, and the RS line should climb (stronger than the market).',
   oneil:'SMA 50 (blue), SMA 200 (red), volume with its 50-day average and the RS line (light blue, stock / index). O Neil looks for a base and a breakout day on volume well above the 50-day average (40% or more); an RS line at a new high before the price is a strong sign, a heavy break of the 50-day line a warning.',
   qulla:'EMA 10 and 20 (blue, orange), SMA 50 (red), average daily range (ADR) and volume with its 20-day average. Qullamaggie buys tight pauses along the 10/20-day lines after a big move, in stocks with a large ADR.',weinstein:'10-week line (blue, 50-day) and 30-week line (orange, 150-day), volume with its 50-day average. Weinstein buys only in stage 2, above a rising 30-week line.'}}};
const lensText=()=>LENS_TEXT[language==='en'?'en':'ko'];
const ASK_KEY='desktop.judge.askStudies';// 'never' after '다시 묻지 않기'
// the AI sites the button can open (the main process only opens these ids: app:open-link)
export const AI_SITES=[['aiChatgpt','ChatGPT'],['aiClaude','Claude'],['aiGemini','Gemini'],['aiGrok','Grok'],['aiPerplexity','Perplexity'],['aiCopilot','Copilot']];
const SITE_KEY='desktop.judge.site',LENS_KEY='desktop.judge.lens',IMG_KEY='desktop.judge.image',FACTS_KEY='desktop.judge.facts',AI_OPEN_KEY='desktop.judge.aiOpen',ENGINE_KEY='desktop.judge.engine',MODEL_KEY='desktop.judge.model.',IMG_SITE_KEY='desktop.judge.image.site',AI_KEY='desktop.judge.ai.',HIST_KEY='desktop.judge.aiHistory',HIST_ALL_KEY='desktop.judge.aiHistAll',HIST_OPEN_KEY='desktop.judge.aiHistOpen',HIST_PER=20,HIST_MAX=100;
const read=(k,d)=>{try{return localStorage.getItem(k)||d;}catch{return d;}},write=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
// about three years of daily bars: the 52-week and 200-day rules need a full year on top of the 200-day average
const HISTORY=750,AI_BARS=260,STALE_DAYS=4,feed=new TossDataFeed(0,()=>HISTORY);
const isDaily=w=>/^(1d|1D|D)$/.test(w.interval());
// the bar's date on this computer's calendar (a KRX daily bar starts at 00:00 KST, which is the day before in UTC)
const dateOf=t=>{const d=new Date(t*1000),z=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate());};
// daily bars of a coin from the exchange (Binance 200 / Upbit 200 per page, paged back until n bars)
export async function cryptoDaily(symbol,n){
 const out=[];let before;
 for(let i=0;i<8&&out.length<n;i++){const r=await window.tossDesk.cryptoBars({symbol,interval:'1d',countBack:Math.min(200,n-out.length),...(before?{before}:{})}).catch(()=>null);
  const b=r?.ok?r.data.bars:[];if(!b.length)break;out.unshift(...b.filter(x=>!out.length||x.time<out[0].time));before=b[0].time;if(!r.data.hasMore)break;}
 return out;
}
const joinBars=(saved,chart)=>{const m=new Map();for(const b of saved||[])m.set(b.time,b);for(const b of chart||[])m.set(b.time,b);return [...m.values()].sort((a,b)=>a.time-b.time);};
const withTimeout=(job,ms)=>Promise.race([job,new Promise(r=>setTimeout(()=>r(null),ms))]);
const US_PACKS=['sp500','nasdaq100','dow30','sp400','sp600','market-etf'];
// the whole Market Compass snapshot of this stock's market (marketStateFor only keeps the state)
function marketSnapshotFor(symbol){
 const kr=/^\d/.test(symbol),own=kr?krPackId(symbol):null,ids=kr?(own?[own]:[]):US_PACKS;let best=null;
 for(const id of ids){try{const c=JSON.parse(localStorage.getItem(SNAPSHOT_PREFIX+id)||'null');if(c?.version===1&&c.result?.ready&&(!best||c.savedAt>best.savedAt))best={id,savedAt:c.savedAt,name:sepaText().marketNames[id]||c.result.universe?.name||id,result:c.result};}catch{}}
 return best;
}
// a stale market reading is downloaded again in the background, the same way Market Compass refreshes (once per pack every 20 minutes)
const refreshing=new Map();
// background downloads step aside while the user works the app (drag, wheel, keys): each request waits for 1.5 s of quiet
let lastInput=0;for(const t of ['pointerdown','wheel','keydown'])addEventListener(t,()=>{lastInput=Date.now();},{capture:true,passive:true});addEventListener('pointermove',e=>{if(e.buttons)lastInput=Date.now();},{capture:true,passive:true});
const quiet=async()=>{while(Date.now()-lastInput<1500)await new Promise(r=>setTimeout(r,300));};
// the free source gives Korean daily bars as UTC times ('2026-10-25T15:00Z' is the 26th in Seoul); marketBars reads the first 10 characters, so turn them into Seoul dates first
const SEOUL=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
const seoulDay=c=>{const t=c?.timestamp??c?.time;if(typeof t!=='string'||!/(Z|[+-]00:?00)$/.test(t))return c;const ms=Date.parse(t);return Number.isFinite(ms)?{...c,timestamp:SEOUL.format(new Date(ms))+'T00:00:00.000+09:00',time:undefined}:c;};
async function refreshMarket(id,onChange){
 const prev=refreshing.get(id);if(prev&&(prev.state==='run'||Date.now()-prev.at<20*60e3))return;
 const st={state:'run',checked:0,total:0,at:Date.now()};refreshing.set(id,st);onChange();
 try{
  const ctx=await call('compassContext'),p=(ctx?.packs||[]).find(x=>x.id===id);if(!p)throw Error(id);
  const kr=/^kos/i.test(p.id)||p.market==='KR';st.size=p.symbols?.length||0;
  const rules=regimeSettings(JSON.parse(localStorage.getItem('desktop.compass.marketRules.v1')||'{}'));
  const {data,errors,blocked}=await loadMarketData(async(m,...a)=>{await quiet();if(/Candles$/.test(m)){st.phase='update';st.updated=(st.updated||0)+1;st.symbol=a[0]?.symbol||'';onChange();}const res=await call(m,...a);if(kr&&m==='getCompassHistoryBatch'&&Array.isArray(res))return res.map(x=>x?.ok&&Array.isArray(x.data?.candles)?{...x,data:{...x.data,candles:x.data.candles.map(seoulDay)}}:x);return kr&&Array.isArray(res?.candles)?{...res,candles:res.candles.map(seoulDay)}:res;},{provider:ctx.provider||'free',universe:{id:p.id,name:p.name,symbols:p.symbols,market:p.market},localBatch:3,before:marketToday(p),onProgress:g=>{if(st.phase!=='update'){st.phase=g.phase;st.checked=g.checked;st.total=g.total;}onChange();}});
  const result=analyzeMarket({...data,settings:rules,universe:{id:p.id,name:p.name,asOf:p.asOf}});
  if(!saveMarketSnapshot(localStorage,result))throw Error(blocked&&errors?.length?errors.at(-1).error:result.reason||'not ready');
  st.state='done';
 }catch(e){st.state='fail';st.error=String(e?.message||e).slice(0,120);}
 finally{st.at=Date.now();onChange();}
}
// Market Compass readings are brought up to date in the background once the app has started, so the 판정 tab finds a current one.
// The compass reads the same history store as the charts; only the days missing since the last save are downloaded.
// Packs refreshed: the ones the user has opened in Market Compass (a saved snapshot), plus KOSPI and S&P 500.
// The Market Compass choice '켤 때 자동 갱신' picks the markets: all (default), us, kr, or 0 = off. US-only users skip the Korean packs.
let autoStarted=false;
const autoSync=()=>{try{const v=localStorage.getItem('desktop.compass.autoSync.v1');return ['us','kr','0'].includes(v)?v:'all';}catch{return 'all';}};
const isKrPack=p=>/^kos/i.test(p.id)||p.market==='KR';
const autoSyncOn=p=>{const v=autoSync();return v==='all'||(v==='kr')===isKrPack(p)&&v!=='0';};
const prevSession=day=>{const d=new Date(day+'T12:00:00Z');do{d.setUTCDate(d.getUTCDate()-1);}while([0,6].includes(d.getUTCDay()));return d.toISOString().slice(0,10);};
function startMarketAutoRefresh(delay=60e3){
 if(autoStarted)return;autoStarted=true;
 setTimeout(async()=>{
  if(autoSync()==='0')return;
  let ctx=null;try{ctx=await call('compassContext');}catch{return;}
  const packs=(ctx?.packs||[]).filter(p=>KR_COMPASS||!isKrUniverse(p)).filter(p=>{try{return p.id==='kospi'||p.id==='sp500'||!!localStorage.getItem(SNAPSHOT_PREFIX+p.id);}catch{return false;}});
  for(const p of packs){
   if(!autoSyncOn(p))continue;   // not chosen (or turned off while running: the current market finishes, the rest are skipped)
   let asOf=null;try{asOf=JSON.parse(localStorage.getItem(SNAPSHOT_PREFIX+p.id)||'null')?.result?.asOf||null;}catch{}
   if(asOf&&String(asOf).slice(0,10)>=prevSession(marketToday(p)))continue;   // already has the last finished session
   await refreshMarket(p.id,()=>{});
  }
 },delay);
}
const STYLE=`
#verdictTab #vdJudge{margin-bottom:6px;color:#d4d4d8;font-size:12.5px;line-height:1.55}
#verdictTab #vdJudge .jd-top{display:flex;align-items:center;gap:8px;margin-bottom:8px}#verdictTab #vdJudge .jd-top strong{font-size:14px;color:#ededed}#verdictTab #vdJudge .jd-top small{color:#85858b}
#verdictTab #vdJudge .jd-top .jd-sp{flex:1}
#verdictTab #vdJudge select{background:#1d1d1f;color:#e4e4e7;border:1px solid rgba(237,237,237,.12);border-radius:6px;padding:4px 6px;font-size:12px}
#verdictTab #vdJudge .jd-btn{white-space:nowrap;padding:4px 8px;border:1px solid rgba(237,237,237,.12);border-radius:8px;background:#232325;color:#e4e4e7;font-size:12px;cursor:pointer}
#verdictTab #vdJudge .jd-btn:hover{background:#303030;color:#ededed}#verdictTab #vdJudge .jd-btn.primary{background:#1f3b63;border-color:#2f5a94;color:#ededed;font-weight:600}#verdictTab #vdJudge .jd-btn.primary:hover{background:#27497a}
#verdictTab #vdJudge .jd-lens{margin:-2px 0 8px;color:#85858b;font-size:11.5px}
#verdictTab #vdJudge .jd-alert{margin:0 0 8px;padding:8px 12px;border:1px solid #8a6d1f;border-radius:12px;background:#2b2410;color:#f0d36b;font-size:12.5px;font-weight:600}
#verdictTab #vdJudge .jd-alert.run{border-color:#2f3f55;background:#161d27;color:#b9c7d9;font-weight:500}#verdictTab #vdJudge .jd-alert.run small{color:#8796aa}
#verdictTab #vdJudge .jd-alert.bad{border-color:#8a2f2f;background:#2b1414;color:#ff9b9b}#verdictTab #vdJudge .jd-alert small{display:block;font-weight:400;color:#d9c27a;margin-top:2px}#verdictTab #vdJudge .jd-alert.bad small{color:#e8a5a5}
#verdictTab #vdJudge .jd-hero{padding:8px 12px;border:1px solid rgba(237,237,237,.1);border-radius:12px;background:#19191b}
#verdictTab #vdJudge .jd-hero b.jd-dec{display:inline-block;padding:2px 8px;border-radius:6px;background:#2a2a2d;font-size:14px;color:#ededed}
#verdictTab #vdJudge .jd-hero b.d-long{background:#16372f;color:#5be0c0}#verdictTab #vdJudge .jd-hero b.d-short{background:#3a1f1f;color:#ff8b8b}
#verdictTab #vdJudge .jd-scale{display:flex;gap:2px;margin:8px 0 4px}#verdictTab #vdJudge .jd-st{flex:1 1 0;min-width:0;display:grid;place-items:center;text-align:center;font-size:10.5px;line-height:1.2;padding:4px 2px;border-radius:4px;background:#232325;color:#85858b;white-space:nowrap;overflow:hidden}#verdictTab #vdJudge .jd-scale.wrap .jd-st{white-space:normal}
#verdictTab #vdJudge .jd-st.on{color:#111;font-weight:600;background:#bbb}#verdictTab #vdJudge .jd-st.l.on{background:#5be0c0}#verdictTab #vdJudge .jd-st.s.on{background:#ff8b8b}
#verdictTab #vdJudge .jd-watch{margin:6px 0;padding:6px 8px;border:1px dashed #6b6440;border-radius:6px;background:#22201a}#verdictTab #vdJudge .jd-watch b{color:#f0d36b;margin-right:6px}#verdictTab #vdJudge .jd-watch small{display:block;color:#a1a1a6;margin-top:4px}
#verdictTab #vdJudge .jd-hero b.d-neutral{background:#2a2a2d;color:#e4e4e7}
#verdictTab #vdJudge .jd-hero b.d-longWait,#verdictTab #vdJudge .jd-hero b.d-shortWait{background:#33301a;color:#f0d36b}#verdictTab #vdJudge .jd-hero b.d-avoid{background:#3a1f1f;color:#ff8b8b}
#verdictTab #vdJudge .jd-hero p{margin:6px 0 8px;color:#d4d4d8}
#verdictTab #vdJudge .jd-nums{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
#verdictTab #vdJudge .jd-num{padding:6px 8px;border:1px solid rgba(237,237,237,.08);border-radius:8px;background:#161618}#verdictTab #vdJudge .jd-num small{display:block;color:#85858b;font-size:11px}#verdictTab #vdJudge .jd-num span{font-size:16px;font-weight:600;color:#e4e4e7}
#verdictTab #vdJudge .jd-num.on span{color:#5be0c0}#verdictTab #vdJudge .jd-num.on-s span{color:#ff8b8b}#verdictTab #vdJudge .jd-num.wait span{color:#f0d36b}#verdictTab #vdJudge .jd-num em{display:block;font-style:normal;font-size:11px;color:#a1a1a6}
#verdictTab #vdJudge h4{margin:16px 0 6px;font-size:12px;font-weight:600;color:#a1a1a6}
#verdictTab #vdJudge .jd-plan{display:grid;grid-template-columns:auto 1fr auto;gap:2px 8px;padding:8px 8px;border:1px solid rgba(237,237,237,.08);border-radius:8px;background:#161618}
#verdictTab #vdJudge .jd-plan.wait{border-style:dashed;border-color:#6b5a22}
#verdictTab #vdJudge .jd-plan b{color:#e4e4e7}#verdictTab #vdJudge .jd-plan span{text-align:right;color:#e4e4e7;font-variant-numeric:tabular-nums}#verdictTab #vdJudge .jd-plan em{font-style:normal;color:#85858b;font-size:11px}
#verdictTab #vdJudge .jd-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;align-items:center}
#verdictTab #vdJudge .jd-item{padding:4px 0;border-top:1px solid rgba(237,237,237,.08)}#verdictTab #vdJudge .jd-item.off{opacity:.45}
#verdictTab #vdJudge .jd-row{display:grid;grid-template-columns:96px 1fr 30px 56px;align-items:center;gap:8px}
#verdictTab #vdJudge .jd-bar{height:5px;border-radius:3px;background:#2a2a2d;overflow:hidden}#verdictTab #vdJudge .jd-bar i{display:block;height:100%;background:#8a8a8a}
#verdictTab #vdJudge .jd-bar i.hi{background:#3fbf9f}#verdictTab #vdJudge .jd-bar i.lo{background:#d96a6a}
#verdictTab #vdJudge .jd-row b{text-align:right;color:#e4e4e7}#verdictTab #vdJudge .jd-row em{font-style:normal;font-size:11px;color:#85858b;text-align:right;white-space:nowrap}
#verdictTab #vdJudge .jd-dim{color:#85858b;font-size:11.5px}#verdictTab #vdJudge .jd-warn{color:#f0d36b}
#verdictTab #vdJudge ul:not(.jd-evidence ul){margin:4px 0;padding-left:16px}#verdictTab #vdJudge li:not(.jd-evidence li){margin:2px 0;padding:0}#verdictTab #vdJudge li:not(.jd-evidence li)::before{content:none}
#verdictTab #vdJudge details{margin-top:8px}#verdictTab #vdJudge summary{cursor:pointer;color:#a1a1a6;font-size:12px;padding:4px 0}
#verdictTab #vdJudge .jd-facts{display:grid;grid-template-columns:auto 1fr;gap:1px 8px;font-size:11.5px}#verdictTab #vdJudge .jd-facts b{font-weight:400;color:#a1a1a6}#verdictTab #vdJudge .jd-facts span{color:#e4e4e7;text-align:right}
#verdictTab #vdJudge .jd-sum{padding:8px 12px;border:1px solid rgba(237,237,237,.1);border-radius:12px;background:#19191b}
#verdictTab #vdJudge .jd-votes{margin:2px 0 6px;color:#a1a1a6;font-size:11.5px}
#verdictTab #vdJudge .jd-sum>b.jd-dec{display:inline-block;padding:4px 8px;border-radius:6px;background:#2a2a2d;font-size:15px;color:#ededed}
#verdictTab #vdJudge .jd-sum b.d-long{background:#16372f;color:#5be0c0}#verdictTab #vdJudge .jd-sum b.d-short{background:#3a1f1f;color:#ff8b8b}#verdictTab #vdJudge .jd-sum b.d-longWait,#verdictTab #vdJudge .jd-sum b.d-shortWait{background:#33301a;color:#f0d36b}#verdictTab #vdJudge .jd-sum b.d-neutral{background:#2a2a2d;color:#e4e4e7}
#verdictTab #vdJudge .jd-sum>p{margin:6px 0;color:#d4d4d8}
#verdictTab .jd-evidence li{padding-left:20px;text-indent:-18px}#verdictTab .jd-evidence li small{margin-left:6px}#verdictTab .jd-evidence li::before{text-indent:0}
#verdictTab #vdJudge .jd-marks{margin-top:8px;padding-top:2px;border-top:1px solid rgba(237,237,237,.08)}#verdictTab #vdJudge .jd-mark{display:grid;grid-template-columns:18px 1fr;gap:6px;align-items:start;padding:4px 0;font-size:11.5px}
#verdictTab #vdJudge .jd-mark i{display:block;margin-top:8px;height:0;border-top:2px solid}#verdictTab #vdJudge .jd-mark i.dash{border-top-style:dashed}.jd-ask{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.45)}
.jd-ask-box{width:min(440px,calc(100vw - 32px));padding:20px 20px 16px;border:1px solid #2c4262;border-radius:12px;background:#121a26;color:#e4e4e7;box-shadow:0 18px 50px rgba(0,0,0,.55);font-size:13px}
.jd-ask-box h3{margin:0 0 6px;font-size:15px;color:#ededed}
.jd-ask-box p{margin:0 0 8px;line-height:1.55}
.jd-ask-what{color:#9fb3cc;font-size:12px}
.jd-ask-acts{display:flex;align-items:center;gap:8px;margin-top:16px}
.jd-ask-acts .jd-sp{flex:1}
.jd-ask-never{display:flex;align-items:center;gap:6px;color:#8fa3bd;font-size:12px;cursor:pointer}
.jd-ask-never input{width:auto;margin:0;accent-color:#3a6aad}
.jd-ask-yes,.jd-ask-no{padding:6px 16px;border-radius:8px;border:1px solid #2c4262;background:#182334;background-image:none;color:#dbe6f5;font-size:12.5px;cursor:pointer}
.jd-ask-yes{background:#2a5591;border-color:#3a6aad;color:#ededed;font-weight:600}
.jd-ask-yes:hover{background:#3263a6}.jd-ask-no:hover{background:#1f2d42}
#verdictTab #vdJudge .jd-mark i.pf{height:9px;margin-top:4px;border:0;border-radius:2px;opacity:.7}
#verdictTab #vdJudge .jd-mark b{display:block;color:#e4e4e7;font-weight:600}#verdictTab #vdJudge .jd-mark span{color:#a1a1a6}
#verdictTab #vdJudge h5{margin:8px 0 4px;font-size:11.5px;font-weight:600;color:#a1a1a6}
#verdictTab #vdJudge ol.jd-why{margin:0;padding-left:20px}#verdictTab #vdJudge ol.jd-why li{margin:2px 0;color:#e4e4e7}
#verdictTab #vdJudge .jd-todo{margin-top:8px;padding:8px 8px;border-radius:8px;background:#22201a;border:1px solid #4a4430}#verdictTab #vdJudge .jd-todo b{display:block;font-size:11px;color:#f0d36b;margin-bottom:2px}#verdictTab #vdJudge .jd-todo span{color:#f3ecd2}
#verdictTab #vdJudge details.jd-fold{margin-top:8px;border-top:1px solid rgba(237,237,237,.08);padding-top:4px}#verdictTab #vdJudge details.jd-fold>summary{font-size:12.5px;color:#a1a1a6}
#verdictTab #vdJudge details.jd-aifold>summary{color:#8fb0da}#verdictTab #vdJudge .jd-conf{margin:4px 0 0}#verdictTab #vdJudge .jd-todo small{display:block;margin-top:2px;color:#a1a1a6;font-size:11.5px}#verdictTab #vdJudge .jd-sum .jd-plan{margin-top:2px}#verdictTab #vdJudge .jd-sum .jd-nums{margin-top:8px}
#verdictTab #vdJudge .jd-ai{margin-top:4px;padding:8px 12px 12px;border:1px solid #2a3f5f;border-radius:12px;background:#131a24}#verdictTab #vdJudge .jd-ai h4{margin:0 0 2px;color:#d6e4f7;font-size:12.5px}#verdictTab #vdJudge .jd-ai>p.jd-dim{margin:0 0 8px}
#verdictTab #vdJudge .jd-route{margin-top:8px;padding:8px 8px;border:1px solid #243650;border-radius:8px;background:#0f151e}
#verdictTab #vdJudge .jd-route-h{font-size:11px;font-weight:600;letter-spacing:.02em;color:#8fb0da;margin-bottom:6px}
#verdictTab #vdJudge .jd-route-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}#verdictTab #vdJudge .jd-route-row .jd-sp{flex:1}
#verdictTab #vdJudge .jd-route select{background:#16202d;border-color:#2c4262;color:#e2ebf7;min-width:0;max-width:170px}#verdictTab #vdJudge .jd-route select:disabled{color:#7f8fa4}
#verdictTab #vdJudge .jd-route-tip{margin:6px 0 0;color:#85858b;font-size:11px}
#verdictTab #vdJudge .jd-ai .jd-btn{background:#182334;border-color:#2c4262;color:#dbe6f5}#verdictTab #vdJudge .jd-ai .jd-btn:hover:not(:disabled){background:#1f2d42;color:#ededed}
#verdictTab #vdJudge .jd-ai .jd-btn.jd-go{background:#2a5591;background-image:none;border-color:#3a6aad;color:#ededed;font-weight:600}#verdictTab #vdJudge .jd-ai .jd-btn.jd-go:hover:not(:disabled){background:#3263a6}#verdictTab #vdJudge .jd-ai .jd-btn:disabled{opacity:.6;cursor:default}
#verdictTab #vdJudge .jd-ai label.jd-check{display:flex;align-items:center;gap:6px;margin-top:8px;color:#a9bfdc;font-size:11.5px;cursor:pointer}
#verdictTab #vdJudge .jd-ai input[type=checkbox]{flex:0 0 auto;width:auto;margin:0;accent-color:#3a6aad}
#verdictTab #vdJudge .jd-paste{margin-top:8px}#verdictTab #vdJudge .jd-paste>summary{font-size:11.5px;color:#8fb0da}#verdictTab #vdJudge .jd-paste textarea{width:100%;box-sizing:border-box;margin:4px 0;background:#10151e;color:#e4e4e7;border:1px solid #2f4a70;border-radius:6px;font:12px/1.45 inherit;resize:vertical}
#verdictTab #vdJudge .jd-answer{margin-top:8px;padding:8px 8px;border:1px solid #243650;border-radius:8px;background:#0f151e}#verdictTab #vdJudge .jd-answer .jd-warn{margin:6px 0}
#verdictTab #vdJudge .jd-agree{flex:0 0 auto;padding:4px 8px;border-radius:6px;font-size:12px;font-weight:600}
#verdictTab #vdJudge .jd-ans-subj{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px;margin-bottom:8px;padding-bottom:7px;border-bottom:1px solid rgba(143,176,218,.18)}
#verdictTab #vdJudge .jd-ans-subj b{font-size:14.5px;color:#fff;letter-spacing:.01em}#verdictTab #vdJudge .jd-ans-subj span{color:#c9c9cf;font-size:12px}#verdictTab #vdJudge .jd-ans-subj small{flex-basis:100%;color:#8fb0da;font-size:11.5px}
#verdictTab #vdJudge .jd-ai-other{margin:8px 0;padding:8px 10px;border-radius:8px;border:1px dashed #4a4a4f;color:#a1a1a6;font-size:12px;line-height:1.5}
#verdictTab #vdJudge .jd-hist{display:flex;flex-direction:column;gap:3px}#verdictTab #vdJudge .jd-hist label.jd-check{display:flex;align-items:center;gap:6px;margin:2px 0 6px;color:#a9bfdc;font-size:11.5px;cursor:pointer}#verdictTab #vdJudge .jd-hist label.jd-check input{flex:0 0 auto;width:auto;margin:0;accent-color:#3a6aad}
#verdictTab #vdJudge .jd-hist-row{display:grid;grid-template-columns:auto auto minmax(0,1fr) auto;align-items:center;gap:4px 10px;width:100%;text-align:left;padding:6px 9px;border:1px solid rgba(237,237,237,.06);border-radius:7px;background:#161618;color:#c9c9cf;font-size:11.5px;cursor:pointer}
#verdictTab #vdJudge .jd-hist-row:hover,#verdictTab #vdJudge .jd-hist-row.on{border-color:#3a4a60;background:#18202b}#verdictTab #vdJudge .jd-hist-row .d{color:#85858b;font-variant-numeric:tabular-nums}#verdictTab #vdJudge .jd-hist-row b{color:#ededed;font-size:12px}#verdictTab #vdJudge .jd-hist-row .i{color:#a1a1a6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#verdictTab #vdJudge .jd-hist-row .s{grid-column:1/4;color:#85858b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#verdictTab #vdJudge .jd-hist-row .jd-agree{grid-row:1/3;grid-column:4}
#verdictTab #vdJudge .jd-hist-ans{margin:2px 0 6px 10px}
.jd-ans-h{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:8px}
.jd-ans-from{display:flex;flex-direction:column;gap:2px;min-width:0}
.jd-ans-from b{color:#d6e4f7;font-size:12.5px}
.jd-ans-from small{color:#7f93ad;font-size:11px}
.jd-ans-acts{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px;padding-top:8px;border-top:1px solid #1e2c40}#verdictTab #vdJudge .a-yes{background:#16372f;color:#5be0c0}#verdictTab #vdJudge .a-part{background:#33301a;color:#f0d36b}#verdictTab #vdJudge .a-no{background:#3a1f1f;color:#ff8b8b}#verdictTab #vdJudge .a-none{background:#232325;color:#a1a1a6}
#verdictTab #vdJudge .jd-cmp{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 8px;font-size:12px}
.jd-cmp th,.jd-cmp td{padding:4px 8px;text-align:left;border-bottom:1px solid #1e2c40;overflow-wrap:anywhere}
.jd-cmp th:first-child,.jd-cmp td:first-child{width:52px}
.jd-cmp tr:last-child td{border-bottom:0}#verdictTab #vdJudge .jd-cmp th{color:#85858b;font-size:11px;font-weight:500}#verdictTab #vdJudge .jd-cmp .k{color:#a1a1a6}#verdictTab #vdJudge .jd-cmp .diff{color:#ffb35c;font-weight:600}
#verdictTab .vd-top{align-items:center}#verdictTab .vd-float{flex:0 0 auto;padding:4px 8px 4px 8px;border:1px solid rgba(237,237,237,.1);border-radius:999px;background:#1c1c1c;color:#b5b5b5}#verdictTab .vd-float:hover{border-color:#4a4a4a;color:#e4e4e7}#verdictTab .vd-float input{width:auto;margin:0;accent-color:#3a6aad}
#verdictTab #vdJudge .jd-ai-text{white-space:pre-wrap;overflow-wrap:anywhere;color:#e4e4e7;font-size:12px;line-height:1.55}
#verdictTab #vdJudge details.jd-more{margin-top:8px;border-top:1px solid rgba(237,237,237,.08);padding-top:4px}#verdictTab #vdJudge details.jd-more>summary{font-size:12.5px;color:#d4d4d8;padding:6px 0}
#verdictTab #vdJudge .jd-send{margin-top:16px;padding:8px;border:1px solid #2f5a94;border-radius:12px;background:#141c28}
#verdictTab #vdJudge .jd-send label{display:flex;justify-content:flex-start;align-items:center;gap:4px;margin-top:6px;color:#bcd3f5;font-size:11.5px;cursor:pointer}
#verdictTab #vdJudge .jd-send input[type=checkbox]{flex:0 0 auto;width:auto;margin:0}
#verdictTab #vdJudge .jd-status{margin-top:6px;color:#9fc4ff;font-size:11.5px;min-height:1em}
#verdictTab .jd-lens-cards{display:flex;align-items:center;gap:8px;margin:0 0 8px;color:#85858b;font-size:12px;white-space:nowrap}
#verdictTab .jd-lsel{flex:0 1 200px;min-width:0;width:auto;padding:4px 8px;border:1px solid rgba(237,237,237,.1);border-radius:8px;background:#19191b;color:#e8e8e8;font-size:12.5px;cursor:pointer}
#verdictTab .jd-lsel:hover{border-color:#4a4a4a}
#verdictTab .jd-lsel:focus-visible,#verdictTab .jd-run:focus-visible{outline:2px solid #6aa7ff;outline-offset:2px}
#verdictTab #vdJudge .jd-runrow{gap:12px;margin-bottom:12px}
#verdictTab .jd-run{flex:0 0 auto;min-width:132px;padding:8px 26px;border:1px solid #3a6aad;border-radius:12px;background:#2f63aa;color:#ededed;font-size:17px;font-weight:600;letter-spacing:1px;cursor:pointer;box-shadow:0 2px 10px rgba(47,99,170,.35)}
#verdictTab .jd-run:hover{background:#3a72bd}
#verdictTab .jd-run:active{transform:translateY(1px)}
#verdictTab #vdJudge .jd-stage{margin:8px 0 4px;padding:8px 12px;border:1px solid rgba(237,237,237,.1);border-radius:12px;background:#161618}
#verdictTab #vdJudge .jd-stage-hd{display:flex;align-items:baseline;gap:8px}
#verdictTab #vdJudge .jd-stage-hd small{color:#85858b;font-size:11.5px}
#verdictTab #vdJudge .jd-stage-hd b{font-size:17px;color:#ededed}
/* 3.3.22: the stage colours of the 스테이지 단계 박스 chart indicator: 1 sky blue, 2 green, 3 orange, 4 red */
#verdictTab #vdJudge .jd-stage.s1{border-color:#1d4f6b;background:#111b22}#verdictTab #vdJudge .jd-stage.s1 .jd-stage-hd b{color:#4fc0f5}
#verdictTab #vdJudge .jd-stage.s2{border-color:#23603a;background:#111f16}#verdictTab #vdJudge .jd-stage.s2 .jd-stage-hd b{color:#4fd474}
#verdictTab #vdJudge .jd-stage.s3{border-color:#6b4a1a;background:#221a10}#verdictTab #vdJudge .jd-stage.s3 .jd-stage-hd b{color:#f8b04a}
#verdictTab #vdJudge .jd-stage.s4{border-color:#6e2a28;background:#231312}#verdictTab #vdJudge .jd-stage.s4 .jd-stage-hd b{color:#f26b67}
#verdictTab #vdJudge .jd-stage-track{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin:8px 0 6px}
#verdictTab #vdJudge .jd-stage-track span{display:flex;align-items:center;justify-content:center;gap:4px;padding:4px 0;border-radius:6px;background:#232325;color:#85858b;font-size:11.5px}
#verdictTab #vdJudge .jd-stage-track i,#verdictTab #vdJudge .jd-stage-track em{font-style:normal}#verdictTab #vdJudge .jd-stage-track i{font-weight:600}
#verdictTab #vdJudge .jd-stage-track span.on{background:#2a2a2d;color:#ededed;box-shadow:inset 0 0 0 1px #555}
#verdictTab #vdJudge .jd-stage.s1 .jd-stage-track span.on{background:#13344a;color:#4fc0f5;box-shadow:inset 0 0 0 1px #1aa3e8}
#verdictTab #vdJudge .jd-stage.s2 .jd-stage-track span.on{background:#163a22;color:#4fd474;box-shadow:inset 0 0 0 1px #2eb84f}
#verdictTab #vdJudge .jd-stage.s3 .jd-stage-track span.on{background:#3d2c12;color:#f8b04a;box-shadow:inset 0 0 0 1px #f59a1b}
#verdictTab #vdJudge .jd-stage.s4 .jd-stage-track span.on{background:#3d1a19;color:#f26b67;box-shadow:inset 0 0 0 1px #e53935}
#verdictTab #vdJudge .jd-stage-trail{display:flex;height:16px;border-radius:5px;overflow:hidden;margin:6px 0 2px;background:#232325}
#verdictTab #vdJudge .jd-stage-trail span{min-width:2px;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:600;color:#fff}
#verdictTab #vdJudge .jd-stage-trail .t1{background:#1aa3e8}#verdictTab #vdJudge .jd-stage-trail .t2{background:#2eb84f}#verdictTab #vdJudge .jd-stage-trail .t3{background:#f59a1b}#verdictTab #vdJudge .jd-stage-trail .t4{background:#e53935}
#verdictTab #vdJudge .jd-stage-trail-cap{display:block;color:#85858b;font-size:11px;margin-bottom:2px}
#verdictTab #vdJudge .jd-stage>p{margin:4px 0 0;color:#d4d4d8}
#verdictTab #vdJudge .jd-ai.busy{position:relative;overflow:hidden;border-color:#3f6fb0}
#verdictTab #vdJudge .jd-ai.busy::before{content:'';position:absolute;left:0;top:0;height:2px;width:40%;background:linear-gradient(90deg,transparent,#6aa7ff,transparent);animation:jdSweep 1.6s linear infinite;animation-delay:var(--jd-t,0ms)}
#verdictTab #vdJudge .jd-ai .jd-btn.jd-go.jd-busy{position:relative;padding-left:30px;opacity:1;cursor:progress;color:#ededed;border-color:#3a6aad;background:#21497f}
#verdictTab #vdJudge .jd-ai .jd-btn.jd-go.jd-busy::before{content:'';position:absolute;left:10px;top:50%;width:11px;height:11px;margin-top:-7.5px;border:2px solid rgba(255,255,255,.3);border-top-color:#fff;border-radius:50%;animation:jdSpin .8s linear infinite}
#verdictTab #vdJudge .jd-meter{margin:12px 0 4px}
#verdictTab #vdJudge .jd-mhead{display:flex;align-items:baseline;gap:8px;margin-bottom:6px}#verdictTab #vdJudge .jd-mhead small{color:#85858b;font-size:11.5px}
#verdictTab #vdJudge .jd-mval{font-size:18px;font-weight:600;color:#e4e4e7}#verdictTab #vdJudge .jd-mval.l{color:#5be0c0}#verdictTab #vdJudge .jd-mval.s{color:#ff8b8b}
#verdictTab #vdJudge .jd-cells{display:grid;grid-template-columns:repeat(10,1fr);gap:3px}
#verdictTab #vdJudge .jd-cells span{display:grid;place-items:center;height:22px;border-radius:4px;font-size:11px;color:rgba(255,255,255,.45);font-variant-numeric:tabular-nums;opacity:.45}
#verdictTab #vdJudge .jd-cells .c1{background:#b8343a}#verdictTab #vdJudge .jd-cells .c2{background:#a8443a}#verdictTab #vdJudge .jd-cells .c3{background:#8f5236}#verdictTab #vdJudge .jd-cells .c4{background:#6e5a3a}#verdictTab #vdJudge .jd-cells .c5{background:#4f5547}#verdictTab #vdJudge .jd-cells .c6{background:#3f5a4f}#verdictTab #vdJudge .jd-cells .c7{background:#2f6a57}#verdictTab #vdJudge .jd-cells .c8{background:#24795f}#verdictTab #vdJudge .jd-cells .c9{background:#1d8a6a}#verdictTab #vdJudge .jd-cells .c10{background:#169c76}
#verdictTab #vdJudge .jd-cells span.on{opacity:1;color:#fff;font-weight:700;font-size:12.5px;transform:scaleY(1.18);box-shadow:0 0 0 2px #ededed}
#verdictTab #vdJudge .jd-mends{display:flex;justify-content:space-between;margin-top:4px;color:#6f6f75;font-size:10.5px}
#verdictTab #vdJudge .jd-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
#verdictTab #vdJudge .jd-stat{padding:6px 10px 8px;border:1px solid rgba(237,237,237,.08);border-radius:8px;background:#161618}
#verdictTab #vdJudge .jd-stat>small{display:block;color:#85858b;font-size:11px}#verdictTab #vdJudge .jd-stat b{font-size:17px;color:#ededed;margin-right:6px;font-variant-numeric:tabular-nums}#verdictTab #vdJudge .jd-stat em{font-style:normal;color:#a1a1a6;font-size:11.5px}
#verdictTab #vdJudge .jd-gbar{height:4px;margin-top:6px;border-radius:2px;background:#2a2a2d;overflow:hidden}#verdictTab #vdJudge .jd-gbar i{display:block;height:100%;background:#f0d36b}#verdictTab #vdJudge .jd-gbar i.ready{background:#5be0c0}
#verdictTab #vdJudge .jd-dots{display:flex;gap:3px;margin-top:6px}#verdictTab #vdJudge .jd-dots i{flex:1;height:4px;border-radius:2px;background:#2a2a2d}#verdictTab #vdJudge .jd-dots i.on{background:#8fb0da}
#verdictTab #vdJudge .jd-ladder{margin-top:10px;padding:8px 14px 6px;border:1px solid rgba(237,237,237,.08);border-radius:8px;background:#161618}#verdictTab #vdJudge .jd-ladder.wait{border-style:dashed;border-color:#6b5a22}
#verdictTab #vdJudge .jd-lhead{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px}#verdictTab #vdJudge .jd-lhead b{font-size:12px;color:#a1a1a6;font-weight:600}#verdictTab #vdJudge .jd-lhead small{color:#e4e4e7;font-size:12px}
#verdictTab #vdJudge .jd-ltrack{position:relative;height:6px}#verdictTab #vdJudge .jd-ltrack>i{position:absolute;top:0;height:100%}#verdictTab #vdJudge .jd-ltrack .risk{left:0;background:#8a3a3a;border-radius:3px 0 0 3px}#verdictTab #vdJudge .jd-ltrack .gain{background:#1f7a62;border-radius:0 3px 3px 0}
#verdictTab #vdJudge .jd-ltrack i.jd-ltick{top:-4px;width:2px;height:14px;margin-left:-1px;background:#ededed;border-radius:1px}#verdictTab #vdJudge .jd-ltrack i.jd-ltick.now{top:-2px;height:10px;background:#f0d36b}
#verdictTab #vdJudge .jd-llabs{position:relative;height:48px;margin-top:6px}#verdictTab #vdJudge .jd-llab{position:absolute;top:0;white-space:nowrap;font-size:11px;line-height:1.35;text-align:center}
#verdictTab #vdJudge .jd-llab small{display:block;color:#85858b}#verdictTab #vdJudge .jd-llab b{display:block;color:#ededed;font-size:12px;font-variant-numeric:tabular-nums}#verdictTab #vdJudge .jd-llab em{font-style:normal;color:#a1a1a6}#verdictTab #vdJudge .jd-llab.stop b{color:#ff8b8b}#verdictTab #vdJudge .jd-llab.tgt b{color:#5be0c0}
#verdictTab #vdJudge .jd-grounds{margin-top:12px}#verdictTab #vdJudge .jd-grounds>h4{margin:0 0 8px;font-size:12.5px;color:#d4d4d8}
#verdictTab #vdJudge .jd-tiles{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px;margin-bottom:8px}#verdictTab #vdJudge .jd-tile{min-width:0}#verdictTab #vdJudge .jd-tile em{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:top}
#verdictTab #vdJudge .jd-tile{padding:6px 10px;border-radius:8px;border:1px solid rgba(237,237,237,.08);background:#161618;text-align:center}#verdictTab #vdJudge .jd-tile small{display:block;color:#a1a1a6;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#verdictTab #vdJudge .jd-tile b{display:block;font-size:16px;color:#ededed;font-variant-numeric:tabular-nums}#verdictTab #vdJudge .jd-tile em{display:inline-block;margin-top:2px;padding:0 6px;border-radius:4px;font-style:normal;font-size:10.5px;font-weight:600;letter-spacing:.02em}
#verdictTab #vdJudge .jd-tile.up{background:#12201c;border-color:#235f4f}#verdictTab #vdJudge .jd-tile.up em{background:#16372f;color:#5be0c0}#verdictTab #vdJudge .jd-tile.mid{background:#22201a;border-color:#4a4430}#verdictTab #vdJudge .jd-tile.mid em{background:#33301a;color:#f0d36b}#verdictTab #vdJudge .jd-tile.down{background:#231616;border-color:#5a2a2a}#verdictTab #vdJudge .jd-tile.down em{background:#3a1f1f;color:#ff8b8b}#verdictTab #vdJudge .jd-tile.none em{background:#2a2a2d;color:#85858b}
#verdictTab #vdJudge .jd-sumrow{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin:4px 0}#verdictTab #vdJudge .jd-sumrow>small{min-width:48px;color:#85858b;font-size:11px}
#verdictTab #vdJudge .jd-chip{padding:1px 8px;border-radius:999px;font-size:11.5px;cursor:default}#verdictTab #vdJudge .jd-sumrow.up .jd-chip{background:#16372f;color:#5be0c0}#verdictTab #vdJudge .jd-sumrow.down .jd-chip{background:#3a1f1f;color:#ff8b8b}#verdictTab #vdJudge .jd-sumrow.miss .jd-chip{background:transparent;color:#85858b;border:1px dashed #4a4a4f}
#verdictTab #vdJudge ul.jd-gates{margin:8px 0 4px;padding:6px 10px;border-radius:8px;background:#2b2410;border:1px solid #5a4a1a;list-style:none}#verdictTab #vdJudge ul.jd-gates li{color:#f0d36b;font-size:12px;margin:2px 0;padding-left:18px;text-indent:-18px}#verdictTab #vdJudge ul.jd-gates li::before{content:"⚠";display:inline-block;width:18px;text-indent:0}
#verdictTab #vdJudge ul.jd-cautions{margin:4px 0;padding-left:18px;color:#a1a1a6;font-size:11.5px}#verdictTab #vdJudge ul.jd-cautions li{margin:1px 0}
#verdictTab #vdJudge .jd-tbl{margin-top:10px}#verdictTab #vdJudge .jd-thead{display:flex;justify-content:space-between;align-items:baseline;gap:8px;border-bottom:1px solid rgba(237,237,237,.08);padding-bottom:3px}#verdictTab #vdJudge .jd-thead b{font-size:12px;color:#a1a1a6;font-weight:600}#verdictTab #vdJudge .jd-thead small{font-size:10.5px;color:#6f6f75;white-space:nowrap}
#verdictTab #vdJudge .jd-trow{display:grid;grid-template-columns:minmax(90px,38%) 1fr 34px 32px;align-items:center;gap:8px;padding-top:4px}#verdictTab #vdJudge .jd-trow .nm{color:#e4e4e7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#verdictTab #vdJudge .jd-trow b{text-align:right;color:#e4e4e7;font-variant-numeric:tabular-nums}#verdictTab #vdJudge .jd-trow em{font-style:normal;text-align:right;color:#6f6f75;font-size:11px}
#verdictTab #vdJudge .jd-dbar{position:relative;height:6px;border-radius:3px;background:#232325}#verdictTab #vdJudge .jd-dbar::after{content:"";position:absolute;left:50%;top:-2px;width:1px;height:10px;background:#5a5a60}#verdictTab #vdJudge .jd-dbar i{position:absolute;top:0;height:100%;border-radius:3px}#verdictTab #vdJudge .jd-dbar i.up{background:#3fbf9f}#verdictTab #vdJudge .jd-dbar i.down{background:#d96a6a}
#verdictTab #vdJudge .jd-tnote{color:#85858b;font-size:11px;line-height:1.4;padding:1px 0 4px;border-bottom:1px solid rgba(237,237,237,.04)}
#verdictTab #vdJudge .jd-off{margin-top:6px}#verdictTab #vdJudge .jd-disc{margin-top:12px;font-size:11px}#verdictTab #vdJudge .jd-factsbox h5{margin-top:10px}
@keyframes jdShimmer{from{background-position:100% 0}to{background-position:-50% 0}}
@keyframes jdGlow{0%,100%{box-shadow:0 0 0 0 rgba(91,156,255,0)}50%{box-shadow:0 0 0 3px rgba(91,156,255,.22),0 0 16px rgba(91,156,255,.5)}}
@keyframes jdSpin{to{transform:rotate(360deg)}}
@keyframes jdSweep{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
@media (prefers-reduced-motion:reduce){#verdictTab #vdJudge .jd-ai .jd-btn.jd-go.jd-busy,#verdictTab #vdJudge .jd-ai.busy::before{animation:none}}
`;
export function createJudgeView(){
 startMarketAutoRefresh();
 if(window.pennyJudge?.view)return window.pennyJudge;
 const style=document.createElement('style');style.textContent=STYLE+VIEW_CSS;document.head.append(style);
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 const view=el('section');view.id='vdJudge';
 // a fold whose open state is remembered (dflt '1' = open until the user closes it); force opens it without remembering
 // (setting open here fires a 'toggle' event later with no change: only real changes, the user's clicks, are saved)
 const fold=(key,dflt,title,body,force=false)=>{const d=el('details','jd-fold');d.open=force||read(key,dflt)==='1';let last=d.open;d.ontoggle=()=>{if(d.open===last)return;last=d.open;write(key,d.open?'1':'0');};d.append(el('summary',null,title),body);return d;};
 let lens=LENSES.includes(read(LENS_KEY,''))?read(LENS_KEY,''):'balanced',data=null,result=null,busy=false,status='',watchKey='',step2=false,repaint=0,progressEl=null;
 let pendingLens=lens,requestId=0,embeddedControls=false;
 const show=()=>{window.dockWorkspace?.show?.('verdict');};
 const selectedWidget=()=>{const w=window.grid?.active?.()?.widget;return w&&!w.isDestroyed?w:null;};
 const activeWidget=()=>{const w=selectedWidget();return w&&(!data||w.symbol()===data.symbol&&w.exchange()===data.exchange)?w:null;};
 const kr=()=>/^\d/.test(data?.symbol||'');
 // the index a stock's market is read from when the saved breadth reading is stale
 // crypto is measured against Bitcoin on the same exchange (Bitcoin itself against its own trend)
 const indexOf=symbol=>/^KRW-/.test(symbol)?'KRW-BTC':isCrypto(symbol)?'BTCUSDT':/^\d/.test(symbol)?(krPackId(symbol)==='kosdaq'?'KOSDAQ':'KOSPI'):'SPY';
 // everything the judgement needs for the active chart: daily bars, technical verdict, SEPA (company data + market), the market index
 async function collect(force=false){
  const w=selectedWidget();if(!w)return {ok:false,error:P().noChart};
  const symbol=w.symbol(),exchange=w.exchange(),key=symbol+'|'+exchange,runLens=pendingLens,token=++requestId;
  if(exchange==='MACRO'||/^(KOSPI|KOSDAQ|SPX|NDX|DJI|VIX)$/.test(symbol))return {ok:false,error:P().excluded};
  busy=true;
  try{
   const daily=isDaily(w)?w:window.grid.cells().map(c=>c.widget).find(x=>x&&x.symbol()===symbol&&x.exchange()===exchange&&isDaily(x));
   // Capture the requested chart before awaiting any provider.
   const chartBars=structuredClone(daily?.series.getData()||[]),coin=isCrypto(symbol),saved=await (coin?cryptoDaily(symbol,HISTORY):feed.getBars({symbol,exchange,interval:'1d',countBack:HISTORY})).catch(()=>null);
   if(token!==requestId)return {ok:false,cancelled:true};
   const bars=joinBars(saved,chartBars).filter(b=>Number.isFinite(b.close)).slice(-HISTORY);
   if(bars.length<60)return {ok:false,error:P().noBars};
   // 3.2.87: the market index first, so the 스테이지 점수 strategy can measure Mansfield RS against it (HISTORY bars: also the weekly stage block's 52-week RS average)
   const ix=indexOf(symbol),ixBars=coin?(ix===symbol?bars:await cryptoDaily(ix,HISTORY)):await feed.getBars({symbol:ix,exchange:lookupSymbol(ix)?.exchange||(/^\d/.test(symbol)?'KRX':'NYSEARCA'),interval:'1d',countBack:HISTORY}).catch(()=>null);
   if(token!==requestId)return {ok:false,cancelled:true};
   const tech=evaluate(bars.slice(-400),{...engineOptions(load()),bench:ix===symbol?null:ixBars});
   const mine={key,symbol,exchange,name:lookupSymbol(symbol)?.name||symbol,bars,tech,company:null,rs:null,finLoading:false,index:{symbol:ix,bars:ixBars||[]},at:Date.now()};
   if(!coin){const ask=refresh=>Promise.resolve(withTimeout(window.researchWorkspace?.financial?.(symbol,refresh)||Promise.resolve(null),60000)).catch(()=>null);let fin=await ask(false);if(!fin?.rs&&!fin?.data?.values)fin=await ask(true);mine.company=fin?.data?.values||null;mine.rs=fin?.rs||null;}
   if(token!==requestId)return {ok:false,cancelled:true};
   data=mine;lens=runLens;step2=false;status='';rejudge();
   data=structuredClone(data);result=structuredClone(result);paint();
   return {ok:true,snapshot:snapshot()};
  }catch(e){return {ok:false,error:String(e?.message||e)};}finally{if(token===requestId)busy=false;}
 }
 function snapshot(){return data&&result?structuredClone({data,result,lens,status,step2,createdAt:data.at}):null;}
 function restore(saved){++requestId;busy=false;clearTimeout(repaint);const copy=structuredClone(saved);data=copy.data;result=copy.result;lens=copy.lens;pendingLens=lens;status=copy.status||'';step2=!!copy.step2;held=null;paint();}
 // the market part: the saved Market Compass reading; when it is more than a few days older than the chart it is downloaded again,
 // and until that finishes (or if it fails) the index bars give a temporary reading
 function marketFor(symbol){
  // 코스피·코스닥 나침반이 막혀 있으면 국내 종목의 시장 항목은 지수만 보고, 받기·경고는 하지 않음
  if(!KR_COMPASS&&/^\d/.test(symbol)){const ix=indexMarket(data.index?.bars),ixLast=data.index?.bars?.at(-1);return {market:ix?{index:ix,indexName:data.index.symbol,indexAsOf:dateOf(ixLast.time)}:null,alert:null};}
  const snap=marketSnapshotFor(symbol),last=data.bars.at(-1).time*1000,age=snap?.result?.asOf?Math.round((last-Date.parse(snap.result.asOf))/864e5):null;
  const stale=!snap||age>STALE_DAYS,id=snap?.id||(/^\d/.test(symbol)?krPackId(symbol):'sp500');
  // each downloaded symbol only rewrites the progress line; rebuilding the whole panel per request made the app stutter for minutes
  if(stale&&id)void refreshMarket(id,()=>{}); // cache only: the next manual run reads it
  const job=id?refreshing.get(id):null,alert=stale?{age,name:snap?.name||id,job}:null;
  if(!stale)return {market:snap,alert};
  const ix=indexMarket(data.index?.bars),ixLast=data.index?.bars?.at(-1);
  return {market:ix?{...(snap||{}),index:ix,indexName:data.index.symbol,indexAsOf:dateOf(ixLast.time)}:snap,alert};
 }
 function rejudge(){
  if(!data)return;const {symbol}=data,isKr=/^\d/.test(symbol);
  if(isCrypto(symbol)){
   // a coin: no SEPA (a stock method), the Bitcoin trend as the market, relative strength against Bitcoin
   data.sepa=null;const ix=indexMarket(data.index?.bars),ixLast=data.index?.bars?.at(-1);
   data.market=ix?{index:ix,indexName:P().btcMarket,indexAsOf:dateOf(ixLast.time)}:null;data.marketAlert=null;
   data.rs=data.symbol===data.index?.symbol?null:rsAgainst(data.bars,data.index?.bars);
   result=judge({bars:data.bars,tech:data.tech,sepa:null,rs:data.rs,market:data.market,lens,symbol,weekly:lens==='weinstein'?weeklyStageOf(data):null});paint();return;}
  if(isKr)ensureKrMarket(symbol,()=>{}); // never revise a displayed result
  const state=marketStateFor(symbol),marketNote=state?null:isKr&&krMarketBusy(symbol)?'busy':isKr?'kr':null;
  data.sepa=sepaVerdict({tech:data.tech,company:data.company,rs:data.rs,market:state,marketNote});
  const m=marketFor(symbol);data.market=m.market;data.marketAlert=m.alert;
  result=judge({bars:data.bars,tech:data.tech,sepa:data.sepa,rs:data.rs,market:data.market,lens,symbol,weekly:lens==='weinstein'?weeklyStageOf(data):null});paint();
 }
 // the coin's return minus Bitcoin's over 63 and 252 days, in % points (the same idea as rsVsBenchmark for stocks)
 function rsAgainst(bars,ix){
  if(!ix?.length||bars.length<64)return null;const at=t=>{let lo=0,hi=ix.length-1,k=-1;while(lo<=hi){const m=lo+hi>>1;if(ix[m].time<=t+43200){k=m;lo=m+1;}else hi=m-1;}return k>=0?ix[k].close:null;};
  const ret=n=>{if(bars.length<=n)return null;const a=bars.at(-1-n),b=bars.at(-1),x=at(a.time),y=at(b.time);return x&&y?((b.close/a.close)-(y/x))*100:null;};
  const r63=ret(63),r252=ret(252);return r63==null&&r252==null?null:{rsVsBenchmark63:r63,rsVsBenchmark252:r252};
 }
 function paintMessage(text){view.replaceChildren(el('p','jd-dim',text));}
 const fmt=v=>priceText(v,kr());
 function alertBox(a){const box=el('div','jd-alert');box.append(el('small',null,l10n('judgment.marketSnapshot')));return box;}
 let held=null,heldPaint=false,viewOpen=false;
 // 3.3.23: the 표시 설정 switch lives in the tab header next to 판정 드론 (verdict-panel.mjs puts it there); one element, kept across paints
 const viewGear=el('button','vd-viewgear');viewGear.type='button';viewGear.onclick=()=>{viewOpen=!viewOpen;paint();};
 const paintGear=()=>{const VW=viewText();viewGear.textContent='⚙';viewGear.title=VW.title;viewGear.setAttribute('aria-label',VW.title);viewGear.setAttribute('aria-pressed',String(viewOpen));viewGear.hidden=!result?.ok;};// the select / text box in use; paint() waits for it
 view.addEventListener('focusin',e=>{const t=e.target;if(t.tagName==='SELECT'||t.tagName==='TEXTAREA'||t.tagName==='INPUT'&&t.type!=='checkbox')held=t;});
 view.addEventListener('mousedown',e=>{if(e.target.tagName==='SELECT')held=e.target;});// a click opens the list before focus arrives
 view.addEventListener('focusout',e=>{if(e.target!==held)return;held=null;if(heldPaint){heldPaint=false;setTimeout(paint,0);}});
 view.addEventListener('change',e=>{if(e.target===held&&e.target.tagName==='SELECT')held=null;},true);// capture: before the select's own handler repaints
 // whose method the verdict follows: one compact dropdown (master · method), also on the start screen
 function lensCards(onPick){
  const T=P(),box=el('label','jd-lens-cards'),sel=el('select','jd-lsel');sel.setAttribute('aria-label',T.pickMaster);
  for(const k of LENSES){const o=el('option',null,T.master[k]+' · '+T.method[k]);o.value=k;o.title=judgeText().lensHint?.[k]||'';o.selected=k===pendingLens;sel.append(o);}
  sel.title=judgeText().lensHint?.[pendingLens]||'';
  sel.onchange=()=>{const k=sel.value;if(pendingLens===k)return;pendingLens=k;write(LENS_KEY,pendingLens);sel.title=judgeText().lensHint?.[k]||'';onPick?.(k);};
  box.append(el('span',null,T.lens),sel);return box;
 }
 // Minervini buys only in stage 2: the stage (1 base · 2 advance · 3 top · 4 decline) on a four-step track
 function stageCard(st){
  const T=P(),box=el('div','jd-stage s'+st.n),hd=el('div','jd-stage-hd');hd.append(el('small',null,st.label),el('b',null,st.name));box.append(hd);
  const track=el('div','jd-stage-track');for(let k=1;k<=4;k++){const c=el('span',k===st.n?'on':'');c.append(el('i',null,String(k)),el('em',null,T.stageShort[k-1]));track.append(c);}box.append(track);
  // 3.3.22: the last six months as a strip in the chart indicator's colours, one segment per stage stretch
  if(st.trail?.length){const strip=el('div','jd-stage-trail');strip.title=st.trailLabel||'';let k=0;while(k<st.trail.length){let j=k;while(j+1<st.trail.length&&st.trail[j+1]===st.trail[k])j++;const seg=el('span','t'+st.trail[k]);seg.style.flexGrow=String(j-k+1);if(j-k+1>=12&&st.trail[k])seg.textContent=String(st.trail[k]);strip.append(seg);k=j+1;}box.append(strip,el('small','jd-stage-trail-cap',st.trailLabel||''));}
  box.append(el('p',null,st.text));for(const n of [st.note,st.approx])if(n)box.append(el('p','jd-dim',n));if(st.coinNote)box.append(el('p','jd-dim jd-warn',st.coinNote));
  return box;
 }
 function paint(){
  if(held?.isConnected&&view.contains(held)){heldPaint=true;return;}held=null;
  const T=P(),J=judgeText(),r=result;view.replaceChildren();
  if(!embeddedControls)view.append(lensCards());
  const top=el('div','jd-top jd-runrow'),again=el('button','jd-run',T.run);again.type='button';again.onclick=()=>void collect(true);
  top.append(again,el('small',null,T.asOf+' '+dateOf(data.bars.at(-1).time)+' · '+data.bars.length+T.barsUsed));if(!embeddedControls)view.append(top);
  if(data.marketAlert&&data.marketAlert.job?.state!=='done')view.append(alertBox(data.marketAlert));
  if(data.finLoading)view.append(el('p','jd-dim jd-warn',T.finLoading));
  if(!r?.ok){paintGear();view.append(el('p','jd-dim',r?.reason||T.noBars));return;}
  if(r.lensNote)view.append(el('p','jd-dim jd-warn',r.lensNote));
  /* 3.3.22: display options (judge-view.mjs): the score board, which blocks show, their order, compact or full.
     The blocks of the summary card that follow one another share one card; grounds, AI and facts stand on their own. */
  const VS=loadView(),VW=viewText();paintGear();
  // in the 판정 tab the switch sits in the header (viewGear); a view without that header keeps its own row
  if(!embeddedControls){const vb=el('div','jd-viewbar'),gear=el('button','jd-viewbtn'+(viewOpen?' on':''),'⚙ '+(viewOpen?VW.close:VW.open));gear.type='button';gear.onclick=()=>{viewOpen=!viewOpen;paint();};vb.append(gear);view.append(vb);}
  if(viewOpen)view.append(viewPanel(VS,()=>paint()));
  view.classList.toggle('jd-compact',VS.density==='compact');
  /* 1. the conclusion: the call, the direction on a 1-10 scale with entry and confidence, what to do now, the plan as a
     price ladder and the chart buttons (3.3.15: each fact is said once; the why lives in 근거 below) */
  const V=VT(),sm=summaryOf(r),B={};
  B.dec=()=>{const d=document.createDocumentFragment();d.append(el('b','jd-dec d-'+r.decision,sm.line),el('p',null,sm.say));return d;};
  B.gauge=()=>VS.gauge==='bar'?meterBox(r,V,T):scoreBoard(r,V,T,VS.gauge);
  B.todo=()=>{const todo=el('div','jd-todo');todo.append(el('b',null,T.todo),el('span',null,sm.todo));if(r.action==='watch'&&r.whyWatch.length)todo.append(el('small',null,T.whyWatch+': '+r.whyWatch.join(' · ')));return todo;};
  B.plan=()=>r.plan?ladderBox(r,V,T,J):null;
  // 3.3.25: the 표시 설정 stage rule; strict reads the book rules with the market index for RS
  B.stage=()=>{const st=VS.stageRule==='strict'?stageOf(data.bars,isCrypto(data.symbol),{rule:'strict',index:data.index?.symbol!==data.symbol?data.index?.bars:null}):r.sepaStage;return st?stageCard(st):null;};   // 3.3.22: every style (the same stage as the 스테이지 단계 박스 chart indicator)
  B.actions=()=>{const d=document.createDocumentFragment();
   const marks=el('div','jd-actions'),mk=el('button','jd-btn',T.marks),um=el('button','jd-btn',T.unmark);mk.type=um.type='button';mk.onclick=()=>drawMarks();um.onclick=()=>{clearBoxes(false);lastMarks=null;setStatus(P().unmarked);paint();};marks.append(mk);
   if(r.plan){const bx=el('button','jd-btn'+(r.ready?' primary':''),r.ready?T.draw:T.drawWait);bx.type='button';bx.onclick=()=>drawBox(r.plan,!r.ready);marks.append(bx);}
   const LT=lensText(),on=lensStudies().length,ind=el('button','jd-btn',on?LT.hide:LT.show(J.lens[lens]));ind.type='button';ind.title=LT.what[lens]||'';ind.onclick=()=>{toggleLensStudies();paint();};marks.append(ind,um,el('span','jd-status',status));d.append(marks);
   if(on)d.append(el('p','jd-dim',LT.what[lens]||''));
   const ml=marksList();if(ml)d.append(ml);return d;};
  /* 2. the why: three tiles (market, stock, spot), what helps and what hurts, what blocks an entry, then every item once */
  B.grounds=()=>groundsBox(r,V,T);
  /* 3. the AI review of this first verdict: the tools folded (closed at first), the answer always shown */
  B.ai=()=>{const d=document.createDocumentFragment();d.append(...aiBox());return d;};
  /* 4. the numbers behind it, folded: key prices, support and resistance, the trend template checklist (verdict-panel.mjs fills evidence) */
  B.facts=()=>{const f=r.facts,grid=el('div','jd-facts'),fact=(a,b)=>grid.append(el('b',null,a),el('span',null,b));
   fact(T.high52,fmt(f.high52)+' ('+f.fromHigh52+'%)');fact(T.low52,fmt(f.low52)+' (+'+f.fromLow52+'%)');fact(T.ma,[f.sma50,f.sma150,f.sma200].map(fmt).join(' · '));
   fact(T.slope,(f.sma200Slope1m??'-')+'% · '+(f.sma200Slope5m??'-')+'%');fact(T.atr,fmt(f.atr)+' ('+f.atrPct+'%)');
   fact(T.supports,f.supports.map(l=>fmt(l.price)+' '+l.name).join(' · ')||'-');fact(T.resistances,f.resistances.map(l=>fmt(l.price)+' '+l.name).join(' · ')||'-');
   const fx=el('div','jd-factsbox');fx.append(grid,evidence);return fold(FACTS_KEY,'0',V.facts,fx);};
  let card=null,basisShown=false;
  const basisNote=()=>{if(basisShown)return;basisShown=true;const basis=companyBasis(data.symbol,data.exchange);if(basis.kind!=='company')view.append(el('p','company-basis',l10n('company.basis.'+basis.kind,{symbol:basis.symbol})));};
  for(const k of VS.order){
   if(VS.off.includes(k))continue;const node=B[k]?.();if(!node)continue;
   if(CARD_BLOCKS.has(k)){if(!card){card=el('div','jd-sum');view.append(card);}card.append(node);}
   else{if(card)basisNote();card=null;view.append(node);}
  }
  basisNote();
  view.append(extraFold('sctr'),extraFold('season'));
  view.append(el('p','jd-dim jd-disc',T.disclaimer));
 }
 // 3.3.29: trend rank and seasonality folds; each symbol is asked once per session (the main process caches by day)
 const extraCache=new Map();
 function extraFold(kind){
  const lang=language==='en'?'en':'ko',sym=data.symbol,key=kind+'|'+sym,box=el('div','jd-extra');
  const title=kind==='sctr'?(lang==='en'?'Trend rank':'추세 순위'):(lang==='en'?'Seasonality (monthly)':'계절성 (월별)');
  const draw=v=>kind==='sctr'?renderSctr(box,v,{lang}):renderSeasonality(box,v,{lang});
  let job=extraCache.get(key);
  if(!job){job=(kind==='sctr'?call('sctr',{symbol:sym,bars:(data.bars||[]).slice(-300).map(b=>({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume}))}):call('seasonality',{symbol:sym})).then(v=>({v}),e=>({v:kind==='sctr'?{reason:String(e?.message||e)}:{error:{message:String(e?.message||e)}}}));extraCache.set(key,job);}
  if(kind==='sctr')box.append(el('p','jd-dim',lang==='en'?'Ranking…':'추세 순위 계산 중…'));else draw(null);const settle=p=>p.then(({v})=>{if(!box.isConnected||data?.symbol!==sym)return;draw(v);if(kind==='sctr'&&v?.pending)setTimeout(()=>{if(!box.isConnected||data?.symbol!==sym)return;const again=call('sctr',{symbol:sym,bars:(data.bars||[]).slice(-300).map(b=>({time:b.time,close:b.close}))}).then(v=>({v}),e=>({v:{reason:String(e?.message||e)}}));extraCache.set(key,again);settle(again);},15000);});settle(job);
  return fold(kind==='sctr'?'desktop.judge.sctr':'desktop.judge.season','1',title,box);
 }
 // 3.3.22: the half-circle gauge or the rose in place of the ten cells, with the same entry / confidence stats under it
 function scoreBoard(r,V,T,kind){
  const box=el('div','jd-meter jd-board-'+kind),sc=signed(r.score,r.side);
  box.append(kind==='rose'?roseGauge(r,sc,v=>signed(v,r.side)??'-'):semiGauge(r,sc),meterStats(r,T));return box;
 }
 // the direction as ten cells from short (1, red) to long (10, green), the cell of the long score lit; entry fit and
 // confidence as two small gauges under it
 function meterBox(r,V,T){
  const box=el('div','jd-meter'),L=Math.max(0,Math.min(100,r.direction?.long??50)),n=Math.max(1,Math.min(10,Math.ceil(L/10))),hd=el('div','jd-mhead');
  hd.append(el('small',null,T.dirScore),el('b','jd-mval '+(L>=55?'l':L<=45?'s':'n'),signed(r.score,r.side)??'-'));
  const cells=el('div','jd-cells');for(let k=1;k<=10;k++)cells.append(el('span','c'+k+(k===n?' on':''),String(k)));
  cells.title=T.longShort(signed(r.direction.long,'long'),signed(r.direction.short,'short'))+(r.votesText?'\n'+r.votesText:'');
  const ends=el('div','jd-mends');ends.append(el('span',null,V.short),el('span',null,V.aside),el('span',null,V.long));
  box.append(hd,cells,ends,meterStats(r,T));return box;
 }
 function meterStats(r,T){
  const stats=el('div','jd-stats'),stat=(label,value,sub,extra,title)=>{const s=el('div','jd-stat'),top=el('div');top.append(el('b',null,value??'-'),el('em',null,sub||''));s.append(el('small',null,label),top,extra);if(title)s.title=title;return s;};
  const gb=el('div','jd-gbar'),gf=el('i',r.ready?'ready':'');gf.style.width=Math.max(0,Math.min(100,r.entryScore??0))+'%';gb.append(gf);
  const dots=el('div','jd-dots'),lit=Math.round((r.confidence??0)/20);for(let k=1;k<=5;k++)dots.append(el('i',k<=lit?'on':''));
  stats.append(stat(T.entryScore,r.entryScore,r.ready?T.ready:T.notReady,gb),stat(T.confidence,r.confidence,r.confidenceText,dots,r.confidenceWhy));
  return stats;
 }
 // the plan as a price line: stop on the left, entry, then the targets; red = what is risked, green = what is aimed for
 function ladderBox(r,V,T,J){
  const p=r.plan,box=el('div','jd-ladder'+(r.ready?'':' wait')),far=p.target2??p.target,span=(far-p.stop)||1,at=v=>Math.max(0,Math.min(100,(v-p.stop)/span*100));
  const pc=v=>{const x=(v/p.entry-1)*100;return (x>=0?'+':'')+x.toFixed(1)+'%';};
  const h=el('div','jd-lhead');h.append(el('b',null,!r.ready?(p.waiting?T.planWait:T.planRef):T.plan),el('small',null,T.rr+' 1 : '+p.rr));box.append(h);
  const track=el('div','jd-ltrack'),e=at(p.entry),risk=el('i','risk'),gain=el('i','gain');risk.style.width=e+'%';gain.style.left=e+'%';gain.style.width=(100-e)+'%';track.append(risk,gain);
  const side=(p.direction==='long'?J.plan.long:J.plan.short)+' '+T.entry,sg=p.direction==='long'?1:-1;
  const pts=[{k:'stop',name:T.stop,v:p.stop,sub:pc(p.stop),why:p.why.join(', ')},{k:'entry',name:side,v:p.entry,sub:p.waiting&&p.price?(sg*(p.entry-p.price)>=0?'+':'')+((p.entry/p.price-1)*100).toFixed(1)+'% '+V.away:'',why:p.how},{k:'tgt',name:T.target,v:p.target,sub:pc(p.target),why:p.targetName}];
  if(p.target2!=null)pts.push({k:'tgt',name:T.target2,v:p.target2,sub:pc(p.target2),why:p.target2Name});
  if(p.waiting&&p.price!=null&&p.price!==p.entry){const now=el('i','jd-ltick now');now.style.left=at(p.price)+'%';now.title=V.now+' '+fmt(p.price);track.append(now);}
  // the labels keep a minimum gap so close prices stay readable; the ticks stay at the real prices
  const G=Math.min(30,92/pts.length),xs=pts.map(x=>at(x.v));for(let i=1;i<xs.length;i++)xs[i]=Math.max(xs[i],xs[i-1]+G);xs[xs.length-1]=Math.min(xs[xs.length-1],100);for(let i=xs.length-2;i>=0;i--)xs[i]=Math.min(xs[i],xs[i+1]-G);
  const labs=el('div','jd-llabs');
  pts.forEach((x,i)=>{const t=el('i','jd-ltick '+x.k);t.style.left=at(x.v)+'%';t.title=x.name+' '+fmt(x.v)+(x.why?' · '+x.why:'');track.append(t);
   const lab=el('div','jd-llab '+x.k),pos=Math.max(0,Math.min(100,xs[i]));lab.style.left=pos+'%';lab.style.transform='translateX(-'+pos+'%)';lab.title=t.title;lab.append(el('small',null,x.name),el('b',null,fmt(x.v)),el('em',null,x.sub||''));labs.append(lab);});
  box.append(track,labs);return box;
 }
 // 근거: three tiles (market, stock, spot), what helps and what hurts, what blocks an entry, then every item once
 function groundsBox(r,V,T){
  const R=RT(),neg=r.side==='short',nm=it=>neg&&R.shortName?.[it.key]||it.name,box=el('div','jd-grounds');box.append(el('h4',null,V.grounds));
  const lvl=s=>s==null?'none':s>=65?'up':s<40?'down':'mid',word=k=>V.level[k];
  const tiles=el('div','jd-tiles'),tile=(label,value,k,sub,title)=>{const t=el('div','jd-tile '+k);t.append(el('small',null,label),el('b',null,value),el('em',null,word(k)+(sub?' · '+sub:'')));if(title)t.title=title;tiles.append(t);};
  const mk=r.items.find(x=>x.key==='market');if(mk)tile(nm(mk),mk.score==null?'-':neg?signed(mk.score,'short'):String(mk.score),lvl(mk.score),'',mk.text);
  const gradeLvl=g=>/^[SA]/.test(g)?'up':/^B/.test(g)?'mid':'down',sepa=data.sepa,tech=data.tech;
  if(sepa?.grade)tile(V.stock+' (SEPA)',sepa.grade+' · '+sepa.score,gradeLvl(sepa.grade),'',[sepa.headline,...(sepa.caps||[])].filter(Boolean).join('\n'));
  if(tech?.ok)tile(V.spot,tech.grade+' · '+tech.score,gradeLvl(tech.grade),tech.state||'',(tech.stateReasons||[]).map(plainReason).join('\n'));
  if(tiles.children.length)box.append(tiles);
  const used=r.items.filter(x=>x.weight>0),off=r.items.filter(x=>!x.weight&&x.group==='direction');
  const chips=(label,cls,list)=>{if(!list.length)return;const d=el('div','jd-sumrow '+cls);d.append(el('small',null,label));for(const it of list){const c=el('span','jd-chip',nm(it));c.title=it.text||'';d.append(c);}box.append(d);};
  chips(V.strong,'up',used.filter(x=>x.score>=65));chips(V.weak,'down',used.filter(x=>x.score!=null&&x.score<40));chips(V.missing,'miss',used.filter(x=>x.score==null));
  if(r.gates.length){const ul=el('ul','jd-gates');ul.setAttribute('aria-label',T.gates);for(const g of r.gates)ul.append(el('li',null,g));box.append(ul);}
  if(r.warnings.length){const ul=el('ul','jd-cautions');ul.setAttribute('aria-label',T.warnings);for(const g of r.warnings)ul.append(el('li',null,g));box.append(ul);}
  for(const g of ['direction','entry']){
   const list=used.filter(x=>x.group===g&&x.score!=null);if(!list.length)continue;
   const t=el('div','jd-tbl'),hd=el('div','jd-thead');hd.append(el('b',null,r.groups[g]),el('small',null,V.legend));t.append(hd);
   for(const it of list){const rw=el('div','jd-trow'),bar=el('div','jd-dbar'),d=Math.max(-50,Math.min(50,it.score-50)),fill=el('i',d>=0?'up':'down');fill.style.left=(d>=0?50:50+d)+'%';fill.style.width=Math.abs(d)+'%';bar.append(fill);
    rw.append(el('span','nm',nm(it)),bar,el('b',null,neg?signed(it.score,'short'):String(it.score)),el('em',null,it.weight+'%'));t.append(rw);if(it.text)t.append(el('div','jd-tnote',it.text));}
   box.append(t);
  }
  if(off.length)box.append(el('p','jd-dim jd-off',R.off+off.map(nm).join(', ')));
  return box;
 }
 // ---- AI review: the app AI (CLI) when one is connected, otherwise an AI site and a pasted answer; kept per symbol
 let aiRun=null,aiStatusData=null,evidence=el('div','jd-evidence');
 const aiEngineOf=st=>{if(!st)return null;const ok={claude:st.claude&&st.claudeAuth?.state==='authenticated',codex:st.codex&&st.codexAuth?.state==='authenticated',grok:!!st.grok?.connected,opencode:!!st.opencode};const want=st.settings?.aiEngine;return ok[want]?want:Object.keys(ok).find(k=>ok[k])||null;};
 const ENGINE_NAME={claude:'Claude',codex:'Codex',grok:'Grok',opencode:'OpenCode'};
 const enginesOf=st=>st?Object.entries({claude:st.claude&&st.claudeAuth?.state==='authenticated',codex:st.codex&&st.codexAuth?.state==='authenticated',grok:!!st.grok?.connected,opencode:!!st.opencode}).filter(([,ok])=>ok).map(([k])=>k):[];
 const pickedEngine=()=>{const list=enginesOf(aiStatusData),want=read(ENGINE_KEY,'');return list.includes(want)?want:aiEngineOf(aiStatusData);};
 // models per engine come from the app's catalog (the same list as the AI tab); the run passes the pick as a per-run model
 let aiModels=null;const loadModels=async()=>{if(aiModels)return aiModels;try{const r=await window.tossDesk.aiModels({refresh:false});aiModels=r?.ok?r.data.models||[]:[];}catch{aiModels=[];}return aiModels;};
 const modelsOf=engine=>(aiModels||[]).filter(m=>m.engine===engine&&m.id&&m.available!==false&&(engine!=='opencode'||m.free||m.tools));
 const defaultModelOf=engine=>({claude:aiStatusData?.settings?.claudeModel,codex:aiStatusData?.configured?.model,grok:aiStatusData?.settings?.grokModel,opencode:aiStatusData?.settings?.opencodeModel}[engine]||'');
 const histWrite=list=>{const per=new Map(),out=[];for(const e of [...list].sort((a,b)=>(b.at||0)-(a.at||0))){const k=e.symbol+'|'+(e.exchange||''),n=per.get(k)||0;if(n>=HIST_PER||out.length>=HIST_MAX)continue;per.set(k,n+1);out.push(e);}
  for(let keep=out.length;keep>0;keep=Math.floor(keep/2)){try{localStorage.setItem(HIST_KEY,JSON.stringify(out.slice(0,keep)));return out.slice(0,keep);}catch{}}return [];};
 const histRead=()=>{let list=null;try{list=JSON.parse(localStorage.getItem(HIST_KEY)||'null');}catch{}if(Array.isArray(list))return list;
  list=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k?.startsWith(AI_KEY))continue;const v=JSON.parse(localStorage.getItem(k)||'null'),sym=k.slice(AI_KEY.length);if(v&&(v.text||v.error))list.push({...v,id:'old-'+sym,symbol:sym});}}catch{}
  return histWrite(list);};
 const sameSym=(e,symbol,exchange)=>e.symbol===symbol&&(!e.exchange||!exchange||e.exchange===exchange);
 const savedAi=(symbol,exchange)=>histRead().find(e=>sameSym(e,symbol,exchange))||null;
 // the chart moved to another symbol than the one judged: the AI result is hidden (checked once a second, repainted on a change)
 const chartOther=()=>{const w=selectedWidget();return !!(w&&data&&(w.symbol()!==data.symbol||w.exchange()!==data.exchange));};
 let histOpen=null,wasOther=false;const otherTimer=setInterval(()=>{if(!result||!data)return;const o=chartOther();if(o!==wasOther){wasOther=o;paint();}},1000);
 addEventListener('beforeunload',()=>clearInterval(otherTimer),{once:true});
 const dayText=t=>{if(t==null)return '-';if(typeof t==='object'&&t.year)return t.year+'-'+String(t.month).padStart(2,'0')+'-'+String(t.day).padStart(2,'0');if(typeof t==='string')return t.slice(0,10);
  const d=new Date(t<1e12?t*1000:t),z=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate());};
 const stamp=t=>{const d=new Date(t||Date.now()),z=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+' '+z(d.getHours())+':'+z(d.getMinutes());};
 const srcText=a=>{const T=P();return a.source==='site'?T.aiSite+(a.site?' · '+a.site:''):(ENGINE_NAME[a.engine]||a.engine||T.aiApp)+(a.model?' · '+a.model:'');};
 function aiBox(){
  const T=P(),X=AX(),box=el('div','jd-ai'),sym=data.symbol;box.append(el('p','jd-dim',T.aiHint));
  const running=aiRun&&aiRun.symbol===sym&&!aiRun.done,engines=enginesOf(aiStatusData);
  const check=(key,label)=>{const l=el('label','jd-check'),c=el('input');c.type='checkbox';c.checked=read(key,'0')==='1';c.onchange=()=>write(key,c.checked?'1':'0');l.append(c,el('span',null,label));return [l,c];};
  /* 1. the app's own AI: engine, model, run */
  const app=el('div','jd-route');app.append(el('div','jd-route-h',X.app));
  if(engines.length){
   const engine=pickedEngine(),row=el('div','jd-route-row'),eng=el('select'),mdl=el('select');eng.title=X.engine;mdl.title=X.model;
   for(const k of engines){const o=el('option',null,ENGINE_NAME[k]||k);o.value=k;eng.append(o);}eng.value=engine;
   const fill=()=>{const e=eng.value;mdl.replaceChildren();
    const d=el('option',null,X.defModel(defaultModelOf(e)));d.value='';mdl.append(d);for(const m of modelsOf(e)){const o=el('option',null,(m.name||m.id)+(m.costLabel?' · '+m.costLabel:''));o.value=m.id;mdl.append(o);}
    const saved=read(MODEL_KEY+e,'');mdl.value=[...mdl.options].some(o=>o.value===saved)?saved:'';};
   fill();if(!aiModels)void loadModels().then(()=>{if(mdl.isConnected)fill();});
   eng.onchange=()=>{write(ENGINE_KEY,eng.value);fill();};mdl.onchange=()=>write(MODEL_KEY+eng.value,mdl.value);
   const [img,chk]=check(IMG_KEY,X.imgApp);
   const run=el('button','jd-btn jd-go'+(running?' jd-busy':''),running?T.aiRunning((ENGINE_NAME[aiRun.engine]||aiRun.engine)+(aiRun.model?' · '+aiRun.model:'')):X.run);run.type='button';run.disabled=!!running;
   if(running){box.classList.add('busy');box.style.setProperty('--jd-t',-((Date.now()-(aiRun.at||Date.now()))%1600)+'ms');}   // the panel repaints while the answer streams: keep the animation phase
   run.onclick=()=>void runAi(eng.value,chk.checked,mdl.value);row.append(eng,mdl,el('span','jd-sp'),run);
   if(running){const stop=el('button','jd-btn',T.aiStop);stop.type='button';stop.onclick=()=>void window.tossDesk.aiCancel({runId:aiRun.id});row.append(stop);}
   app.append(row,img,el('p','jd-route-tip',X.appHint));
  }else app.append(el('p','jd-route-tip jd-warn',aiStatusData?T.aiNoCli:''));
  box.append(app);
  /* 2. an AI site in the browser: the bundle goes through the clipboard, the answer comes back by pasting */
  const web=el('div','jd-route');web.append(el('div','jd-route-h',X.site));
  const row=el('div','jd-route-row'),site=el('select'),go=el('button','jd-btn'+(engines.length?'':' jd-go'),X.copyOpen);
  site.title=T.site;for(const [id,name] of AI_SITES){const o=el('option',null,name);o.value=id;site.append(o);}site.value=AI_SITES.some(([id])=>id===read(SITE_KEY,''))?read(SITE_KEY,''):'aiChatgpt';site.onchange=()=>write(SITE_KEY,site.value);
  const [simg,schk]=check(IMG_SITE_KEY,X.imgSite);
  go.type='button';go.onclick=()=>void sendToSite(site.value,schk.checked);row.append(site,el('span','jd-sp'),go);web.append(row,simg);
  if(step2){const b=el('button','jd-btn jd-go',T.step2);b.type='button';b.onclick=()=>void copyImage();const a2=el('div','jd-route-row');a2.append(b);web.append(a2);}
  web.append(el('p','jd-route-tip',X.siteHint));
  const paste=el('details','jd-paste'),ta=el('textarea'),save=el('button','jd-btn',T.aiPasteSave);paste.append(el('summary',null,T.aiPaste),el('p','jd-dim',T.aiPasteHint),ta);ta.rows=5;save.type='button';
  save.onclick=()=>{const text=ta.value.trim();if(!text)return;storeAi(aiCtx(),{text,source:'site',site:AI_SITES.find(([k])=>k===site.value)?.[1]||''});ta.value='';setStatus(T.aiSaved);paint();};paste.append(save);web.append(paste);
  box.append(web);
  /* the answer: the running one, or the last one kept for this symbol */
  const other=chartOther();wasOther=other;
  const a=running?{...aiRun.ctx,text:aiRun.text,source:'app',engine:aiRun.engine,model:aiRun.model,image:aiRun.image,at:aiRun.at,live:true}:other?null:savedAi(sym,data.exchange);
  const ai=fold(AI_OPEN_KEY,'0',T.aiTitle,box,!!running);ai.classList.add('jd-aifold');
  const out=[ai];if(running)out.push(el('p','jd-dim jd-ai-log',aiRun.log||''));
  if(a?.text||a?.error||a?.live)out.push(aiAnswer(a));
  else if(other&&!running)out.push(el('p','jd-ai-other',HT().other(selectedWidget().symbol(),data.symbol)));
  out.push(histBox(a?.live?null:a?.id));
  return out;
 }
 function aiCtx(){const r=result,p=r?.plan;return {symbol:data.symbol,exchange:data.exchange,name:data.name,interval:'1d',barTime:data.bars?.at(-1)?.time??null,app:{line:r?.decisionText,stage:r?.stage,entry:p?.entry??null,stop:p?.stop??null,target:p?.target??null}};}
 function storeAi(ctx,v){const kept={...ctx,...v,id:crypto.randomUUID(),at:Date.now()};histWrite([kept,...histRead()]);histOpen=null;return kept;}
 // past answers, newest first: this symbol only unless 모든 종목 is on; a row opens its answer under it
 function histBox(shown){
  const H=HT(),T=P(),all=read(HIST_ALL_KEY,'0')==='1',list=histRead().filter(e=>e.id!==shown&&(all||sameSym(e,data.symbol,data.exchange))),body=el('div','jd-hist');
  const l=el('label','jd-check'),c=el('input');c.type='checkbox';c.checked=all;c.onchange=()=>{write(HIST_ALL_KEY,c.checked?'1':'0');paint();};l.append(c,el('span',null,H.all));body.append(l);
  if(!list.length)body.append(el('p','jd-dim',H.empty));
  for(const e of list){const row=el('button','jd-hist-row'+(e.id===histOpen?' on':'')),x=parseAi(e.text||'');row.type='button';
   row.append(el('span','d',stamp(e.at)),el('b',null,e.symbol),el('span','i',H.daily+' '+dayText(e.barTime)),el('span','s',srcText(e)),e.error||x.agree?el('span','jd-agree a-'+(e.error?'none':x.agree),e.error?H.failed:T.agree[x.agree]):el('span'));
   row.onclick=()=>{histOpen=histOpen===e.id?null:e.id;paint();};body.append(row);if(e.id===histOpen)body.append(aiAnswer(e,{history:true}));}
  const d=fold(HIST_OPEN_KEY,'0',H.title(list.length),body);d.classList.add('jd-histfold');return d;
 }
 function aiAnswer(a,opt={}){
  const T=P(),H=HT(),out=el('div','jd-answer'+(opt.history?' jd-hist-ans':'')),x=parseAi(a.text),app=a.app||{line:result?.decisionText,stage:result?.stage,entry:result?.plan?.entry,stop:result?.plan?.stop,target:result?.plan?.target};
  const at=H.ran+' '+stamp(a.at),symbol=a.symbol||data.symbol,subj=el('div','jd-ans-subj');
  subj.append(el('b',null,symbol),el('span',null,[a.name&&a.name!==symbol?a.name:'',a.exchange||''].filter(Boolean).join(' · ')),el('small',null,H.daily+' · '+H.basis(dayText(a.barTime))));out.append(subj);
  const head=el('div','jd-ans-h'),from=el('div','jd-ans-from');
  from.append(el('b',null,srcText(a)),el('small',null,at+(a.image==='sent'?' · '+T.imgSent:a.image==='failed'?' · '+T.imgFailed:'')));
  head.append(from);if(a.text&&(!a.live||x.found))head.append(el('span','jd-agree a-'+(x.agree||'none'),T.agree[x.agree||'none']));out.append(head);
  if(x.found){const tb=el('table','jd-cmp'),tr=(cells,tag='td')=>{const r=el('tr');for(const [t,c] of cells)r.append(el(tag,c||null,t??'-'));tb.append(r);};
   tr([['',''],[T.cmp[1],''],[T.cmp[2],'']],'th');
   const diff=(u,v)=>u!=null&&v!=null&&Math.abs(u/v-1)>.005;
   tr([[T.cmpRows.line,'k'],[app.line],[x.stageText,x.stage!=null&&x.stage!==app.stage?'diff':'']]);
   for(const k of ['entry','stop','target'])tr([[T.cmpRows[k],'k'],[app[k]!=null?fmt(app[k]):'-'],[x[k]!=null?fmt(x[k]):'-',diff(x[k],app[k])||(x[k]!=null&&app[k]==null)?'diff':'']]);
   out.append(tb);}
  const body=el('div','jd-ai-text');body.textContent=String(a.text||'').replace(/\[\/?(요약|Summary)\][\s\S]*?\[\/(요약|Summary)\]\s*/i,'').trim()||a.text;out.append(body);
  if(a.error)out.append(el('p','jd-warn',a.error));
  const drawable=!chartOther()&&sameSym(a,data.symbol,data.exchange);
  if(!a.live&&!drawable){const acts=el('div','jd-ans-acts'),del=el('button','jd-btn',H.del);del.type='button';del.onclick=()=>{histWrite(histRead().filter(e=>e.id!==a.id));histOpen=null;paint();};acts.append(el('span','jd-sp'),del);out.append(el('p','jd-route-tip',H.readonly),acts);}
  else if(!a.live){
   const acts=el('div','jd-ans-acts');
   // 진입: the AI's entry / stop / target as a long or short box (the side follows where the stop is)
   const plan=aiPlan(x,app),go=el('button','jd-btn jd-go',T.aiEntry);go.type='button';go.disabled=!plan;go.title=plan?T.aiEntryHint(fmt(plan.entry),fmt(plan.stop),fmt(plan.target)):T.aiNoEntry;
   go.onclick=()=>{if(plan){drawBox(plan,false,false);window.desktopUI?.save?.();setStatus(T.aiEntryDone(fmt(plan.entry)));}};acts.append(go);
   if(x.lines.length){const dl=el('button','jd-btn',T.aiDraw(x.lines.length));dl.type='button';dl.onclick=()=>drawAiLines(x.lines);acts.append(dl);}
   const clr=el('button','jd-btn',T.aiClear);clr.type='button';clr.onclick=()=>{histWrite(histRead().filter(e=>e.id!==a.id));histOpen=null;paint();};acts.append(el('span','jd-sp'),clr);
   out.append(acts);if(!plan)out.append(el('p','jd-route-tip',T.aiNoEntry));
  }
  return out;
 }
 // the AI's own entry plan: entry and stop are needed; without a target it aims at twice the risk
 function aiPlan(x,app){
  const e=x.entry,s=x.stop;if(!(e>0&&s>0)||e===s)return null;const direction=s<e?'long':'short';
  let t=x.target;if(!(t>0)||(direction==='long'?t<=e:t>=e))t=e+(e-s)*2;
  return {direction,entry:e,stop:s,target:t};
 }
 async function runAi(engine,withImage,model=''){
  if(withImage&&!activeWidget()){setStatus(l10n('judgment.selectResultChart'));return;}
  if(!result?.ok||aiRun&&!aiRun.done)return;const T=P(),sym=data.symbol,runId=crypto.randomUUID();
  aiRun={id:runId,symbol:sym,engine,model,text:'',at:Date.now(),done:false,ctx:aiCtx()};paint();
  let attachments;
  try{if(withImage){const cell=window.grid?.active?.(),w=activeWidget();if(result.plan&&w?.draw&&!w.draw.drawings().some(d=>d.props?.source==='judge'))drawMarks();await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)));
    const rc=(cell?.element||w?.root)?.getBoundingClientRect();const shot=rc&&await withTimeout(window.tossDesk.captureData({rect:{x:rc.left,y:rc.top,width:rc.width,height:rc.height}}),5000).catch(()=>null);if(shot?.ok)attachments=[{name:sym+'-chart.png',type:'image/png',data:shot.data.base64}];}}catch{}
  if(withImage)aiRun.image=attachments?'sent':'failed';
  let timer=0;const show=()=>{clearTimeout(timer);timer=setTimeout(()=>{const t=view.querySelector('.jd-ai-text');if(t&&aiRun?.id===runId)t.textContent=aiRun.text;else paint();},120);};
  const off=window.tossDesk.onAiEvent(({runId:id,type,text})=>{if(id!==runId)return;
   if(type==='text'){aiRun.text+=text;show();}
   else if(type==='log'&&!aiRun.text){aiRun.log=String(text||'').trim().split(/\r?\n/).filter(Boolean).pop()?.slice(0,140)||aiRun.log;const l=view.querySelector('.jd-ai-log');if(l)l.textContent=aiRun.log;}
   else if(type==='error'){aiRun.error=((aiRun.error||'')+' '+text).trim().slice(0,400);}
   else if(type==='done'){off();aiRun.done=true;const got=aiRun.text.trim();if(got&&(got.length>200||parseAi(got).found))storeAi(aiRun.ctx,{text:aiRun.text.slice(0,20000),source:'app',engine,model,image:aiRun.image});else storeAi(aiRun.ctx,{text:'',error:T.aiFail+(got||aiRun.error||text||''),source:'app',engine,model,image:aiRun.image});paint();}});
  const r=await window.tossDesk.aiRun({engine,runId,...(model?{model}:{}),prompt:bundle({withBars:true}),attachments});
  if(!r?.ok){off();aiRun.done=true;setStatus(T.aiFail+(r?.error?.message||''));paint();}
 }
 // ---- key levels on the chart (props.source = 'judge'): the two nearest supports and resistances, the 52-week high and low,
 // a volume profile over the last ~6 months, the position box and one balloon with the conclusion. Few on purpose.
 function addMark(w,tool,points,{color,text,dashed,width=1,props={},textColor,bg,fill,align='right'}={}){
  const def=getDrawingTool(tool);if(!def)return null;const style={...(def.defaultStyle||{}),color,lineWidth:width,...(dashed?{lineStyle:'dashed'}:{}),...(fill?{fill:true,fillColor:color,fillOpacity:fill}:{})};
  const d=sanitizeDrawing({tool,points,paneIndex:0,style,...(text?{text:{value:text,color:textColor||color,fontSize:11,bold:false,align,valign:'top',...(bg?{backgroundColor:bg,backgroundOpacity:.95,border:true,borderColor:color}:{})}}:{}),props:{source:'judge',...props},intervals:{from:w.interval(),to:w.interval()}});
  return d?w.draw.add({...d,id:'judge-'+crypto.randomUUID()}):null;
 }
 // labels for horizontal lines: right-aligned to the last bar, one row per line; when two prices sit closer than a text row,
 // the later label moves one column to the left (a horizontal line draws no text of its own, so this is the only name it has)
 function placeLabels(w,labels){
  if(!labels.length)return;const c=w.chart,bars=w.series.getData(),t0=bars.at(-1)?.time;if(!t0)return;
  const ctx=document.createElement('canvas').getContext('2d');ctx.font='11px "Segoe UI","Malgun Gothic",sans-serif';
  // right edge: the last bar, but left of the volume profile when the chart shows one (it takes the right part of the pane)
  let plotW=Infinity;try{plotW=Math.min(...(c.priceAxisLayout()||[]).filter(x=>x.side==='right').map(x=>x.x));}catch{}
  const vp=c.indicators?.().find(i=>i.indicatorId===VP_ID&&i.visible?.()!==false),vpW=vp&&Number.isFinite(plotW)?plotW*(Number(vp.settings().width)||20)/100+8:0;
  const right=Math.min(c.timeToCoordinate?.(t0)??Infinity,Number.isFinite(plotW)?plotW-vpW:Infinity),gap=8;
  const rows=labels.map(l=>({...l,y:c.priceToCoordinate?.(l.price),width:ctx.measureText(l.text).width+gap})).sort((a,b)=>(a.y??0)-(b.y??0));
  const cols=[];// per column: the y of labels placed in it
  for(const r of rows){let k=0;while(Number.isFinite(r.y)&&(cols[k]||[]).some(y=>Math.abs(y-r.y)<15))k++;(cols[k]=cols[k]||[]).push(r.y);r.col=k;}
  const widest=Math.max(...rows.map(r=>r.width));
  for(const r of rows){
   let time=null;if(Number.isFinite(right)){const x=right-widest*(r.col+1);time=c.coordinateToTime?.(x);}
   if(!Number.isFinite(time)){const at=Math.max(0,bars.length-1-30*(r.col+1));time=bars[at].time;}
   addMark(w,'text',[{time,price:r.price}],{color:r.color,text:r.text,props:{kind:r.kind}});
  }
 }
 let lastMarks=null;// {symbol, items:[{color, dashed, title, why}]} of the last 'draw key levels' on the active chart
 const whyOf=(l,below)=>{const M=MK(),k=l.kinds||[],main=below?['low52','swingLow','node','swingHigh'].find(x=>k.includes(x)):['high52','swingHigh','node','swingLow'].find(x=>k.includes(x));
  const why=(main==='swingHigh'&&below)||(main==='swingLow'&&!below)?M.flip[main]:M.kind[main]||'';return why+((l.touch||1)>1?' · '+M.touch(l.touch):'');};
 // only the few lines a person needs: the support and the resistance that matter most near the price, the 52-week high / low when
 // close, and the volume profile of what is on screen (an indicator, see volume-profile.mjs). A price within 0.4 ATR of a line already drawn
 // is left out so the lines never bunch up.
 const VP_TAG='#f0c041';// the POC color of a profile the 판정 tab added (so '그린 것 지우기' takes only that one away)
 function drawMarks(){
  const w=activeWidget(),r=result;if(!w){setStatus(l10n('judgment.selectResultChart'));return;}if(!w.draw||!r?.ok)return;const T=P(),M=MK(),f=r.facts,bars=w.series.getData(),t0=bars.at(-1)?.time??data.bars.at(-1).time,px=bars.at(-1)?.close??r.price,atr=f.atr||px*.02;clearBoxes(false);let n=0;const items=[],labels=[],drawn=[];
  let vp=null;try{vp=profileOf(w);}catch{}
  const covered=price=>drawn.some(v=>Math.abs(v-price)<atr*.4);
  const line=(price,text,color,dashed,why)=>{if(!Number.isFinite(price)||covered(price)||!addMark(w,'horizontal-line',[{time:t0,price}],{color,dashed,props:{kind:'level'}}))return;n++;drawn.push(price);labels.push({price,text,color,kind:'label'});items.push({color,dashed,title:text,why});};
  // the level that matters most: among those within 4 ATR the one with the most reasons behind it, the nearer one on a tie
  const best=list=>[...list].filter(l=>Math.abs(l.price-px)<=atr*4).sort((a,b)=>(b.touch||1)-(a.touch||1)||Math.abs(a.price-px)-Math.abs(b.price-px))[0]||list[0];
  const sup=best(f.supports),res=best(f.resistances);
  if(sup)line(sup.price,T.sup+' '+fmt(sup.price)+' · '+sup.name,'#3fbf9f',false,M.sup+' — '+whyOf(sup,true));
  if(res)line(res.price,T.res+' '+fmt(res.price)+' · '+res.name,'#e36b6b',false,M.res+' — '+whyOf(res,false));
  // the 52-week high and low only when the price is within 10% of them
  const reach=v=>Math.abs(v/px-1)<.1;if(reach(f.high52))line(f.high52,T.hi52+' '+fmt(f.high52),'#9a9a9a',true,M.hi52);if(reach(f.low52))line(f.low52,T.lo52+' '+fmt(f.low52),'#9a9a9a',true,M.lo52);
  // the volume profile of the bars on screen: the chart's own indicator, added when the chart does not have one
  try{if(!w.chart.indicators().some(i=>i.indicatorId===VP_ID))w.chart.addIndicator(VP_ID,{pocColor:VP_TAG});
   items.push({color:'#6b7a99',profile:true,title:M.profile.split(':')[0],why:M.profile.split(': ').slice(1).join(': ')+(vp?' · POC '+fmt(vp.poc)+' · '+M.va+' '+fmt(vp.val)+' ~ '+fmt(vp.vah):'')});n++;}catch{}
  placeLabels(w,labels);lastMarks={symbol:data.symbol,items};
  window.desktopUI?.save?.();setStatus(T.marked(n));paint();
 }
 // the list under the buttons: one row per drawn mark with its color and why it is there
 function marksList(){
  const w=activeWidget();if(!lastMarks||lastMarks.symbol!==data?.symbol||!(w?.draw?.drawings().some(d=>d.props?.source==='judge'&&d.props?.kind!=='box')||w?.chart?.indicators().some(i=>i.indicatorId===VP_ID)))return null;
  const box=el('div','jd-marks');box.append(el('h5',null,MK().title));
  for(const m of lastMarks.items){const row=el('div','jd-mark'),sw=el('i');sw.className=m.profile?'pf':m.dashed?'dash':'';sw.style.borderColor=m.color;if(m.profile)sw.style.background=m.color;
   const tx=el('div');tx.append(el('b',null,m.title),el('span',null,m.why));row.append(sw,tx);box.append(row);}
  return box;
 }
 function lensStudies(){const w=activeWidget();if(!w?.chart?.indicators)return [];const want=LENS_STUDIES[lens]||[];return w.chart.indicators().filter(i=>want.some(x=>x.id===i.indicatorId&&Object.entries(x.set).every(([k,v])=>i.settings?.()[k]===v)));}
 function toggleLensStudies(){
  const w=activeWidget();if(!w?.chart?.addIndicator)return;const have=lensStudies();
  if(have.length){for(const i of have)w.chart.removeIndicator(i.id);window.desktopUI?.save?.();setStatus(lensText().removed);return;}
  // other styles' sets go first so the chart shows one style at a time
  for(const [k,list]of Object.entries(LENS_STUDIES))if(k!==lens)for(const i of w.chart.indicators())if(list.some(x=>x.id===i.indicatorId&&Object.entries(x.set).every(([a,v])=>i.settings?.()[a]===v)))w.chart.removeIndicator(i.id);
  let n=0;for(const x of LENS_STUDIES[lens]||[]){try{w.chart.addIndicator(x.id,{...x.set});n++;}catch{}}
  window.desktopUI?.save?.();setStatus(lensText().added(n));
 }
 function drawAiLines(lines,place=true){const w=activeWidget();if(!w?.draw)return [];for(const d of w.draw.drawings().filter(d=>d.props?.source==='judge'&&d.props?.kind==='ai'))w.draw.remove(d.id);const t0=w.series.getData().at(-1)?.time;if(!t0)return [];let n=0;const labels=[];
  for(const l of lines)if(addMark(w,'horizontal-line',[{time:t0,price:l.price}],{color:'#6aa9ff',dashed:true,props:{kind:'ai'}})){n++;labels.push({price:l.price,color:'#6aa9ff',text:P().aiLine+' '+fmt(l.price)+(l.note?' · '+l.note:''),kind:'ai'});}
  if(!place)return labels;placeLabels(w,labels);window.desktopUI?.save?.();if(n)setStatus(P().aiLines(n));return labels;}
 // ---- the long/short position box: one per chart, rebuilt on every click (props.source = 'judge'); a waiting plan is drawn faded
 function clearBoxes(say){const w=activeWidget();if(!w?.draw)return;for(const d of w.draw.drawings().filter(d=>d.props?.source==='judge'))w.draw.remove(d.id);try{for(const i of w.chart.indicators().filter(i=>i.indicatorId===VP_ID&&i.settings().pocColor===VP_TAG))w.chart.removeIndicator(i.id);}catch{}window.desktopUI?.save?.();if(say)setStatus(P().cleared);}
 function drawBox(p,waiting=false,alone=true){
  const w=activeWidget();if(!w){setStatus(l10n('judgment.selectResultChart'));return;}if(!w.draw)return;if(alone)clearBoxes(false);else for(const d of w.draw.drawings().filter(d=>d.props?.source==='judge'&&d.props?.kind==='box'))w.draw.remove(d.id);
  const bars=w.series.getData(),t0=bars.at(-1)?.time??data.bars.at(-1).time,step=bars.length>6?Math.min(...bars.slice(-6).map((b,i,a)=>i?b.time-a[i-1].time:Infinity)):86400,t1=t0+Math.max(60,step)*20;
  const tool=p.direction==='long'?'long-position':'short-position',def=getDrawingTool(tool),style={...(def?.defaultStyle||{})};if(waiting)style.fillOpacity=.05;
  const d=sanitizeDrawing({tool,points:[{time:t0,price:p.entry},{time:t1,price:p.target},{time:t1,price:p.stop}],paneIndex:0,style,props:{source:'judge',kind:'box',waiting}});
  if(!d)return;w.draw.add({...d,id:'judge-'+crypto.randomUUID()});
  // the box reaches 20 bars into the future: slide the view so the whole box is on screen (same zoom)
  try{const r=w.chart.getVisibleLogicalRange(),end=bars.length-1+24;if(r&&r.to<end)w.chart.setVisibleLogicalRange({from:end-Math.max(r.to-r.from,80),to:end});}catch{}   // at least 80 slots: about 55 bars plus the box
  window.desktopUI?.save?.();if(alone)setStatus(waiting?P().drawnWait:P().drawn);
 }
 function setStatus(text){status=text;const s=view.querySelector('.jd-status');if(s)s.textContent=text;}
 // ---- the data bundle for an AI: the decision, every item, the computed numbers, the market and ~260 daily bars
 function bundle({withBars=true}={}){
  const r=result,J=judgeText(),d=data,ko=language!=='en',m=d.market?.result,f=r.facts,lines=[],n=v=>fmt(v);
  lines.push(ko?'[Penny Chart 종합판단 자료]':'[Penny Chart overall judgement data]');
  lines.push(`${d.name} (${d.exchange}:${d.symbol}) · ${dateOf(d.bars.at(-1).time)} · ${n(r.price)} · ${ko?'일봉':'daily bars'} ${d.bars.length}${ko?'개로 계산':' used'}`);
  lines.push((ko?'관점: ':'Style: ')+r.lensName+' — '+r.lensHint);
  lines.push((ko?'결론: ':'Decision: ')+r.decisionText+` · ${ko?'방향':'direction'} ${ko?'롱':'long'} ${r.direction.long} / ${ko?'숏':'short'} ${r.direction.short} · ${ko?'진입 적합':'entry fit'} ${r.entryScore} (${r.ready?(ko?'지금 진입 가능':'entry now'):(ko?'대기':'wait')}) · ${ko?'신뢰도':'confidence'} ${r.confidence} ${r.confidenceText}`);
  lines.push((ko?'단계: ':'Stage: ')+r.stageText+` (${ko?'7단계: 강한 숏·숏·약한 숏·관망·약한 롱·롱·강한 롱, 방향 점수 차':'7 steps from strong short to strong long, direction gap'} ${r.gap>0?'+':''}${r.gap})`);
  if(r.action==='watch'){if(r.watchFor)lines.push((ko?'기다릴 것: ':'Wait for: ')+r.watchFor);if(r.whyWatch.length)lines.push((ko?'관망 이유: ':'Why stand aside: ')+r.whyWatch.join(' · '));}
  if(r.plan){const p=r.plan;lines.push((ko?'계획: ':'Plan: ')+(p.direction==='long'?J.plan.long:J.plan.short)+` ${ko?'진입':'entry'} ${n(p.entry)} (${p.how}) · ${ko?'손절':'stop'} ${n(p.stop)} (${p.lossPct}%, ${p.why.join(', ')}) · ${ko?'1차 목표':'target 1'} ${n(p.target)} (${p.targetName}, ${p.gainPct}%)${p.target2!=null?` · ${ko?'2차 목표':'target 2'} ${n(p.target2)} (${p.target2Name})`:''} · ${ko?'손익비':'R:R'} 1:${p.rr}`);}
  if(r.gates.length)lines.push('',ko?'## 진입을 막는 이유':'## What blocks an entry',...r.gates.map(g=>'- '+g));
  if(r.warnings.length)lines.push('',ko?'## 신뢰도를 낮춘 이유 · 주의':'## Cautions',...r.warnings.map(g=>'- '+g));
  if(d.marketAlert)lines.push('- '+(d.marketAlert.age!=null?P().mkStale(d.marketAlert.age,d.marketAlert.name):'')+' '+(d.marketAlert.job?.state==='done'?P().mkDone:P().mkIndex));
  for(const g of ['direction','entry']){lines.push('',`## ${r.groups[g]} (${ko?'롱/숏 점수, 비중':'long/short, weight'})`);for(const it of r.items.filter(x=>x.group===g))lines.push(`- ${it.name}: ${it.long??'-'}/${it.short??'-'} (${it.weight}) — ${it.text||''}`);}
  lines.push('',ko?'## 계산한 핵심 숫자':'## Key computed numbers',
   `- ${ko?'52주 고점':'52w high'} ${n(f.high52)} (${ko?'현재가는':'price'} ${f.fromHigh52}%) · ${ko?'52주 저점':'52w low'} ${n(f.low52)} (+${f.fromLow52}%) · ${ko?'최근':'last'} ${f.yearBars}${ko?'봉 기준':' bars'}`,
   `- SMA50 ${n(f.sma50)} · SMA150 ${n(f.sma150)} · SMA200 ${n(f.sma200)} · ${ko?'200일선 기울기':'SMA200 slope'} 1m ${f.sma200Slope1m??'-'}% / 5m ${f.sma200Slope5m??'-'}%`,
   `- EMA20 ${n(f.ema20)} · ${ko?'현재가는 EMA20에서':'price vs EMA20'} ${f.stretchAtr} ATR · ATR14 ${n(f.atr)} (${f.atrPct}%) · RSI14 ${f.rsi??'-'}`,
   `- ${ko?'아래 지지선':'supports'}: ${f.supports.map(l=>n(l.price)+' '+l.name).join(' · ')||'-'}`,
   `- ${ko?'위 저항선':'resistances'}: ${f.resistances.map(l=>n(l.price)+' '+l.name).join(' · ')||'-'}`);
  if(f.trendTemplate)lines.push(`- ${ko?'추세 템플릿':'trend template'}: `+f.trendTemplate.map(x=>(x.ok?'O':'X')+' '+x.name).join(' / '));
  const s=d.sepa;if(s)lines.push('',`## SEPA ${s.grade} · ${s.score}`,s.headline,...s.caps,...s.pillars.map(x=>`- ${x.name}: ${x.statusText}${x.score!=null?' ('+x.score+')':''} — ${x.text}`));
  lines.push('',ko?'## 기술 판정':'## Technical verdict',...verdictPlain(d.tech));
  if(m){const k=m.metrics||{},q=v=>Number.isFinite(v)?v.toFixed(1):'-';lines.push('',ko?'## 시장 (나침반 저장값)':'## Market (Compass)',`${d.market.name}: ${m.state} · ${m.trend} · ${m.asOf}`,`above50 ${q(k.above50)}% · above200 ${q(k.above200)}% · advancing ${q(k.advancing)}% · netHigh ${q(k.netHigh)}% · distribution ${m.volume?.distributionDays??'-'} · VIX ${m.volatility?.vix??'-'}`);}
  if(d.market?.index){const x=d.market.index;lines.push(`${ko?'지수 임시 판정':'index-only reading'} ${d.market.indexName} (${d.market.indexAsOf}): ${x.level} · close ${n(x.close)} · MA50 ${n(x.ma50)} · MA200 ${n(x.ma200)}`);}
  if(withBars){const b=d.bars.slice(-AI_BARS);lines.push('',ko?`## 최근 일봉 ${b.length}개 (date,open,high,low,close,volume)`:`## Last ${b.length} daily bars (date,open,high,low,close,volume)`);for(const x of b)lines.push([dateOf(x.time),x.open,x.high,x.low,x.close,x.volume||0].join(','));}
  lines.push('',ko?'## 요청':'## Request',REQUEST());
  return lines.join('\n');
 }
 // the request at the end of the bundle: the same for the app AI and an AI site, with a summary block the app can read back
 function REQUEST(){const ko=language!=='en';return (ko?['위 자료(앱의 1차 판정)를 검토하고 보완해 주세요.','답의 맨 앞에 아래 형식의 요약 블록을 꼭 넣어 주세요. 숫자는 가격만, 없으면 "없음".','[요약]','동의: 예 / 부분 / 아니오','결론: 강한 롱 / 롱 / 약한 롱 / 관망 / 약한 숏 / 숏 / 강한 숏 중 하나','진입: 가격','손절: 가격','목표: 가격','선: 가격 | 짧은 설명   (차트에 더 그릴 지지·저항선, 최대 3줄, 없으면 이 줄 생략)','[/요약]','그다음 쉬운 말로 5줄 이내: 동의하거나 다르게 본 이유, 자료에서 놓친 위험, 지금 할 일 한 줄.','자료에 없는 숫자는 지어내지 말고, 추측이면 추측이라고 써 주세요. 주문이나 차트 도구는 쓰지 마세요(선은 앱이 요약 블록을 읽어 그립니다). 투자 조언이 아닌 참고용으로 답해 주세요.']
  :['Review and improve the first verdict of the app above.','Start the answer with this summary block. Prices only, or "none".','[Summary]','Agree: yes / partly / no','Decision: one of strong long / long / weak long / stand aside / weak short / short / strong short','Entry: price','Stop: price','Target: price','Line: price | short note   (support/resistance to add on the chart, up to 3 lines, omit if none)','[/Summary]','Then up to 5 plain lines: why you agree or differ, risks the data misses, one line on what to do now.','Do not invent numbers; mark guesses. Do not use order or chart tools (the app draws your lines from the block). A reference, not investment advice.']).join('\n');}
 // read the summary block back: agreement, stage, the three prices and up to three lines
 function parseAi(text){
  const t=String(text||''),num=v=>{const m=String(v||'').replace(/,/g,'').match(/-?\d+(\.\d+)?/);return m?Number(m[0]):null;},get=re=>(t.match(re)||[])[1]?.trim()||'';
  const agreeRaw=get(/(?:동의|Agree)\s*[:：]\s*([^\n]+)/i),stageRaw=get(/(?:결론|Decision)\s*[:：]\s*([^\n]+)/i).replace(/[*_`]/g,'');
  const agree=/^(예|yes)/i.test(agreeRaw)?'yes':/^(부분|part)/i.test(agreeRaw)?'part':/^(아니|no)/i.test(agreeRaw)?'no':null;
  const J=judgeText(),names=Object.entries(J.stage).sort((a,b)=>b[1].length-a[1].length),low=stageRaw.toLowerCase(),hit=names.find(([,n])=>low.startsWith(n.toLowerCase()))||names.find(([,n])=>low.includes(n.toLowerCase()));
  const lines=[...t.matchAll(/(?:^|\n)\s*[-*]?\s*(?:선|Line)\s*[:：]\s*([^\n|]+)\|?\s*([^\n]*)/gi)].map(m=>({price:num(m[1]),note:m[2].trim().slice(0,40)})).filter(l=>Number.isFinite(l.price)&&l.price>0).slice(0,3);
  return {agree,stage:hit?Number(hit[0]):null,stageText:hit?hit[1]:stageRaw||null,entry:num(get(/(?:진입|Entry)\s*[:：]\s*([^\n]+)/i)),stop:num(get(/(?:손절|Stop)\s*[:：]\s*([^\n]+)/i)),target:num(get(/(?:목표|Target)\s*[:：]\s*([^\n]+)/i)),lines,found:!!(agree||hit)};
 }
 async function copy(text){try{window.focus();await navigator.clipboard.writeText(text);return true;}catch{const t=el('textarea');t.value=text;document.body.append(t);t.select();let ok=false;try{ok=document.execCommand('copy');}catch{}t.remove();return ok;}}
 async function sendToSite(id,withImage){
  if(!result?.ok)return;const T=P(),name=AI_SITES.find(([k])=>k===id)?.[1]||id;
  if(!await copy(bundle())){setStatus(T.copyFail);return;}
  try{const r=await window.tossDesk.openLink({id});if(r&&r.ok===false)throw Error(r.error?.message||'');}catch(e){setStatus(T.openFail+(e.message||id));return;}
  step2=!!withImage;paint();setStatus(withImage?T.copiedImg(name):T.copied(name));
 }
 // step 2: the active chart as a picture (with the box: drawn first when it is missing), through the app's own chart capture
 async function copyImage(){
  const T=P(),w=activeWidget(),cell=window.grid?.active?.();
  try{
   if(!w)throw Error(l10n('judgment.selectResultChart'));
   await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)));
   const r=(cell?.element||w?.root)?.getBoundingClientRect();if(!r||r.width<8)throw Error('no chart');
   const res=await window.tossDesk.captureChart({kind:'copy',rect:{x:r.left,y:r.top,width:r.width,height:r.height},name:data.symbol+'-judge'});
   if(!res?.ok)throw Error(res?.error?.message||'');setStatus(T.imgCopied);
  }catch(e){setStatus(T.imgFail+(e.message||e));}
 }
 function askApp(){if(!result?.ok)return;const input=document.querySelector('#aiInput');window.dockWorkspace?.show?.('ai');if(!input)return;input.value=bundle({withBars:false});input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();input.setSelectionRange(input.value.length,input.value.length);input.scrollTop=input.scrollHeight;}
 // follow the active chart while the page is shown
 // opening the tab on a chart without this style's indicators asks once (per chart and style, this session) whether to add them
 const asked=new Set();let wasShown=false;
 function askStudies(){
  const w=activeWidget();if(!w?.chart?.addIndicator||read(ASK_KEY,'')==='never'||document.querySelector('.jd-ask'))return;
  const sym=w.symbol(),key=sym+'|'+lens;if(asked.has(key)||w.exchange()==='MACRO'||/^(KOSPI|KOSDAQ|SPX|NDX|DJI|VIX)$/.test(sym)||!(LENS_STUDIES[lens]||[]).length||lensStudies().length||isCrypto(sym)&&(lens==='oneil'||lens==='minervini'))return;// a coin is judged with the balanced style instead of these twoasked.add(key);
  const LT=lensText(),J=judgeText(),back=el('div','jd-ask'),box=el('div','jd-ask-box'),never=el('label','jd-ask-never'),chk=el('input');chk.type='checkbox';never.append(chk,el('span',null,LT.askNever));
  const yes=el('button','jd-ask-yes',LT.askYes),no=el('button','jd-ask-no',LT.askNo);yes.type=no.type='button';
  const close=()=>{if(chk.checked)write(ASK_KEY,'never');back.remove();removeEventListener('keydown',key2,true);};
  const key2=e=>{if(e.key==='Escape'){e.stopPropagation();close();}};addEventListener('keydown',key2,true);
  yes.onclick=()=>{close();if(!lensStudies().length)toggleLensStudies();paint();};no.onclick=close;back.onclick=e=>{if(e.target===back)close();};
  const acts=el('div','jd-ask-acts');acts.append(never,el('span','jd-sp'),no,yes);
  box.append(el('h3',null,LT.askTitle(J.lens[lens])),el('p',null,LT.askBody(lookupSymbol(sym)?.name||sym)),el('p','jd-ask-what',LT.what[lens]||''),acts);back.append(box);document.body.append(back);yes.focus();
 }
 const askTimer=0; // no automatic indicator prompts while browsing judgments
 // no timer: the judgement runs when the 판정 tab is asked (판정하기 / 다시 계산), never on a symbol change by itself
 const timer=0;
 const pollAi=async()=>{try{const r=await window.tossDesk.aiStatus();const next=r?.ok?r.data:null;const changed=!!aiEngineOf(next)!==!!aiEngineOf(aiStatusData);aiStatusData=next;if(changed&&result)paint();}catch{}};void pollAi();const aiTimer=setInterval(pollAi,60000);
 addEventListener('beforeunload',()=>{clearInterval(timer);clearInterval(askTimer);clearInterval(aiTimer);},{once:true});
 const api={viewButton:()=>{paintGear();return viewGear;},get lens(){return lens;},snapshot,restore,setEmbeddedControls(value){embeddedControls=!!value;},get selectedLens(){return pendingLens;},view,evidence,show,lensCards:onPick=>lensCards(onPick),collect:force=>collect(force),summary:()=>summaryOf(result),drawMarks,runAi:(withImage,engine,model)=>runAi(engine||pickedEngine(),!!withImage,model||''),parseAi,get result(){return result;},get data(){return data;},bundle,drawBox:(p,waiting)=>(p||result?.plan)&&drawBox(p||result.plan,waiting??!result?.ready),clearBoxes,copyImage,refreshing};
 window.pennyJudge=api;return api;
}
