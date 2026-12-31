import {t as l10n,language} from './i18n.mjs';
// Slash commands for the AI panel. "/미너비니" expands into a careful, step-by-step request built from:
//   FACTS   - the app computes score / grade / state / volume profile / trend template (get_setup); the AI must use those values as facts
//   steps   - the style-specific checks (Minervini, O'Neil, Darvas, Weinstein, Raschke, Turtle, Bollinger squeeze ...)
//   DRAW    - how to put the result on the chart (numbered dark bubbles + small dots, no overlap)
// Styles are described from their publicly known concepts; Penny does not copy any paid indicator's code or formulas.
// Combos ("/돌파검증", or "/조합 미너비니 매물대 눌림목") merge several styles into one answer with a final cross-check.
const FACTS=[
 '[사실 데이터 — 반드시 먼저]',
 '- get_app_state로 pane·종목·주기를 확인한 뒤 get_setup을 호출하세요. 점수·등급·자리·구성요소·지지/저항/무효화·매물대·트렌드 템플릿은 앱이 계산한 값입니다. 그 값을 그대로 근거로 쓰고 바꾸거나 새로 계산한 척하지 마세요.',
 '- null / "데이터 부족" / "상대강도 없음"으로 온 항목은 모른다고 말하세요. 재무·지수·뉴스 데이터가 앱에 없으면 없다고 밝히고 추측하지 마세요.',
 '- 더 필요한 봉은 get_candles(최근 200봉 이상)로 읽고, 가격·시간은 실제 봉 값만 쓰세요.'
].join('\n');
const DRAW=[
 '[차트 표시 규칙]',
 '- 표시는 꼭 필요한 3~5곳만. 글자는 말풍선(add_note)만 쓰고 30자 안팎의 짧은 요약만 넣으세요(번호는 앱이 자동으로 붙이고 지점에는 작은 동그라미가 찍히며, 말풍선끼리·캔들과 겹치지 않게 앱이 배치합니다).',
 '- 지점은 그 봉의 high/low/close 중 의미 있는 실제 값에 맞추세요. 수평선(add_drawing horizontal-line)은 get_setup의 levels·매물대 값이나 실제 반응한 봉 값을 쓰세요.',
 '- 사용자가 이미 그린 그림은 지우지 마세요. 그린 뒤 get_drawings로 확인하고, 확인한 것만 그렸다고 말하세요.',
 '- 답변은 ①결론 한 줄 → ②차트 번호와 같은 번호의 근거(날짜·가격·거래량) → ③무효화 조건(어떤 가격을 이탈하면 틀리는지) → ④한 줄 면책(기술적 분석이며 투자 권유가 아님) 순서로 쓰세요. 주문은 절대 실행하지 마세요.'
].join('\n');
const S={
 '차트분석':{label:l10n("ui.a7484021a17f"),group:l10n("ui.f7c86d76d9dc"),help:l10n('aic.chart'),preset:'elite',steps:'추세(상승/하락/횡보) → 현재 자리와 등급 → 매물대 위치(밸류에어리어 안/밖, 가까운 위·아래 노드) → 스윙 고·저점과 거래량 급증 봉을 후보로 뽑아 의미 큰 곳만 표시. 마지막에 지금 기대할 수 있는 시나리오 1개와 무효화 가격 1개를 제시.'},
 '자리판정':{label:l10n("ui.e62a8e642e4a"),group:l10n("ui.f7c86d76d9dc"),help:l10n('aic.setup'),preset:'elite',steps:'get_setup의 state와 reasons를 풀어서 설명 → 같은 점수라도 자리가 다르면 의미가 다르다는 점을 반영 → 관점(공격 가능 / 조건부 대기 / 비중 축소 검토 / 관망) 중 하나를 고르고, 그 관점이 바뀌는 조건(가격·거래량)을 구체적으로 제시. 진입·청산 지시가 아니라 조건 정리로 답하세요.'},
 '미너비니':{label:l10n("ui.35c93d2b3105"),group:l10n("preferences.style"),help:l10n('aic.minervini'),preset:'minervini',steps:'트렌드 템플릿 7항목을 표로(통과/미통과, 현재값) → 상대강도는 지수 자료가 없으니 "확인 불가"로 명시 → VCP: 최근 스윙 되돌림 폭이 점점 줄어드는지(최소 2~3번 수축)와 수축 구간의 거래량 감소(건조)를 봉 데이터로 확인 → 피벗(직전 고점/베이스 상단) 가격과 현재가의 거리 → 판정: 템플릿 6개 이상 + 수축 + 피벗 근접이면 "후보", 아니면 부족한 항목을 지적. 손절 기준은 get_setup의 무효화 가격 또는 피벗 직전 스윙 저점으로만 제시.'},
 '오닐':{label:l10n("ui.2d624388c6f3"),group:l10n("preferences.style"),help:l10n('aic.oneil'),preset:'elite',steps:'오닐 방식의 기술적 부분만 점검: 52주 고점과의 거리, 직전 상승 후의 베이스 형태(컵앤핸들/플랫베이스 여부와 깊이, 깊이 33% 이내가 이상적), 핸들 구간 거래량 감소, 피벗 돌파 시 거래량이 평균 대비 40~50% 이상 늘었는지. 재무(C·A·N·S·I)와 시장 방향(M)은 앱에 데이터가 없으면 "확인 불가"라고 쓰세요.'},
 '와인스타인':{label:l10n("ui.9746925abc40"),group:l10n("preferences.style"),help:l10n('aic.weinstein'),preset:'swing',steps:'스테이지 분석: 30주 이동평균(일봉이면 150일선으로 근사한다고 밝힘)의 방향과 가격 위치로 1(바닥 다지기)·2(상승)·3(천장 다지기)·4(하락) 중 어디인지 판정 → 근거(선 기울기, 가격 위치, 거래량 변화) → 스테이지가 바뀌는 조건을 제시. 데이터가 일봉 150봉 미만이면 판정을 보류하세요.'},
 '매물대':{label:l10n("ui.b3e6d32c8cdf"),group:l10n("ui.090a643c3c09"),help:l10n('aic.vp'),preset:'elite',steps:'get_setup.volumeProfile의 POC, 밸류에어리어(VAL~VAH), 주요 노드를 사용 → 현재가가 밸류에어리어 안/위/아래 중 어디인지 → 가장 가까운 위쪽 노드(저항 후보)와 아래쪽 노드(지지 후보)를 수평선으로 표시 → 노드가 얇은 구간(거래 공백)이 있으면 가격이 빠르게 움직일 수 있다고 설명. 노드 값을 임의로 반올림해 바꾸지 마세요.'},
 '눌림목':{label:l10n("ui.b87d56a70a2b"),group:l10n("ui.15cdb4275475"),help:l10n('aic.pullback'),preset:'swing',steps:'상승 추세 확인(20선>50선, 종가>50선) → 눌림 깊이(직전 스윙 고점 대비 되돌림 %)와 거래량이 줄어드는지 → 지지 후보 3종(20선·50선, 매물대 노드, 직전 스윙 저점)이 겹치는 가격대(컨플루언스)를 찾기 → RSI가 40~60대에서 반등하는지 → 지금이 "눌림 진입 구간"인지 "아직 이른지"를 판정하고 반등 확인 조건(예: 전일 고점 상향 돌파)을 제시.'},
 '돌파준비':{label:l10n("ui.4b749735e396"),group:l10n("ui.15cdb4275475"),help:l10n('aic.breakout'),preset:'elite',steps:'최근 박스(다바스식: 고점 갱신 후 일정 구간 그 고점을 못 넘고 저점도 유지) 상단·하단 가격을 실제 봉으로 찾기 → 변동폭 수축과 거래량 건조 여부 → 돌파 판정 조건(종가 기준 돌파, 거래량 평균 1.5배 이상)과 가짜 돌파 징후 → 박스 하단 이탈 시 무효화.'},
 '터틀':{label:l10n("ui.d3c592675fd3"),group:l10n("ui.15cdb4275475"),help:l10n('aic.turtle'),preset:'momentum',steps:'20봉·55봉 고점 돌파 상태 → ATR(N) 기준 손절폭 2N → get_formula_spec로 조건식 부품을 확인한 뒤 check_formula와 run_backtest로 같은 규칙의 최근 성과(승률·손익비·MDD)를 계산해 보고하세요(신호는 종가, 체결은 다음 봉 시가). 표본이 적으면 신뢰하기 어렵다고 말하세요.'},
 '스퀴즈':{label:l10n("ui.28473c4eb4fd"),group:l10n("ui.15cdb4275475"),help:l10n('aic.squeeze'),preset:'momentum',steps:'볼린저 밴드폭이 최근 구간에서 하위 20% 안인지(수축) → 수축 후 확장이 시작됐는지와 방향 → 모멘텀(RSI·MACD 히스토그램)이 같은 방향인지 → 확장 시작 전이면 "대기", 시작됐으면 방향과 거래량 확인 여부를 설명. 조건식이 필요하면 check_formula로 확인.'},
 '지지저항':{label:l10n("ui.f70d6e25ae43"),group:l10n("ui.090a643c3c09"),help:l10n('aic.sr'),preset:'elite',steps:'두 번 이상 반응한 가격대를 찾기 → 현재가 위 저항 2개 이하, 아래 지지 2개 이하만 수평선으로 → 매물대 노드와 겹치면 "겹침"이라고 표기해 강도를 높게 평가 → 선마다 반응 횟수와 이탈 시 다음 구간을 설명.'},
 '추세선':{label:l10n("ui.0b5eb6d611de"),group:l10n("ui.090a643c3c09"),help:l10n('aic.trendline'),preset:'swing',steps:'큰 흐름의 방향을 정하고 그 방향의 저점 2개(상승) 또는 고점 2개(하락)를 실제 봉에서 골라 trend-line으로 연결(많아야 2개) → 유지 조건과 붕괴 조건(종가 기준 가격) → 현재가와 선의 거리 → 알람이 필요하면 선을 우클릭해 알람을 만들 수 있다고 안내.'},
 '멀티타임':{label:l10n("ui.2c32cc32f730"),group:l10n("ui.090a643c3c09"),help:l10n('aic.mtf'),preset:'elite',steps:'get_app_state로 모든 pane의 종목·주기를 확인(주기를 임의로 바꾸지 말 것) → 각 pane에 get_setup(pane 지정)으로 점수·자리·추세 → 큰 주기와 작은 주기의 일치/충돌을 표로 → 충돌 시 어느 쪽을 우선할지 이유와 함께. 표시는 가장 중요한 pane 하나에 3개 이하.'},
 '거래량':{label:l10n("engine.3b18e8e33250"),group:l10n("ui.090a643c3c09"),help:l10n('aic.vol'),preset:'elite',steps:'20봉 평균 대비 2배 이상인 봉을 찾기 → 그 봉이 돌파/이탈/되돌림 중 무엇이었고 이후 가격이 따라왔는지 → 최근 20봉의 상승봉/하락봉 거래량 비율(get_setup.details.upDownVolume)로 축적·분산 판단 → 신뢰할 돌파와 거래량 없는 돌파를 구분해 최대 3곳 표시.'},
 '시나리오':{label:l10n("ui.4ca5847ff3d2"),group:l10n("ui.f7c86d76d9dc"),help:l10n('aic.scenario'),preset:'elite',steps:'현재가, 가까운 지지·저항(get_setup.levels), 매물대 노드를 확인 → 상승 시나리오(조건·목표 구간·무효화 가격)와 하락 시나리오(조건·목표 구간·무효화 가격)를 각각 쓰고, 지금 어느 쪽에 더 무게가 실리는지 근거와 함께 → 무효화 가격과 핵심 구간만 수평선·말풍선으로 최대 4곳 표시.'}
};
// Combos: several styles, one answer, plus a cross-check at the end.
const COMBO={
 '돌파검증':{label:l10n("ui.4489bc63e9b1"),group:l10n("ui.5715b02e4e35"),help:l10n('aic.c1'),parts:['돌파준비','거래량','매물대','미너비니'],ending:'결론: 돌파가 "신뢰할 만함 / 조건부 / 의심스러움" 중 어느 쪽인지 4개 관점의 일치·충돌로 판정하고, 위쪽 첫 저항(매물대 노드)까지의 여유 공간을 함께 말하세요.'},
 '눌림매수':{label:l10n("ui.46972d529494"),group:l10n("ui.5715b02e4e35"),help:l10n('aic.c2'),parts:['눌림목','매물대','자리판정','지지저항'],ending:'결론: 눌림 자리로서 "지금 유효 / 반등 확인 대기 / 이미 늦음·무효" 중 하나를 고르고, 확인 조건과 무효화 가격을 제시하세요.'},
 '추세추종':{label:l10n("ui.8195f0d7ae95"),group:l10n("ui.5715b02e4e35"),help:l10n('aic.c3'),parts:['미너비니','와인스타인','추세선','멀티타임'],ending:'결론: 큰 추세에 올라타도 되는 상태인지(스테이지·템플릿·여러 주기 일치)와 추세가 꺾였다고 볼 조건을 제시하세요.'},
 '스윙점검':{label:l10n("ui.78f7831dcdc5"),group:l10n("ui.5715b02e4e35"),help:l10n('aic.c4'),parts:['자리판정','매물대','시나리오','거래량'],ending:'결론: 며칠~몇 주 보유 관점에서 유리/불리를 점수 근거와 함께 정리하고, 보유 중이라면 점검할 가격 3개를 제시하세요.'}
};
export const COMMANDS=Object.fromEntries([...Object.entries(S).map(([k,v])=>[k,{label:v.label,group:v.group,help:v.help}]),...Object.entries(COMBO).map(([k,v])=>[k,{label:v.label,group:v.group,help:v.help}]),['조합',{label:l10n("ui.46c707707d93"),group:l10n("ui.5715b02e4e35"),help:l10n('aic.combo')}]]);
export const commandNames=()=>Object.keys(COMMANDS);
const build=(title,names,ending,preset)=>[
 '/'+title+' — 현재 선택된 차트를 아래 관점으로 면밀히 분석합니다. 점수는 앱 계산값(get_setup, preset: '+preset+')을 사용합니다.',
 FACTS,
 '[점검 항목]\n'+names.map((n,i)=>(i+1)+') ['+n+'] '+S[n].steps).join('\n'),
 names.length>1?'[교차 점검]\n각 관점의 결론이 서로 일치하는지, 충돌하면 어느 쪽을 더 신뢰할지 이유와 함께 정리하세요. '+(ending||''):(ending||''),
 DRAW].filter(Boolean).join('\n\n');
