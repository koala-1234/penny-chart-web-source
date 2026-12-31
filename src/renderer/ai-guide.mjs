import {uiLocale} from './i18n.mjs';
// 3.2.18 AI 탭 안내: while the conversation is empty the chat area shows, in faint text, how the tab is used and a few example
// questions (picked from the list below: a different set every day, "다른 예시" shuffles). An example click fills the input.
// The input's own placeholder is an example too (it changes when the tab is opened). Typing hides the guide; it comes back
// when the input is emptied again on an empty conversation.
const KO=[
 '지금 이 종목, 어떤 자리야? 눌림인지 돌파 직전인지 짧게 정리해 줘',
 '지지선이랑 저항선 2~3개씩 차트에 그려 줘',
 '최근 3개월 박스권 위아래를 박스로 표시해 줘',
 '주 추세선 하나 그려 주고, 어디를 깨면 추세가 끝난 건지 알려 줘',
 '거래량이 몰린 가격대(매물대) 어디야? 지금 가격이랑 얼마나 떨어져 있어?',
 '어제 거래량 급증한 봉, 매집이야 분산이야?',
 '20일선 눌림 매수 자리라면 손절은 어디가 합리적이야?',
 '지금 사면 손절가·목표가를 어디로 잡을지 시나리오로 정리해 줘',
 '상승 시나리오와 하락 시나리오를 나눠서, 각각 무효화 가격까지 알려 줘',
 '미너비니 트렌드 템플릿 8조건 중 몇 개 충족해?',
 '와인스타인 스테이지로 보면 지금 몇 단계야?',
 'VCP(변동성 수축) 패턴이 보이는지 확인해 줘',
 '볼린저 밴드폭이 줄어드는 스퀴즈 구간인지 봐 줘',
 '52주 신고가까지 얼마 남았어? 돌파하면 거래량은 얼마쯤 나와야 해?',
 '일봉이랑 주봉 방향이 같은지 다른지 비교해 줘',
 '분할 차트들 방향이 서로 맞는지(멀티 타임) 점검해 줘',
 '이 차트에 켜져 있는 지표들 신호를 하나씩 풀어서 설명해 줘',
 'RSI 다이버전스 있는지 최근 50봉에서 찾아 줘',
 '이동평균선 정배열이야? 깨진 선이 있으면 알려 줘',
 '지금 갭이 메워졌는지, 안 메워진 갭이 어디 남았는지 표시해 줘',
 '최근 고점·저점을 이어서 하락 쐐기인지 상승 쐐기인지 봐 줘',
 '헤드앤숄더나 이중 바닥 같은 패턴이 보이는지 확인해 줘',
 '오늘 시간외(프리장) 움직임이 정규장 종가 대비 어떤 의미야?',
 '이 종목 변동성(ATR) 기준으로 하루 평균 몇 % 움직여?',
 '피보나치 되돌림 38.2%, 50%, 61.8% 자리를 그려 줘',
 '돌파가 진짜인지 속임수인지, 거래량이랑 매물대로 검증해 줘',
 '지금 추세 추종으로 들어가도 되는 자리인지 체크리스트로 봐 줘',
 '스윙으로 1~2주 들고 간다면 어디서 사고 어디서 팔지 정리해 줘',
 '첨부한 캡처랑 지금 차트를 비교해서 같은 패턴인지 봐 줘',
 '최근 한 달 흐름을 세 줄로 요약해 줘',
 '초보자도 알기 쉽게, 이 차트에서 꼭 봐야 할 것 세 가지만 알려 줘',
 // 화면 조작: AI가 앱을 직접 바꿔 줍니다
 '엔비디아 차트 열어 줘',
 '삼성전자 일봉으로 바꿔 줘',
 '지금 차트를 1시간봉으로 바꾸고 RSI 켜 줘',
 '4분할로 바꿔서 SPY, QQQ, 나스닥 선물, 비트코인 띄워 줘',
 '2분할로 일봉이랑 주봉을 나란히 보여 줘',
 '오른쪽 위 차트 선택해 줘',
 '볼린저 밴드 추가해 줘',
 '이동평균선 20, 60, 120일로 켜 줘',
 'MACD 지우고 거래량만 남겨 줘',
 '켜져 있는 지표 목록 보여 주고 안 쓰는 건 꺼 줘',
 '20일선 색을 노란색으로, 굵게 바꿔 줘',
 '내가 그린 선 전부 지워 줘',
 '차트 확대 원래대로 돌려 줘',
 '지금 종목 관심종목에 추가해 줘',
 '관심종목에서 테슬라 빼 줘',
 '반도체 관련 종목 찾아서 보여 줘',
 '새 탭 열고 코스피 지수 띄워 줘',
 '계좌 탭 열어서 보유 종목 보여 줘',
 '스크리너 열어서 52주 신고가 근처 종목 찾아 줘',
 '이 종목 과거 데이터 5년치 받아 줘',
 '20일선 돌파 전략 백테스트 돌려 줘',
 '상단 도구줄에 15분봉 버튼 넣어 줘',
 '왼쪽 도구줄에서 안 쓰는 버튼 정리해 줘',
 '빠른 요청에 "오늘 시황 요약" 버튼 만들어 줘',
 '옵션 창 어디서 테마 바꾸는지 짚어 줘',
 '지금 차트 캡처해서 같이 봐 줘',
 '/차트분석',
 '/매물대',
 '/시나리오',
 '/돌파검증',
 '/눌림매수',
 '/조합 미너비니 매물대 눌림목',
];
const EN=[
 'Where does this chart stand right now? A pullback or right before a breakout?',
 'Draw 2–3 support and resistance lines on the chart',
 'Mark the last 3 months of range with a box',
 'Draw the main trend line and tell me where the trend breaks',
 'Where is the high-volume price zone, and how far is it from the current price?',
 'Is yesterday\'s volume spike accumulation or distribution?',
 'If I buy here, where would a sensible stop and target be?',
 'Give me a bull and a bear scenario, each with its invalidation price',
 'How many of Minervini\'s 8 trend template conditions are met?',
 'Which Weinstein stage is this in?',
 'Is there a volatility contraction (VCP) pattern?',
 'Do daily and weekly agree on direction?',
 'Explain each signal of the indicators on this chart',
 'Look for RSI divergences in the last 50 bars',
 'Draw the Fibonacci 38.2 / 50 / 61.8 % retracements',
 'Is this breakout real? Check it with volume and the volume profile',
 'Summarize the last month in three lines',
 // UI control: the AI changes the app for you
 'Open the NVIDIA chart',
 'Switch this chart to 1 hour and turn on RSI',
 'Split into 4 charts: SPY, QQQ, Nasdaq futures, Bitcoin',
 'Show daily and weekly side by side',
 'Add Bollinger Bands',
 'Turn on the 20, 60 and 120 moving averages',
 'Remove MACD and keep only volume',
 'Make the 20 MA yellow and thicker',
 'Delete all the lines I drew',
 'Reset the chart zoom',
 'Add this symbol to my watchlist',
 'Find semiconductor stocks and show them',
 'Open the account tab and show my holdings',
 'Download 5 years of history for this symbol',
 'Backtest a 20 MA breakout strategy',
 'Add a 15 minute button to the top toolbar',
 'Show me where the theme setting is',
 '/analyze-chart',
 '/scenarios',
];
const T={ko:{title:'AI 탭 쓰는 법',
  tips:['지금 보고 있는 차트(종목·주기·켜 둔 지표)를 AI가 같이 읽습니다. 다른 종목을 열면 대화도 그 종목 것으로 바뀝니다.',
   '평소 말로 물어보면 됩니다. 지지·저항선, 추세선, 박스는 차트에 직접 그려 줍니다.',
   '화면도 말로 바꿀 수 있습니다. 종목·주기 바꾸기, 분할, 지표 켜고 끄기, 관심종목, 도구줄 편집까지 해 줍니다. 도구줄·빠른 요청을 바꾸면 알림에 되돌리기가 뜹니다.',
   '/ 를 치면 분석 명령 목록이 나옵니다. 여러 관점을 한 번에 보려면 /조합 을 쓰세요.',
   '위쪽 "구간 분석"을 누르고 차트에서 구간을 드래그하면 분석 구간이 지정됩니다. 그다음 물어보면 AI가 그 구간만 분석하고 그 안에만 표시합니다. 입력창 위 ×로 풀 수 있습니다.',
   '📎 로 캡처 이미지를 붙여 같이 물어볼 수 있습니다. 지난 대화는 위쪽 "과거 대화"에 남습니다.'],
  examples:'이렇게 물어보세요',more:'다른 예시',ph:'예) '},
 en:{title:'How to use the AI tab',
  tips:['The AI reads the chart you are looking at (symbol, interval, the indicators that are on). Open another symbol and the conversation switches with it.',
   'Ask in plain words. It can draw support / resistance, trend lines and boxes right on the chart.',
   'It can change the screen too: symbol, interval, split layout, indicators, watchlist, toolbars. Toolbar and quick-request edits come with an undo button.',
   'Type / for the list of analysis commands. /custom-combination runs several views at once.',
   'Press "Range" at the top and drag across the chart to set an analysis range. Then ask: the AI analyses only that range and draws only inside it. Clear it with × above the input.',
   'Attach a screenshot with 📎 to ask about it. Past conversations stay under "past chats" at the top.'],
  examples:'Try asking',more:'More examples',ph:'e.g. '}};
