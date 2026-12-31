// The screener's AI on the web. In the PC app the AI calls tools (get_formula_spec, check_formula, run_screener); with the visitor's own
// API key it only answers in text. So the formula rules go along with the question and the search comes back as one JSON block, which is
// checked and run here with the same run_screener.
const KO = () => window.pennyWeb.isKorean();
const RULES = spec => `

[실행 방법 · How to run]
이 화면에는 도구가 없습니다. get_formula_spec·check_formula·run_screener를 부르지 말고, 종목을 찾거나 조건을 바꾸는 요청이면 답 끝에 아래 형식의 코드 블록을 정확히 하나 쓰세요. 앱이 그 블록을 검증해서 바로 검색합니다. 질문·설명 요청이면 블록을 쓰지 마세요.
\`\`\`json
{"run_screener":{"title":"짧은 이름","formula":{...},"scope":"nasdaq100","interval":"1d"}}
\`\`\`
- scope: watch, sp500, nasdaq100, dow30, US, KR, binance, custom 중 하나. custom이면 "symbols":["AAPL","005930"]도 함께 씁니다. upbit는 웹에서 쓸 수 없습니다.
- interval: 1d, 1h, 15m 중 하나. limit(최대 종목 수)은 필요할 때만.
- formula는 반드시 다음 형식의 참/거짓 조건식입니다: ${JSON.stringify(spec)}
${KO() ? '한국어로 답하세요.' : 'Answer in English.'}`;
export function readSearch(text) {
  const blocks = [...String(text).matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map(m => m[1]);
  for (const b of blocks.reverse()) try { const v = JSON.parse(b), s = v.run_screener || (v.formula ? v : null); if (s?.formula) return s; } catch { /* not a search */ }
  return null;
}
export async function screenOnWeb(run, text, opts, send) {
  const spec = await window.agentBridge.run('get_formula_spec', {});
  return run('screen', text + RULES(spec), ev => {
    if (ev.type !== 'done') return send(ev);
    void (async () => {
      const search = readSearch(ev.raw); let problem = '';
      if (search) try { const r = await window.agentBridge.run('run_screener', search); if (r.valid === false) problem = r.errors.slice(0, 3).join(' · '); } catch (e) { problem = e.message; }
      else if (/run_screener/.test(ev.raw || '')) problem = KO() ? 'AI 답의 형식이 맞지 않습니다.' : 'The answer of the AI had the wrong format.';
      if (problem) send({ type: 'error', text: (KO() ? 'AI가 만든 조건식을 실행하지 못했습니다. 다시 요청해 주세요. ' : 'The formula of the AI could not be run. Please ask again. ') + problem, raw: ev.raw });
      send(ev);
    })();
  }, opts);
}