// English mode also accepts the label as a slug ("/analyze-chart", "/custom-combination minervini volume-profile").
const alias=n=>{if(language!=='en'||S[n]||COMBO[n]||n==='조합')return n;const s=String(n).toLowerCase();for(const [k,c] of Object.entries(COMMANDS))if(String(c.label).toLowerCase().replace(/[^a-z0-9]+/g,'-')===s)return k;return n;};
// "/차트분석 삼성전자 위주로" -> detailed prompt + extra words. "/조합 미너비니 매물대" -> merged. Unknown "/xxx" is sent as typed.
export function expandCommand(text){
 const m=/^\/(\S+)\s*([\s\S]*)$/.exec(String(text).trim());if(!m)return null;const [,rawName,rest]=m;const name=alias(rawName);let prompt,extra=rest.trim();
 if(S[name])prompt=build(name,[name],'',S[name].preset);
 else if(COMBO[name]){const c=COMBO[name];prompt=build(name,c.parts,c.ending,'elite');}
 else if(name==='조합'){const picked=[];let tail=[];for(const w of extra.split(/[\s,+]+/).filter(Boolean)){if(S[alias(w)]&&!picked.includes(alias(w)))picked.push(alias(w));else tail.push(w);}if(!picked.length)return '/조합 — 어떤 관점을 합칠지 알려주세요. 사용 가능: '+Object.keys(S).join(', ')+'. 예: /조합 미너비니 매물대 눌림목';prompt=build('조합 '+picked.join('+'),picked,'결론: 선택한 관점들이 같은 방향인지 충돌하는지 한 문단으로 정리하세요.','elite');extra=tail.join(' ');}
 else return null;
 return prompt+(language==='en'?'\n\n[Language] The app is in English: answer in English.':'')+(extra?'\n\n[추가 요청]\n'+extra:'');
}
