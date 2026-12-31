// The sub-tab / extension "input spec + design rules" that is handed to an LLM. Built from the same constants the validator uses, so it never drifts.
const catalog=require('./shelf-catalog.json');
const {FORMAT,PERMISSIONS,TARGETS,CALLS,ACCENTS}=require('./extension-schema.cjs');
function specText(){
 const perms=Object.entries(PERMISSIONS).map(([k,v])=>`  - ${k}: ${v}`).join('\n');
 const calls=Object.entries(CALLS).map(([k,v])=>`  - ${k}(${v.join(', ')})`).join('\n');
 return `# Penny Chart 서브탭 / 확장 입력 규격 (${FORMAT})

당신(LLM)의 일: 사용자가 자연어로 설명한 서브탭을 아래 규격의 **JSON 파일 하나**로 만드는 것입니다.
코드는 쓰지 않습니다. 이 규격에 없는 항목은 앱이 거부합니다. 설명 문장 없이 JSON만 출력하세요(코드블록 허용).

## 1. 전체 모양
{
  "format": "${FORMAT}",
  "manifest": { "id": "소문자-숫자.-_ 2~60자", "name": "표시 이름 1~40자", "version": "1.0.0", "author": "선택 1~60자", "description": "선택 1~300자", "permissions": ["필요한 권한만"] },
  "contributes": { "panels": [ ... ], "menus": [ ... ], "screens": [ ... ], "actions": [ ... ] }
}
최상위에는 format, manifest, contributes 만 둘 수 있습니다. contributes 안에는 필요한 것만 넣으세요.

## 2. 권한 (manifest.permissions, 쓰는 것만)
${perms}
- panels 를 쓰면 "panel.add", menus 는 "menu.add", screens 는 "screener.add", actions 는 "chart.control" 이 꼭 필요합니다.

## 3. 서브탭 = contributes.panels (최대 10개)
{ "id": "slug", "title": "탭 이름 1~20자", "design": { ... }, "components": [ 1~50개 ] }
구성요소(components)는 이 네 가지뿐입니다.
- {"type":"text","text":"본문 1~2000자"}   ← 줄바꿈은 \\n
- {"type":"stat","label":"항목 1~40자","value":"값(문자/숫자 60자 이하)"}
- {"type":"symbols","symbols":["NVDA","005930","BTCUSDT"]}   ← 종목 코드 1~100개, 누르면 차트가 열림
- {"type":"news","label":"선택(40자)","scope":"mixed|urgent|global|korea","keywords":["전쟁","관세"],"limit":10}   ← 앱이 가진 뉴스(FinancialJuice·CNBC·한국경제)의 제목을 보여 주는 칸. scope: mixed=전체, urgent=긴급만, global=해외, korea=한국. keywords 는 제목에 그 단어(영어는 대소문자 무시)가 하나라도 들어 있는 것만 남김(최대 10개, 각 20자, 생략하면 전부). limit 3~30. 5분마다 갱신, 누르면 원문이 열림. **제목만** 보여 주며 본문 요약·번역·AI 판단은 하지 않음. 탭당 news 칸은 하나만 씁니다.
서브탭은 표시 전용입니다. 뉴스 칸을 빼면 실시간으로 계산되는 표나 그래프, 외부 데이터 조회는 지원하지 않습니다. 뉴스는 "주제를 이해해서 고르는" 것이 아니라 키워드 포함 여부로만 거릅니다(예: 지정학 → 전쟁, 중동, 제재, 관세, 휴전, war, sanctions …처럼 키워드를 넉넉히 직접 골라 넣으세요). 그 밖의 것을 원하면 "지원하지 않는다"고 말하고, 대신 symbols 목록·설명 text·screens(조건) 조합을 제안하세요.

## 4. 디자인 규칙 (design, 모두 선택)
색·크기를 직접 쓰지 말고 아래 이름표(토큰)만 씁니다. 임의의 CSS, 색상 코드, 이미지, 글꼴은 거부됩니다.
- icon: "auto" 또는 ${catalog.icons.slice(0,24).join(', ')} 등 (아이콘 이름은 앱 목록에 있는 것만)
- accent(강조색): ${ACCENTS.join(' | ')}
- weight: normal | bold      size: s | m | l      emphasis: true | false (배경 강조)
- density: compact | normal | roomy (간격)
- layout: { "type": "single | split", "ratio": 0.15~0.7, "position": "main | child" }  ← split 이면 위·아래로 나눠 서브창에 띄움
- title: { "show": true|false, "align": "left | center" }
디자인 원칙: ① 제목은 짧게(2~6글자) ② 본문은 한 덩어리가 너무 길지 않게 text 를 여러 개로 나눔 ③ 핵심 숫자는 stat 으로 ④ 강조색은 탭 하나에 하나만 ⑤ 정보가 많으면 density: compact.

## 5. 버튼/메뉴 = contributes.menus (최대 20개, 선택)
{ "target": "${TARGETS.join(' | ')}", "label": "1~30자", "icon": "auto|아이콘", "action": "actions 의 id", "design": { ... } }

## 6. 동작 = contributes.actions (최대 50개, 선택)
{ "id": "slug", "call": "아래 중 하나", "args": { 허용된 인자만 } }
허용되는 call 과 인자:
${calls}
주문·계좌·돈과 관련된 기능은 확장에서 쓸 수 없습니다.

## 7. 조건(스크리너) = contributes.screens (최대 20개, 선택, 권한 screener.add)
{ "id": "slug", "name": "1~40자", "when": <조건식> }
조건식은 JSON 트리입니다(코드 아님).
- 값: 숫자 | {"field":"open|high|low|close|volume|hl2|hlc3|ohlc4","back":N} | {"ind":"sma|ema|rsi|stdev|highest|lowest|roc|atr|bbUpper|bbLower|macd|macdSignal","period":N,"of":<값>,"back":N} | {"fn":"avg|max|min|sum|change","of":<값>,"bars":N} | {"math":"+|-|*|/","left":<값>,"right":<값>}
- 조건: {"op":">|<|>=|<=|==|!=","left":<값>,"right":<값>} | {"op":"crossAbove|crossBelow","left":..,"right":..} | {"op":"and|or","args":[..]} | {"op":"not","arg":..} | {"op":"consecutive|within","arg":<조건>,"bars":N}
앱이 지원하지 않는 데이터(재무, 뉴스, 지수 대비 강도 등)가 필요한 조건은 만들지 말고 "지원하지 않는다"고 사용자에게 알리세요.

## 8. 예시 — "AI 관련주 모아 보는 서브탭"
{
  "format": "${FORMAT}",
  "manifest": { "id": "ai-watch", "name": "AI 관련주", "version": "1.0.0", "description": "AI 대표 종목 모음", "permissions": ["panel.add"] },
  "contributes": { "panels": [ {
    "id": "ai-watch", "title": "AI주",
    "design": { "accent": "cyan", "weight": "bold", "density": "compact" },
    "components": [
      { "type": "text", "text": "AI 반도체·소프트웨어 대표 종목" },
      { "type": "stat", "label": "기준", "value": "직접 선정" },
      { "type": "symbols", "symbols": ["NVDA", "AMD", "MSFT", "PLTR"] }
    ] } ] }
}

## 8-2. 예시 — "지정학 뉴스만 모아 보는 서브탭"
{
  "format": "penny-extension/1",
  "manifest": { "id": "geo-news", "name": "지정학 뉴스", "version": "1.0.0", "permissions": ["panel.add"] },
  "contributes": { "panels": [ {
    "id": "geo-news", "title": "지정학", "design": { "accent": "red", "density": "compact" },
    "components": [
      { "type": "text", "text": "전쟁·제재·무역 갈등 관련 제목만 모읍니다." },
      { "type": "news", "scope": "mixed", "limit": 15, "keywords": ["전쟁", "중동", "우크라이나", "제재", "관세", "휴전", "war", "sanction", "tariff", "missile"] }
    ] } ] }
}

## 9. 출력 전에 확인할 것
- JSON 문법이 맞는가(마지막 쉼표 없음, 따옴표 짝). - id 는 소문자·숫자·.-_ 인가. - 쓴 기능에 맞는 권한이 permissions 에 있는가.
- 규격에 없는 키를 만들지 않았는가. - 주문·계좌·코드 실행을 넣지 않았는가.
완성한 JSON은 전체 옵션 › 보조탭 관리 › AI로 보조탭 만들기 · JSON 가져오기의 "붙여넣어 추가"에 붙여넣거나 *.penny.json 파일로 저장해 받은편지함에 넣습니다. 앱이 검증합니다. 보조탭(panels)만 있는 확장은 자동 설치를 켜 둔 경우 바로 설치되고, 메뉴·동작·조건이 들어 있으면 사용자가 확인한 뒤에만 설치됩니다.
`;
}
module.exports={specText};