const lang=()=>String(uiLocale?.()||'ko').startsWith('ko')?'ko':'en';
const list=()=>lang()==='ko'?KO:EN;
// the day picks the order (same set all day), "다른 예시" moves on
let shift=0;
function daySeed(){const d=new Date();return d.getFullYear()*372+d.getMonth()*31+d.getDate();}
function pick(k){const a=list(),out=[],seed=daySeed();let x=(seed*9301+49297+shift*7919)%233280;for(let i=0;out.length<Math.min(k,a.length)&&i<200;i++){x=(x*9301+49297)%233280;const e=a[x%a.length];if(!out.includes(e))out.push(e);}return out;}
let phIndex=0;
export function aiPlaceholder(){const a=list();const e=a[(daySeed()+phIndex)%a.length];return T[lang()].ph+e;}
export function initAiGuide(){
 const log=document.querySelector('#aiLog'),input=document.querySelector('#aiInput');if(!log||!input||document.querySelector('#aiGuide'))return;
 const g=document.createElement('div');g.id='aiGuide';g.className='ai-guide';log.before(g);
 const fill=text=>{input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();input.setSelectionRange(text.length,text.length);};
 function render(){const t=T[lang()];g.replaceChildren();
  const h=document.createElement('h4');h.textContent=t.title;const ul=document.createElement('ul');for(const tip of t.tips){const li=document.createElement('li');li.textContent=tip;ul.append(li);}
  const h2=document.createElement('h5');h2.textContent=t.examples;const ex=document.createElement('div');ex.className='ai-guide-ex';
  for(const e of pick(5)){const b=document.createElement('button');b.type='button';b.textContent=e;b.onclick=()=>fill(e);ex.append(b);}
  const more=document.createElement('button');more.type='button';more.className='ai-guide-more';more.textContent=t.more;more.onclick=()=>{shift++;render();};
  g.append(h,ul,h2,ex,more);}
 const sync=()=>{const show=!log.children.length&&!input.value.trim();g.hidden=!show;log.classList.toggle('ai-log-empty',show);};
 render();sync();
 new MutationObserver(sync).observe(log,{childList:true});input.addEventListener('input',sync);addEventListener('ai:context',()=>setTimeout(sync,0));
 // a new example in the input each time the tab is opened (not while the AI is working: that placeholder says so)
 const tab=document.querySelector('#aiTab'),idle=()=>!input.closest('.ai-compose-box')?.classList.contains('ai-working');
 const nextPh=()=>{phIndex++;if(idle())input.placeholder=aiPlaceholder();};
 if(tab)new MutationObserver(()=>{if(!tab.hidden)nextPh();}).observe(tab,{attributes:true,attributeFilter:['hidden']});
 if(idle())input.placeholder=aiPlaceholder();
}
