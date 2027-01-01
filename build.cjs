// Builds the web version: node build.cjs [--out <folder>] (default ./dist)
// ./src is the screen of the PC app (penny-chart-source) and the host modules the page runs itself; ./client is what only the web has.
// The source is only read. Every text change below must match exactly once, so an update that moves the code stops the build
// instead of shipping a half-patched page.
const fs = require('fs'), path = require('path');
const opt = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const SRC = path.resolve(opt('--src') || path.join(__dirname, 'src')), OUT = path.resolve(opt('--out') || path.join(__dirname, 'dist'));
const APP = path.join(OUT, 'app'), CLIENT = path.join(__dirname, 'client'), R = path.join(SRC, 'renderer');
const read = f => fs.readFileSync(f, 'utf8'), write = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
// Web releases are independent of the desktop snapshot they use.
const version = '4.1.0';
const pcSourceVersion = JSON.parse(read(path.join(SRC, 'package.json'))).version;
function patch(file, from, to) { const f = path.join(APP, file), s = read(f); if (s.split(from).length !== 2) throw Error(`${file}: expected exactly once: ${from.slice(0, 80)}`); write(f, s.replace(from, () => to)); }

// the web addresses behind the buttons of the PC app
function localeText(id, ko, en) { for (const [lang, to] of [['ko', ko], ['en', en]]) { const f = path.join(APP, 'locales', lang + '.mjs'), t = read(f), m = new RegExp(`"${id.replace('.', '\\.')}": "(?:[^"\\\\]|\\\\.)*"`).exec(t); if (!m) throw Error(lang + ': ' + id); write(f, t.replace(m[0], () => `"${id}": ${JSON.stringify(to)}`)); } }
function links() {
  const m = /const LINKS=(\{[\s\S]*?\});if\(!LINKS\[id\]\)/.exec(read(path.join(SRC, 'toss-backend.cjs'))); if (!m) throw Error('toss-backend.cjs: LINKS not found');
  return { itickKey: 'https://itick.org/register', ...new Function('return ' + m[1])() };
}
const HOST_MODULES = ['shelf-schema.cjs', 'crypto-backend.cjs', 'layout-store.cjs', 'presentation.cjs', 'app-preferences.cjs', 'broker-engine.cjs', 'broker-flow.cjs', 'preload.cjs',
  'research-snapshot.cjs', 'fmp-data.cjs', 'fmp-financials.cjs', 'sec-data.cjs', 'sec-financials.cjs', 'financial-data.cjs', 'trading-agents.cjs', 'history-packs.cjs', 'market-widgets.cjs', 'stock-news.cjs', 'coin-flow.cjs', 'cftc-cot.cjs', 'breadth-universe.cjs', 'credential-policy.cjs', 'data-folders.cjs', 'bundle-files.cjs', 'extension-schema.cjs', 'extension-spec.cjs', 'extensions.cjs', 'modules.cjs'];
// the commands of the PC app's AI connection that this page answers (client/commands.mjs), as mcp-server.cjs describes them
const NOT_HERE = ['place_order', 'cancel_order', 'get_orders', 'get_accounts', 'get_trading_access', 'get_ai_presets', 'edit_ai_presets', 'undo_ai_presets_edit'];
function commandList() {
  const { TOOLS } = require(path.join(SRC, 'mcp-server.cjs')), str = description => ({ type: 'string', description }), day = str('YYYY-MM-DD'), list = { type: 'array', items: { type: 'string' }, maxItems: 20 };
  const WEB = {
    get_candles: ['봉 데이터(OHLCV)를 가져옵니다. symbol을 생략하면 선택 차트의 봉을, 지정하면 차트를 바꾸지 않고 그 종목을 받아 옵니다. interval: 코인 1m·5m·15m·30m·1h·4h·1d, 주식 1m·15m·30m·1h·1d(기본 1d). 주식은 로그인이 필요합니다. 시간은 UTC 초.', { symbol: str('선택: 종목'), interval: str('symbol을 지정할 때의 봉 주기'), count: { type: 'integer', minimum: 1, maximum: 2000 }, pane: str('선택: 차트 영역 ID') }],
    get_quotes: ['여러 종목의 현재가·전일 대비를 조회합니다. 코인은 바로 조회하고, 주식은 화면이 가진 마지막 값이며 없으면 null입니다.'],
    set_layout: ['차트 분할을 바꿉니다. 웹 화면은 1개(1x1), 2개(1x2·2x1), 4개(2x2)로 나뉩니다.'],
    screenshot: ['차트를 PNG로 돌려줍니다(png: base64). area가 window면 화면의 모든 차트를 담습니다. 글자 메뉴는 담기지 않습니다.', { area: { type: 'string', enum: ['chart', 'window'] } }],
    get_history_coverage: ['종목별로 이 브라우저에 저장된 과거 봉의 범위를 알려 줍니다.', { symbols: list }, ['symbols']],
    download_history: ['기간의 봉을 받아 CSV 파일로 저장합니다(내려받기 폴더 또는 사용자가 고른 폴더). interval: 1m·15m·30m·1h·1d.', { symbols: list, from: day, to: day, interval: { type: 'string', enum: ['1m', '15m', '30m', '1h', '1d'] } }, ['symbols', 'from', 'to']],
  };
  for (const n of [...NOT_HERE, ...Object.keys(WEB)]) if (!TOOLS.some(t => t.name === n)) throw Error('mcp-server.cjs: no command ' + n);
  return { left: NOT_HERE, commands: TOOLS.filter(t => !NOT_HERE.includes(t.name)).map(({ name, description, inputSchema }) => { const [text, properties, required] = WEB[name] || []; return { name, description: text || description, inputSchema: properties ? { type: 'object', properties, ...(required ? { required } : {}) } : inputSchema }; }) };
}
let modulesJson = '';
function hostScript() {
  const sources = HOST_MODULES.map(name => {
    let s = read(path.join(SRC, name));
    const swap = (a, b) => { if (s.split(a).length !== 2) throw Error(`${name}: expected exactly once: ${a.slice(0, 80)}`); s = s.replace(a, () => b); };
    if (name === 'app-preferences.cjs') swap("import('./renderer/shortcut-model.mjs')", "import(new URL('./shortcut-model.mjs',document.baseURI).href)");
    // saved keys the browser keeps for itself (Ctrl+T, Ctrl+W, Ctrl+Tab) never reach a page: the ones of this version take their place
    if (name === 'app-preferences.cjs') swap("if(saved.shortcuts)saved.shortcuts=stripReserved(saved.shortcuts);", "if(saved.shortcuts){saved.shortcuts=stripReserved(saved.shortcuts);const used=new Set(Object.values(saved.shortcuts).flat());for(const [id,from,to] of [['newTab','Ctrl+T','Shift+N'],['closeTab','Ctrl+W','Shift+X'],['nextTab','Ctrl+Tab','Shift+.'],['previousTab','Ctrl+Shift+Tab','Shift+,']]){const keys=saved.shortcuts[id];if(Array.isArray(keys)&&keys.includes(from)&&!used.has(to))saved.shortcuts[id]=keys.map(k=>k===from?to:k);}}");
    if (name === 'crypto-backend.cjs') {
      // Upbit is off on the web: one request per 10 s for browsers, and its terms do not settle public display
      swap("request('https://api.upbit.com/v1/market/all?is_details=false').then(rows=>rows.filter(r=>r.market.startsWith('KRW-')).map(r=>({symbol:r.market,name:r.korean_name+' · '+r.english_name,market:'CRYPTO',exchange:'UPBIT',currency:'KRW'}))),", '');
      swap('/api/v3/exchangeInfo', '/api/v3/exchangeInfo?permissions=SPOT&showPermissionSets=false&symbolStatus=TRADING');
      swap("s.status==='TRADING'&&s.isSpotTradingAllowed", "s.status==='TRADING'");
      swap('Math.min(200,Number(countBack)||200)', 'Math.min(1000,Number(countBack)||200)');   // downloads of a range ask for the most Binance gives
    }
    if (name === 'sec-data.cjs') {      // the address stays with the keys of this browser (client/keys.js), not with the settings saved to an account
      swap("configFile=path.join(root,'sec-settings.json')", "configFile=path.join(dir,'settings.json')");
      swap('nextAt=clock()+350;', 'nextAt=clock()+550;');      // the relay takes 120 requests a minute
      swap('fetcher=fetch,', "fetcher=require('web-fetch').sec,");
    }
    // the panels (client/panels.js): the same requests through this site's server, all prices of a moment at once
    if (name === 'market-widgets.cjs') {
      swap("const r=await fetch(url,{headers:{'User-Agent':'Penny Chart market display'},signal:AbortSignal.timeout(12000)});", "const r=await require('web-fetch').site(url);");
      for (const job of ['japanJob', 'koreaJob']) swap(`setTimeout(()=>${job}=null,3600000).unref()`, `setTimeout(()=>${job}=null,3600000)`);
      swap('const rows=[];for(const id of [...new Set(ids)])rows.push(await one(id));return rows;', 'return Promise.all([...new Set(ids)].map(one));');
      swap("async function koreaRates(requestedDate){", "async function koreaRates(requestedDate){throw Error(require('./main-locale.cjs').language()==='en'?'Korean yields have no chart on the web.':'한국 국채 금리는 웹에서 차트가 없습니다. 현재값만 나옵니다.');");
    }
    if (name === 'stock-news.cjs') { swap(" {id:'hk',url:'https://www.hankyung.com/feed/finance',hosts:['www.hankyung.com'],home:'KR',on:true},", ''); swap("KR:'hk',", "KR:'yna',"); }      // that site answers servers with a robot check
    if (name === 'stock-news.cjs') swap('const r=await fetch(url,{signal:AbortSignal.timeout(10000)});', "const r=await require('web-fetch').site(url);");
    if (name === 'coin-flow.cjs') swap('const ok=(async()=>{const rows=[];', 'const ok=(async()=>{return [];const rows=[];');      // OKX does not answer a browser
    if (name === 'extension-schema.cjs') swap("import('./renderer/formula.mjs')", "import(new URL('./formula.mjs',document.baseURI).href)");
    if (name === 'modules.cjs') swap('new URL(req.url).hostname', "req.url.split('/')[2]");      // browsers differ on names of unknown schemes
    if (name === 'extension-spec.cjs') swap('AI로 보조탭 만들기 · JSON 가져오기의 "붙여넣어 추가"에 붙여넣거나 *.penny.json 파일로 저장해 받은편지함에 넣습니다.', '보조탭 JSON 가져오기의 "붙여넣어 추가"에 붙여넣습니다.');
    if (name === 'breadth-universe.cjs') { swap('YIELD_MS=40', 'YIELD_MS=0'); swap('START_DELAY_MS-process.uptime()*1000', '-1'); }
    return { name, s };
  });
  const core = read(path.join(CLIENT, 'host-core.js')).replace('/*INSTALLED_ONLY*/', () => read(path.join(CLIENT, 'installed-only.js'))).replace('/*BAR_STORE*/', () => read(path.join(CLIENT, 'bar-store.js'))).replace('/*AI_DIRECT*/', () => read(path.join(CLIENT, 'ai-direct.js'))).replace('/*STOCKS*/', () => read(path.join(CLIENT, 'sources.js')) + read(path.join(CLIENT, 'stocks.js'))).replace('/*FINER_BARS*/', () => read(path.join(CLIENT, 'finer-bars.js')))
    .replace('/*RECORDS*/', () => read(path.join(CLIENT, 'records.js'))).replace('/*DAYS*/', () => read(path.join(CLIENT, 'days.js'))).replace('/*KEYS*/', () => read(path.join(CLIENT, 'keys.js'))).replace('/*WINDOWS*/', () => read(path.join(CLIENT, 'windows.js'))).replace('/*PANELS*/', () => read(path.join(CLIENT, 'panels.js'))).replace('/*DATA_PAGE*/', () => read(path.join(CLIENT, 'data-page.js'))).replace('/*COMMANDS*/', () => read(path.join(CLIENT, 'commands.js')));
  const keys = new Set([...(sources.map(x => x.s).join('\n') + core).matchAll(/["'][a-zA-Z]\w*\.[\w.]+["']/g)].map(m => m[0].slice(1, -1)));
  const strings = {};
  for (const lang of ['ko', 'en']) { const t = read(path.join(R, 'locales', lang + '.mjs')), all = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); strings[lang] = Object.fromEntries([...keys, ...Object.keys(all).filter(k => /^(backtestLab\.pack|historyPacks|newsSrc)\./.test(k))].filter(k => all[k] !== undefined).map(k => [k, all[k]])); }
  const modules = sources.map(x => `${JSON.stringify(x.name)}:function(module,exports,require,process,Buffer){\n${x.s}\n}`).join(',\n');
  modulesJson = ['shelf-catalog.json', 'history-packs.json', 'factory.json', 'macro-world.json'].map(f => `,\n"${f}":function(module){module.exports=${JSON.stringify(JSON.parse(read(path.join(SRC, f))))}}`).join('');
  return `(()=>{\nconst VERSION=${JSON.stringify(version)},LINKS=${JSON.stringify(links())},STRINGS=${JSON.stringify(strings)},MODULES={\n${modules}${modulesJson}\n};\n${core}\n})();\n`;
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.cpSync(R, APP, { recursive: true });
  for (const f of ['locale-audit.json', 'pine/README.md']) fs.rmSync(path.join(APP, f), { force: true });

  patch('app.mjs', "await mount('free');if(window.desktopWindow.detached)", "await mount('crypto_binance');if(window.desktopWindow.detached)");
  // The runner is sandboxed by its response header (_headers below). With the iframe attribute on top of it the page never answered,
  // so the attribute goes and the runner itself refuses to start when it is not in an opaque origin.
  patch('script-js.mjs', "frame.src = 'penny-module://script-runner/';", "frame.src = 'script-runner';");
  patch('script-js.mjs', "frame.setAttribute('sandbox', 'allow-scripts');", '');
  patch('script-runner.html', '<script>', "<script>\nif (self.origin !== 'null') throw new Error('script runner: not sandboxed');\n");
  // dialogs stay in the page: no pop-up windows in a browser
  patch('popout.mjs', "const popupName=", "if (window.pennyWeb) return false; const popupName=");

  // first visit: the layout of the PC app; on a phone one chart, the watch list one tap away;
  // the right column starts folded on a small laptop so the chart keeps its width
  patch('dock-workspace.mjs', "}catch{}tree=layoutPreset('analysis');floating=[];sides={left:{group:leaf([]),width:250,visible:false},right:{group:leaf([]),width:330,visible:false}};", "}catch{}const small=innerWidth<820;tree=layoutPreset(small?'single':'analysis');floating=[];sides={left:{group:leaf([]),width:250,visible:false},right:{group:leaf((small?['watch']:['coinflow','news','verdict','macro','breadth','compass','order','social']).filter(k=>panels.has(k))),width:330,visible:!small,collapsed:!small&&innerWidth<1800}};");

  patch('dock-workspace.mjs', 'side.group.active=key;side.visible=true;side.collapsed=false;}render();save();}', "if(window.pennyWeb&&performance.now()<15000){if(side.group.tabs.length===1){side.group.active=key;side.visible=innerWidth>=820;side.collapsed=innerWidth<1800;}}else{side.group.active=key;side.visible=true;side.collapsed=false;}}render();save();}");
  // the first quotes come as soon as the list is on screen (the PC app gets them from its stream), then every 10 s
  // the live chart is always newer than the 24 h answer, which would leave the open pair without its change
  patch('watch-table.mjs', 'previousClose:+q.previousClose,time:q.timestamp}', 'previousClose:+q.previousClose,time:new Date().toISOString()}');
  patch('watch-table.mjs', 'setInterval(refresh,30000);', 'for(const ms of [1200,2500,5000])setTimeout(refresh,ms);setInterval(refresh,10000);');

  // the open pair gets its 24 h change even when it is not in the list; coins under 1 USDT keep their digits
  patch('watch-table.mjs', "coinsAll=allSymbols.filter(s=>s.endsWith('USDT')||s.startsWith('KRW-'))", "coinsAll=[...new Set([...allSymbols,window.grid?.active()?.widget.symbol()])].filter(s=>s?.endsWith('USDT'))");
  patch('watch-table.mjs', 'updateActive(symbol){currentSymbol=symbol;', 'updateActive(symbol){currentSymbol=symbol;scheduleRefresh();');
  patch('watch-table.mjs', '(Number.isInteger(v)||Math.abs(v)>=100)?0:2;', "(Number.isInteger(v)||Math.abs(v)>=100)?0:String(s).endsWith('USDT')&&v&&Math.abs(v)<10?Math.min(8,Math.max(3,3-Math.floor(Math.log10(Math.abs(v))))):2;");
  patch('symbol-details.mjs', "const fmt=(v,symbol,digits)=>Number.isFinite(v)?", "const fmt=(v,symbol,digits)=>Number.isFinite(v)&&v&&Math.abs(v)<10&&digits===undefined&&/USDT$/.test(symbol)?v.toFixed(Math.min(8,Math.max(3,3-Math.floor(Math.log10(Math.abs(v)))))):Number.isFinite(v)?");
  for (const [lang, from] of [['ko', /업비트 전일 대비 \/ | \(주식 시세는 토스 연결 필요\)/g], ['en', /Upbit previous close \/ | \(stocks require Toss\)/g]]) {
    const f = path.join(APP, 'locales', lang + '.mjs'), t = read(f); if (!from.test(t)) throw Error(lang + ': quote note not found'); write(f, t.replace(from, ''));
  }
  patch('crypto-symbols.mjs', 'export const CRYPTO_SYMBOLS=coins.flatMap(([code,name])=>', "const shown=name=>localStorage.getItem('penny.ui.language.v1')==='en'?name.replace(/[\\uac00-\\ud7a3]+/g,'').replace(/\\s+/g,' ').trim()||name:name;\nexport const CRYPTO_SYMBOLS=coins.map(([code,name])=>[code,shown(name)]).flatMap(([code,name])=>");
  patch('crypto-symbols.mjs', "name:'BNB 바이낸스코인'", "name:shown('BNB 바이낸스코인')");
  // the lists are those of the PC app; US stocks ask for an Alpaca key first, Korean stocks, rates, Upbit and AI rows answer with the note (client/stocks.js)
  patch('symbol-search.mjs', 'async function choose(){const e=results[cursor];if(!e)return;', 'async function choose(){const e=results[cursor];if(!e)return;if(window.pennyWeb?.blocked(e))return;');
  patch('app.mjs', 'window.openChartSymbol=async s=>{', 'window.openChartSymbol=async s=>{if(window.pennyWeb?.blocked(s))return;');
  // US stocks come from Alpaca with the visitor's own key (client/sources.js), through the stock feed of the PC app
  patch('app.mjs', "if(!stockModes.includes(mode)&&(!settings.hasClientId||!settings.hasClientSecret)){openSettings();", "if(!window.pennyWeb&&!stockModes.includes(mode)&&(!settings.hasClientId||!settings.hasClientSecret)){openSettings();");
  patch('app.mjs', "const providerName=m=>({", "const providerName=m=>({crypto_binance:window.pennyWeb?.stocks.sourceName(),");
  patch('app.mjs', 'l10n("ui.014e674d2939")', '(window.pennyWeb?window.pennyWeb.stocks.pollText():l10n("ui.014e674d2939"))');
  patch('watch-table.mjs', "bridge.onStream(payload=>{if((payload.provider||'toss')!==provider()||", "bridge.onStream(payload=>{if(!window.pennyWeb&&(payload.provider||'toss')!==provider()||");
  // with nothing saved yet the PC app reads 100 pages of minutes in the background; here the first page is enough, older ones come when asked for
  patch('toss-feed.mjs', 'gap=rows.length>0&&rows[0].time>latest&&Boolean(data.nextBefore);if(page===0', 'gap=rows.length>0&&rows[0].time>latest&&Boolean(data.nextBefore)&&!(window.pennyWeb&&latest===-Infinity);if(page===0');
  for (const [lang, from] of [['ko', '"코인 조회 오류: "'], ['en', '"Crypto fetch error: "']]) patch('locales/' + lang + '.mjs', from, lang === 'ko' ? '"조회 오류: "' : '"Fetch error: "');
  for (const [lang, from] of [['ko', '"토스 시세 · "'], ['en', '"Toss quotes · "']]) patch('locales/' + lang + '.mjs', from, lang === 'ko' ? '"시세 · "' : '"Quotes · "');
  patch('bookmark-star.mjs', "ok&&(mode==='toss'||", "ok&&(window.pennyWeb||mode==='toss'||");   // the live / delayed badge
  patch('market-session.mjs', 'function usHolidays(y){', 'export function usHolidays(y){');
  const needsPc = "/^(options-levels|ms-13)$/";
  patch('indicator-organizer.mjs', 'async function add(it, rowEl) {', `async function add(it, rowEl) {\n    if (window.pennyWeb && ${needsPc}.test(it.id)) { window.pennyWeb.installedOnly(it.name); return; }`);

  // AI tab: the visitor's own API key, called from the page (client/ai-direct.js). There are no chart tools, only the bars in the question.
  patch('ai-panel.mjs', "const guidance=engine==='grok-cli'?", "const guidance=window.pennyWeb||engine==='grok-cli'?");
  patch('ai-panel.mjs', "({codex:'Codex',claude:'Claude',opencode:l10n(\"ui.792f29b079ee\"),", "({codex:'OpenAI',claude:'Claude',opencode:'Gemini',");
  // the tab's help promises only what works here: no drawing, no control of the screen
  patch('ai-guide.mjs', "const lang=()=>String(", `if(window.pennyWeb){
 const only=(a,first)=>a.splice(0,a.length,...a.slice(0,a.indexOf(first)).filter(e=>!/그려|표시해|시간외|분할|주봉|draw|mark the|weekly/i.test(e)),...a.filter(e=>e[0]==='/'&&!e.includes(' ')));
 only(KO,'엔비디아 차트 열어 줘');only(EN,'Open the NVIDIA chart');
 T.ko.tips=['지금 보고 있는 차트(종목·주기·켜 둔 지표)의 최근 봉 자료를 질문과 함께 AI에 보냅니다. 다른 종목을 열면 대화도 바뀝니다.','평소 말로 물어보면 글로 답합니다. 차트에 직접 그리거나 화면을 바꾸는 것은 설치판에서 됩니다.','/ 를 치면 분석 명령 목록이 나옵니다. 📎 로 캡처 이미지를 붙여 같이 물어볼 수 있습니다.'];
 T.en.tips=['The latest bars of the chart you are looking at (symbol, interval, indicators that are on) go to the AI with your question. Open another symbol and the conversation switches with it.','Ask in plain words; the answer comes as text. Drawing on the chart and changing the screen are in the installed app.','Type / for the list of analysis commands. Attach a screenshot with 📎 to ask about it.'];
}
const lang=()=>String(`);
  patch('ai-model-picker.mjs', "const names={codex:'Codex',claude:'Claude Code',opencode:'OpenCode',", "const names={codex:'OpenAI',claude:'Claude',opencode:'Gemini',");
  patch('ai-model-picker.mjs', "'./assets/ai/'+icons[engine.value]+'.svg'", "engine.value==='opencode'?'./web/gemini.svg':'./assets/ai/'+icons[engine.value]+'.svg'");
  patch('ai-model-picker.mjs', "if(engine.value==='codex')model.add(", "if(engine.value==='codex'&&!window.pennyWeb)model.add(");
  patch('ai-model-picker.mjs', "m.name+(m.engine==='opencode'?", "m.name+(m.engine==='opencode'&&!window.pennyWeb?");
  patch('ai-model-picker.mjs', "note.textContent=engine.value==='grok-cli'?", "note.textContent=window.pennyWeb?window.pennyWeb.aiNote(engine.value):engine.value==='grok-cli'?");
  patch('ai-model-picker.mjs', " async function update(data){", " window.addEventListener('penny:ai-keys',()=>{catalog=null;void onChange();});\n async function update(data){");
  { const f = path.join(APP, 'index.html'); let t = read(f); for (const [a, b] of [['src="./assets/ai/openai.svg" alt="">Codex<', 'src="./assets/ai/openai.svg" alt="">OpenAI<'], ['alt="">Claude Code<', 'alt="">Claude<'], ['src="./assets/ai/opencode.svg" alt="">OpenCode<', 'src="./web/gemini.svg" alt="">Gemini<']]) { if (t.split(a).length !== 2) throw Error('index.html: ' + a); t = t.replace(a, b); } write(f, t); }
  // replay: a web copy of the module (client/chart-replay.mjs), made from exactly this PC file
  if (require('crypto').createHash('sha256').update(read(path.join(R, 'chart-replay.mjs')).replace(/\r\n/g, '\n')).digest('hex').slice(0, 16) !== '799cb7a3085eb052') throw Error('chart-replay.mjs of the PC app changed: bring the change into client/chart-replay.mjs, then update this hash');
  fs.copyFileSync(path.join(CLIENT, 'chart-replay.mjs'), path.join(APP, 'chart-replay.mjs'));

  // the PC app's windows lie over the charts (client/windows.js); child.js gives them the app's functions before anything else runs
  for (const f of ['screener.html', 'compass-window.html', 'backtest-lab.html', 'trading-agents.html', 'help-chat.html']) patch(f, '<script src="locale-gate.js"></script>', '<script src="web/child.js"></script><script src="locale-gate.js"></script><link rel="stylesheet" href="web/page.css">');
  for (const f of ['backtest-lab.html']) patch(f, 'frame-src penny-module:;', "frame-src 'self';");
  patch('embed-bridge.mjs', 'export const embedded=window.parent!==window;', 'export const embedded=window.parent!==window&&!window.pennyWeb;');
  patch('screener.mjs', "if(plan.prices&&!c.sample&&context.provider==='toss'&&", "if(!window.pennyWeb&&plan.prices&&!c.sample&&context.provider==='toss'&&");
  // the AI has no tools on the web: the formula comes back as text and is run here (client/ai-screen.mjs)
  patch('ai-tasks.mjs', 'window.screenerAiRun=(text,opts={})=>{screenRun?.cancel();screenRun=', "window.screenerAiRun=(text,opts={})=>{screenRun?.cancel();if(window.pennyWeb){const mine=screenRun={cancel(){mine.off=true;mine.run?.cancel();}};void import('./web/ai-screen.mjs').then(m=>m.screenOnWeb(runAiTask,text,opts,ev=>{if(!mine.off||ev.type==='done')window.tossDesk.screenerAiForward?.({type:ev.type,text:ev.text,raw:String(ev.raw||'').slice(-4000)});})).then(run=>{mine.run=run;if(mine.off)run.cancel();});return true;}screenRun=");
  patch('screener-chat.mjs', "const ENGINES=[['opencode',l10n(\"ui.eeff721b59f5\")],['claude','Claude'],['codex','Codex (ChatGPT)'],['grok','Grok (xAI)']];", "const ENGINES=[['opencode','Gemini'],['claude','Claude'],['codex','OpenAI']];");
  patch('trading-agents.mjs', 'async function loadModels(){', "window.addEventListener('penny:ai-keys',()=>void loadModels());\nasync function loadModels(){");
  patch('screener-chat.mjs', ' async function loadModels(){', " window.addEventListener('penny:ai-keys',()=>void loadModels());\n async function loadModels(){");
  patch('screener.mjs', ':crypto?r.exchange:context.provider}', ":crypto?r.exchange:window.pennyWeb?window.pennyWeb.stocks.sourceName():context.provider}");
  patch('locales/ko.mjs', '"연락 이메일 · SEC가 요청자 확인에만 씀"', '"연락 이메일 · SEC가 요청자 확인에만 씀 · 이 브라우저에만 저장, 요청할 때 서버를 거쳐 SEC로 보냄"');
  patch('locales/en.mjs', '"Contact email · used only by the SEC to identify requests"', '"Contact email · used only by the SEC to identify requests · kept in this browser, passed on through this site with each request"');
  // ---- commands (client/commands.mjs, commands.js)
  patch('agent-bridge.mjs', "const s=resolveSymbol(symbol).symbol,iv=interval==='1d'?'1d':'1m',p=mode();", "if(window.pennyWeb)return window.pennyWeb.commands.bars(resolveSymbol(symbol).symbol,interval,count);\n  const s=resolveSymbol(symbol).symbol,iv=interval==='1d'?'1d':'1m',p=mode();");
  patch('agent-bridge.mjs', "const stored=await call('getCachedHistory',{symbol:sym,interval:'1d',limit:50000,adjusted:true}).catch(()=>null);", "const stored=await (window.pennyWeb?window.pennyWeb.commands.daily(sym):call('getCachedHistory',{symbol:sym,interval:'1d',limit:50000,adjusted:true})).catch(()=>null);");
  patch('module-host.mjs', "f.src = 'penny-module://' + (preview ? 'preview-' : '') + id + '/';", 'window.pennyWeb.modulePage(f, id, preview);');
  // a coin by its Korean name: 이더 -> 이더리움 before companies with the same letters inside
  patch('universe.mjs', '    if (sym === q) score = 100;', "    const coin = e.market === 'CRYPTO' && /[\uac00-\ud7a3]/.test(q) && name.split(/\s+/).find(w => w.startsWith(q));\n    if (sym === q) score = 100;\n    else if (coin) score = 99 - Math.min(9, coin.length - q.length);");
  for (const [id, ko, en] of [
    ['ui.770f7c048b40', '보조탭 JSON 가져오기', 'Import a subtab from JSON'],
    ['ui.cb2cfb2451c6', '보조탭을 적은 JSON을 "붙여넣어 추가"에 넣으면 검증한 뒤 보조탭이 생깁니다. 적는 방법은 규격 복사로 볼 수 있습니다. 이 브라우저에만 저장됩니다.', 'Paste the JSON of a subtab to add it after a check. Copy the specification to see how it is written. It is kept in this browser only.'],
    ['ui.aca1ab95b0a2', '규격 복사', 'Copy the specification'],
    ['ui.40a9055255a5', '보조탭 JSON을 여기에 붙여넣으세요', 'Paste the JSON of a subtab here'],
    ['ui.4bcfb287eb28', '설치 전에 붙는 위치와 필요한 권한을 확인하세요. 확장은 코드를 실행하지 못하고, 주문·계좌 기능은 쓸 수 없습니다.', 'Review the location and permissions before installing. Extensions cannot execute code or access orders and accounts.'],
    ['ui.eb5dbc021727', '설치 대기', 'Pending installation'],
    ['ui.2edb989da186', '추가하려는 보조탭', 'Subtabs to add'],
    ['ui.d84ac150697a', '없습니다.', 'None.'],
    ['menus.cc565c8e1b47', '규격을 복사했습니다.', 'Specification copied.'],
    ['menus.d1db688695f0', '검증 실패 — 아래 오류를 고쳐 주세요.', 'Validation failed — correct these errors.'],
    ['panels.moduleHelp', '표·그래프·버튼이 있는 도구형 보조탭의 미리보기와 권한을 여기에서 확인합니다.', 'Review the preview and permissions of subtabs with tables, graphs or buttons here.'],
    ['agb.aiFound', '찾은 종목', 'Symbols found'],
  ]) for (const [lang, to] of [['ko', ko], ['en', en]]) { const f = path.join(APP, 'locales', lang + '.mjs'), t = read(f), m = new RegExp(`"${id.replace('.', '\\.')}": "(?:[^"\\\\]|\\\\.)*"`).exec(t); if (!m) throw Error(lang + ': ' + id); write(f, t.replace(m[0], () => `"${id}": ${JSON.stringify(to)}`)); }
  for (const [lang, id, to] of [['ko', 'ui.0f02cc2d3abe', '실시간 시세'], ['en', 'ui.0f02cc2d3abe', 'Live quotes'], ['ko', 'ui.ee2a710bd265', 'FMP 키를 이 브라우저에서 지웠습니다.'], ['en', 'ui.ee2a710bd265', 'The FMP key was erased from this browser.'], ['ko', 'ui.77a57587a6b6', '연결 성공 · 미국 주식을 Alpaca 시세로 봅니다'], ['en', 'ui.77a57587a6b6', 'Connected · US stocks now come from Alpaca'], ['ko', 'ui.e1e709f31f13', '연결을 해제했습니다. 미국 주식은 Yahoo 시세로 나옵니다.'], ['en', 'ui.e1e709f31f13', 'Disconnected. US stocks come from Yahoo again.']]) {
    const f = path.join(APP, 'locales', lang + '.mjs'), t = read(f), m = new RegExp(`"${id}": "[^"]*"`).exec(t); if (!m) throw Error(lang + ': ' + id); write(f, t.replace(m[0], () => `"${id}": ${JSON.stringify(to)}`));
  }
  // when the data was fetched, to the minute, next to the lines that gave only a date
  patch('market-state-ui.mjs', '(progress.local.aggregated+progress.local.closeOnly).toLocaleString(uiLocale())+l10n("ui.06cf3e90de6e"));', '(progress.local.aggregated+progress.local.closeOnly).toLocaleString(uiLocale())+l10n("ui.06cf3e90de6e")+(window.pennyWeb?.collected(p.symbols)||""));');
  patch('compass-dashboard.mjs', "{d:result?.asOf||hm.rows[0]?.date||''})+(hm", "{d:result?.asOf||hm.rows[0]?.date||''})+(window.pennyWeb?.collected(data?.symbols,' / ')||'')+(hm");
  patch('compass-dashboard.mjs', 'lines.replaceChildren(...overviewNodes(summaryValue));', "lines.replaceChildren(...overviewNodes(summaryValue));if(!full&&window.pennyWeb){const at=window.pennyWeb.collected(data?.symbols,'');if(at)lines.append(make('small','cmp-summary-foot',at));}");
  patch('compass-breadth.mjs', "t('brd.metaDay',{d:v.asOf||'-'}),", "t('brd.metaDay',{d:v.asOf||'-'}),window.pennyWeb?.collected(data?.symbols,'')||'',");
  patch('sector-rotation.mjs', `(failed.length?l10n("ui.eef1498c0946")+failed.join(', '):'')+`, `(window.pennyWeb?.collected(Object.keys(result?.data||{}))||'')+(failed.length?l10n("ui.eef1498c0946")+failed.join(', '):'')+`);
  patch('breadth-panel.mjs', "S.universe[pick.value])+(busy?", "S.universe[pick.value])+(window.pennyWeb&&raw?.builtAt?' · '+window.pennyWeb.collectedAt(raw.builtAt):'')+(busy?");
  patch('screener.mjs', 'p8:(new Date().toLocaleTimeString(uiLocale()))});', "p8:(new Date().toLocaleTimeString(uiLocale()))})+(!c.sample&&window.pennyWeb?.collected(target.map(x=>x?.symbol||x))||'');");
  // Options > Connections: the cards of the PC app with keys of this browser (client/keys.js)
  // Web Alpaca card is rendered by market-ui.mjs from the actual scoped key store.
  patch('connect-ui.mjs', 'function renderAlpaca(){', 'function renderAlpaca(){if(window.pennyWeb)return;');
  patch('connect-ui.mjs', "keep=sel.value||'toss'", "first=window.pennyWeb&&!sel.dataset.web,keep=(first?(sel.dataset.web='1',brokers.activeProvider==='toss'?'kiwoom':brokers.activeProvider):sel.value)||'toss'");
  patch('connect-ui.mjs', '+l10n("ui.d2a30eb14856"))', `+(window.pennyWeb&&!['kiwoom','ls'].includes(p.id)?(window.pennyWeb.isKorean()?' · 웹에서 연결 불가':' · not on the web'):l10n("ui.d2a30eb14856")))`);
  patch('connect-ui.mjs', '(tossOn()?l10n("ui.88d01ef51293"):\'\')', `(window.pennyWeb?(window.pennyWeb.isKorean()?' · 웹에서 연결 불가':' · not on the web'):tossOn()?l10n("ui.88d01ef51293"):'')`);
  patch('connect-ui.mjs', 'isToss?l10n("ui.df18435782af"):', 'isToss?(window.pennyWeb?.noBrowser(\'toss\')||l10n("ui.df18435782af")):');
  patch('connect-ui.mjs', "$('#cxDemo').disabled=", "$('#cxDemo').disabled=!!window.pennyWeb||");
  patch('connect-ui.mjs', "$('#cxVenue').disabled=", "$('#cxVenue').disabled=!!window.pennyWeb||");
  patch('connect-ui.mjs', 'window.ready=window.selectMode(id);await window.ready;', 'if(!window.pennyWeb){window.ready=window.selectMode(id);await window.ready;}');
  patch('conn-state.mjs', '키는 이 PC에만 암호화해 저장합니다.', '키는 이 브라우저에만 저장합니다.');
  patch('conn-state.mjs', 'Keys are stored encrypted on this PC only.', 'Keys are stored in this browser only.');
  patch('conn-state.mjs', '지금 차트 시세와 주문에 쓰는 연결입니다.', '지금 차트 시세에 쓰는 연결입니다.');
  patch('conn-state.mjs', 'the charts use for quotes and orders.', 'the charts use for quotes.');

  // ---- no AI on the web (2026-12-24, the user's decision; the version with it: old/2026-12-24-with-ai). What is left in the pages is hidden by web.css and page.css
  patch('shelf-model.mjs', "['tradingAgents','TradingAgents','tradingAgents'],", '');
  patch('shelf-model.mjs', "...SHORTCUTS.filter(a=>a.id!=='linkMenu')", "...SHORTCUTS.filter(a=>a.id!=='linkMenu'&&a.id!=='aiPanel')");
  patch('shortcut-model.mjs', `{id:'aiPanel',label:l10n("ui.1855ea2aca34"),keys:[]},`, '');
  patch('shortcut-model.mjs', "aiPanel:['Shift+A'],", '');
  patch('shortcut-model.mjs', "'Alt+A':['aiPanel','Shift+A'],", '');
  patch('ai-bar.mjs', "if(e.ctrlKey&&!e.shiftKey&&!e.altKey&&(e.key==='j'||e.key==='J')", "if(!window.pennyWeb&&e.ctrlKey&&!e.shiftKey&&!e.altKey&&(e.key==='j'||e.key==='J')");
  patch('penny-assistant.mjs', "if(e.ctrlKey&&!e.shiftKey&&e.key.toLowerCase()==='j')", "if(!window.pennyWeb&&e.ctrlKey&&!e.shiftKey&&e.key.toLowerCase()==='j')");
  patch('context-reset.mjs', 'fit.after(agents);', '');
  patch('symbol-ai.mjs', "if(extra.length){const hr=document.createElement('hr');menu.append(hr);for(", 'menu.replaceChildren();if(!extra.length){menu=null;return;}{for(');
  patch('screener-pick.mjs', 'ai=aiHost.symbolAI?', 'ai=false?');
  patch('symbol-search.mjs', "if(purpose==='chart'&&raw.length>=2&&tab==='all'){const rows=[{ai:'search'", "if(false){const rows=[{ai:'search'");
  patch('app-menu.mjs', `['AI',[['models',l10n("ui.a1f281d97f70")],['presets',l10n("ui.cd91f7e28903")]]],`, '');
  // the AI tab: no name, no place in saved layouts, the bookmarks get its space
  fs.appendFileSync(path.join(APP, 'presentation-ui.mjs'), '\n// web version: no AI tab\ndelete PANEL_NAMES.ai;\n');
  patch('panel-settings-model.mjs', 'export function panelAddable(state,id){return ', "export function panelAddable(state,id){return id!=='ai'&&(");
  patch('panel-settings-model.mjs', '||state.panelAddable.includes(id);}', '||state.panelAddable.includes(id));}');
  patch('compass-layout.mjs', "n.tabs=n.tabs.filter(k=>k!=='campus');", "n.tabs=n.tabs.filter(k=>k!=='campus'&&k!=='ai');");
  patch('compass-layout.mjs', "filter(f=>f.key!=='campus')", "filter(f=>f.key!=='campus'&&f.key!=='ai')");
  patch('compass-layout.mjs', "(side.group.tabs||[]).filter(k=>k!=='campus')", "(side.group.tabs||[]).filter(k=>k!=='campus'&&k!=='ai')");
  patch('dock-model.mjs', "split('y',leaf(['watch']),leaf(['ai']))", "leaf(['watch'])");
  patch('dock-workspace.mjs', "right:{group:leaf(['ai']),width:330,visible:false}", 'right:{group:leaf([]),width:330,visible:false}');
  patch('dock-workspace.mjs', "sides.right.group=leaf(['ai']);", 'sides.right.group=leaf([]);');
  patch('dock-workspace.mjs', "side==='left'?'watch':'ai'", "side==='left'?'watch':'coinflow'");

  // help: the guided tour and the manual work without an AI key; the tour leaves out the steps that set up the installed app
  { const f = path.join(APP, 'help-chat.html'); let t = read(f); for (const [a, b] of [['<option value="opencode">Muse Spark</option><option value="codex">Codex</option>', '<option value="opencode">Gemini</option><option value="codex">OpenAI</option>'], ['<option value="grok">Grok</option>', ''], ['<main><div class="topics">', '<main><div class="topics" id="webHelp"><button type="button" class="primary" id="helpTour"></button><a class="help-link" id="helpManual" href="/manual.html" target="_blank" rel="noopener"></a></div><div class="topics">']]) { if (t.split(a).length !== 2) throw Error('help-chat.html: ' + a.slice(0, 40)); t = t.replace(a, () => b); } write(f, t); }
  patch('help-chat.mjs', "||'opencode';if(!$('#engine').value)$('#engine').value='opencode';", "||'claude';if(!$('#engine').value)$('#engine').value='claude';{const ko=window.pennyWeb.isKorean();$('#helpTour').textContent=ko?'화면 둘러보기':'Show me around';$('#helpManual').textContent=ko?'사용 설명서 열기 ↗':'Open the manual ↗';$('#helpTour').onclick=()=>window.tossDesk.openTour();}");
  patch('help-chat.mjs', 'prompt:l10n("ui.d0b9e5429f88")+GUIDE+', 'prompt:l10n("ui.d0b9e5429f88")+GUIDE+"\\n지금 사용자는 웹 버전을 쓴다. 스크리너·나침반·히트맵·Factory·TradingAgents·도움말은 별도 창이 아니라 위쪽 탭으로 열린다. 주문, 계좌, 수급, 소셜, 휴대폰 동기화, 화면 녹화, 창 분리, 백그라운드 실행은 설치판에만 있다. 키는 이 브라우저에만 저장된다. 북마크·그림·설정은 로그인하면 계정에 저장된다.\\n"+');
  patch('welcome-tour.mjs', 'export function initWelcomeTour() {', 'if (window.pennyWeb) CHART_STEPS.pop();\nexport function initWelcomeTour() {');
  patch('welcome-tour.mjs', '  const steps = [', '  let steps = [');
  patch('welcome-tour.mjs', "  // union of every element that matches the step's selectors", "  if (window.pennyWeb) steps = steps.slice(-CHART_STEPS.length);\n  // union of every element that matches the step's selectors");
  for (const [lang, id, to] of [['ko', 'ui.6b0510a6451a', '오른쪽에 북마크·코인흐름·뉴스·판정·지표 탭이 있습니다. 탭 옆 + 버튼으로 탭을 더하고, 탭을 끌어서 옮길 수 있습니다.'], ['en', 'ui.6b0510a6451a', 'The tabs on the right hold bookmarks, coin flow, news, verdict and market figures. The + beside the tabs adds more, and a tab can be dragged elsewhere.'],
    ['ko', 'ui.79fdcc103652', '조건으로 종목을 찾는 화면이 위쪽 탭으로 열립니다. 프리셋을 고르고 검색하면 됩니다.'], ['en', 'ui.79fdcc103652', 'Finds symbols by rules; it opens as a tab at the top. Pick a preset and search.'],
    ['ko', 'ui.9d63d19ebc8b', '기술판정'], ['en', 'ui.9d63d19ebc8b', 'Technical verdict'], ['ko', 'ui.d1761db33f24', '추세선 아이콘은 지금 추세를 말풍선으로 보여 줍니다.'], ['en', 'ui.d1761db33f24', 'The trend icon shows an assessment bubble.'],
    ['ko', 'ui.4c2a442be40c', '기능 안내'], ['en', 'ui.4c2a442be40c', 'Guide'], ['ko', 'ui.2e6c6315a3c3', '차트 우상단 배지가 쓰는 점수입니다. 세트를 고르고 항목마다 100점 예산을 나눠 주세요. 0점이면 그 항목은 빠집니다. 변경은 바로 저장됩니다.'], ['en', 'ui.2e6c6315a3c3', 'Scores used by the chart badge. Choose a set and distribute a 100-point budget. A zero weight excludes that component. Changes save immediately.'],
    ['ko', 'coinFlow.needKey', '설치판에서 제공합니다 (Coinalyze는 웹페이지의 접속을 막습니다)'], ['en', 'coinFlow.needKey', 'In the installed app (Coinalyze blocks web pages)']]) {
    const f = path.join(APP, 'locales', lang + '.mjs'), t = read(f), m = new RegExp(`"${id.replaceAll('.', '\\.')}": "(?:[^"\\\\]|\\\\.)*"`).exec(t); if (!m) throw Error(lang + ': ' + id); write(f, t.replace(m[0], () => `"${id}": ${JSON.stringify(to)}`));
  }
  patch('coin-flow-board.mjs', "keyBox.hidden=false;input.focus();};box.append(b);}", "keyBox.hidden=false;input.focus();};if(!window.pennyWeb)box.append(b);}");
  patch('coin-flow-board.mjs', 'head.append(title,coins,range,sp,when,refresh,lookBtn,keyBtn);', 'head.append(title,coins,range,sp,when,refresh,lookBtn);if(!window.pennyWeb)head.append(keyBtn);');
  // the search list asks for the turnover of the rows that stay on screen, all in one request
  patch('symbol-visual.mjs', "const lastBar=async s=>{try{", "const lastBar=async s=>{if(window.pennyWeb){const b=await window.pennyWeb.recentBar(s).catch(()=>null);return b&&b.volume>0?{close:b.close,volume:b.volume}:null;}try{");
  patch('symbol-visual.mjs', 'while(running<4&&jobs.length)', 'while(running<(window.pennyWeb?20:4)&&jobs.length)');
  patch('symbol-visual.mjs', 'setTimeout(pump,120);', 'setTimeout(pump,window.pennyWeb?500:120);');
  // VIX, GOLD … of the market figures are no stocks: no stock price is asked for them
  patch('watch-table.mjs', 'async function baseline(symbol,p,time){if(!time)return;', "async function baseline(symbol,p,time){if(!time||window.pennyWeb&&window.grid?.cells?.().some(c=>c.widget.exchange()==='MACRO'&&c.widget.symbol()===symbol))return;");
  // the chart of GOLD among the market figures is gold, not the stock of the same letters
  patch('desktop-ui.mjs', 'const sym=w.symbol(),name=fullName(sym);', "const sym=w.symbol(),name=w.exchange?.()==='MACRO'&&window.macroBoard?.info?.(sym)?.name||fullName(sym);");
  // the first count of the compass takes some seconds on the web: the panel says so instead of staying empty, and says when it failed
  patch('compass-panel.mjs', "host._dockRefresh=async()=>{if(busy||Date.now()-loadedAt<300000)return;busy=true;try{", "const webNote=text=>{if(!window.pennyWeb)return;let n=host.querySelector('.web-compass-note');if(!text||dashboard.hasData()){n?.remove();return;}if(!n){n=document.createElement('p');n.className='web-compass-note';n.setAttribute('role','status');dashboard.summary.append(n);}n.textContent=text;};\n host._dockRefresh=async()=>{if(busy||Date.now()-loadedAt<300000)return;busy=true;webNote(window.pennyWeb?.isKorean()?'미국 대표 종목 500개의 일봉을 세는 중입니다. 처음에는 10초쯤 걸립니다.':'Counting the daily bars of 500 large US stocks. The first time takes about 10 seconds.');try{");
  patch('compass-panel.mjs', "loadedAt=Date.now();}catch(e){host.title=e.message;}", "loadedAt=Date.now();webNote('');}catch(e){host.title=e.message;webNote(window.pennyWeb?.isKorean()?'불러오지 못했습니다. 잠시 뒤 이 탭을 다시 눌러 주세요.':'Could not load. Press this tab again in a moment.');}");
  // on a phone the side panel lies over the chart: its fold button is written out (web.css)
  patch('dock-workspace.mjs', 'maximize.onclick=()=>collapseSide(side,true);', "maximize.onclick=()=>collapseSide(side,true);maximize.classList.add('dock-side-fold');");
  // the bookmarks ask for their prices as soon as they are opened
  patch('dock-workspace.mjs', 'news:()=>window.newsPanel?.refresh(),', 'watch:()=>void setTimeout(()=>window.desk?.refreshQuotes?.(),60),news:()=>window.newsPanel?.refresh(),');
  // a picture goes to the download folder of the browser, which a page cannot open
  patch('chart-capture.mjs', 'else toast(l10n("ui.b7eec8509190"), {', "else if (window.pennyWeb) toast(window.pennyWeb.isKorean() ? '차트 이미지를 다운로드했습니다.' : 'The chart picture was downloaded.');\n    else toast(l10n(\"ui.b7eec8509190\"), {");
  // stocks and coins share one page here, so the ETF link is not tied to a broker mode
  patch('app.mjs', 'initLeverageLink(grid,{stockMode:stockModes.includes(mode),', 'initLeverageLink(grid,{stockMode:!!window.pennyWeb||stockModes.includes(mode),');

  // the ticker, the news line and the news panel are read again after signing in; the breadth count starts when its panel is opened
  patch('personalization.mjs', 'setInterval(refreshQuotes,60000);', "setInterval(refreshQuotes,60000);window.addEventListener('penny:stocks',()=>void refreshQuotes());");
  patch('news-ticker.mjs', ' return {stop};', " window.addEventListener('penny:stocks',()=>{if(alive&&el.isConnected){cache.at=0;void refresh();}});return {stop};");
  patch('breadth-panel.mjs', ' if(sends)setTimeout(()=>void load(),FIRST_CHECK);', ' if(sends&&!window.pennyWeb)setTimeout(()=>void load(),FIRST_CHECK);');
  patch('breadth-panel.mjs', 'getClientRects().length)&&Date.now()-loadedAt>=CHECK_EVERY-1000)void load();', 'getClientRects().length)&&(result||!window.pennyWeb)&&Date.now()-loadedAt>=CHECK_EVERY-1000)void load();');

  // Settings > Data (client/data-page.js): the buttons that open a folder set the default again, one-minute bars and FRED are not collected
  patch('data-transfer-ui.mjs', '<button id="openExportFolder" type="button">${l10n("ui.eb8f6b72ef36")}</button>', '<button id="openExportFolder" type="button">${l10n(\'record.folderDefault\')}</button>');
  patch('data-transfer-ui.mjs', "const r=await window.tossDesk.openExportFolder();if(!r.ok)info.textContent=r.error.message;", "const r=await window.tossDesk.openExportFolder();if(!r.ok)info.textContent=r.error.message;else void refresh();");
  patch('data-transfer-ui.mjs', 'note.textContent=l10n("ui.cf46811ac1b4")', "note.textContent=window.pennyWeb.isKorean()?'고른 묶음의 일봉(최근 2년)을 미리 받아 스크리너와 나침반이 빨리 열리게 합니다. 이 페이지를 닫으면 멈춥니다. 다시 열어 이어받기를 누르면 받은 종목은 건너뜁니다.':'Fetches daily bars (last 2 years) of the lists you pick, so the screener and the market compass open faster. It stops when you close this page; press resume next time and finished symbols are skipped.'");
  patch('data-transfer-ui.mjs', 'textContent=l10n("ui.6d1defd3fcca")', "textContent=window.pennyWeb.isKorean()?'종목과 기간을 정해 봉을 CSV 파일 하나로 받습니다. 주식은 2016년부터 있고 본인의 Alpaca 키가 필요합니다. 코인은 기간 제한이 없습니다.':'Saves the bars of a period as one CSV file. Stocks start in 2016 and need your own Alpaca key. Coins have no limit.'");
  patch('transfer-ui.mjs', 'l10n("menus.d5eef7fa4276");', "r.data.files+l10n(\"menus.32c6d08573b9\")+l10n(\"menus.d5eef7fa4276\")+(r.data.note||'');");
  patch('app-menu.mjs', "if(next==='home'){", "if(next==='home'){{const ko=window.pennyWeb.isKorean();item(ko?'Penny Chart 홈페이지':'Penny Chart homepage',()=>{location.href=ko?'/':'/en.html';},{id:'homepage',ico:'back'});divider();}");
  patch('history-panel.mjs', "macro:$('#dlMacro')?.checked!==false}", 'macro:false}');
  patch('history-panel.mjs', "if(group==='macro'){", "if(group==='macro'&&choices.macro){");
  patch('history-panel.mjs', `,box(l10n("menus.d58b79839326"),{'data-interval':'1m'},sel.intervals.includes('1m')))`, ')');
  patch('history-panel.mjs', '`${l10n("menus.e3d87b2c49a7")}${number(stats.candles)}${l10n("menus.f8f3213b22d4")}${', "`${window.pennyWeb.isKorean()?'저장된 차트 '+number(stats.charts)+'개 · ':'Saved charts '+number(stats.charts)+' · '}${");
  patch('history-panel.mjs', "$('#downloadErrors').textContent=recent||(", "$('#downloadErrors').textContent=recent||(s.webErrors||[]).map(e=>`${e.symbol||''} ${e.message}`.trim()).join('\\n')||(");
  patch('data-board.mjs', "note:l10n('dlb.krYahooMinute')", "note:l10n('dlb.onOpen')");
  patch('history-panel.mjs', `box(l10n("menus.b92e0a7ffd03")`, "box(window.pennyWeb.isKorean()?'일봉 (최근 2년)':'Daily bars (last 2 years)'");
  patch('data-board.mjs', "note:base?l10n('dlb.fromOneMin'):l10n('dlb.fromOneMinOpen')", "note:l10n('dlb.onOpen')");
  patch('range-ui.mjs', " const today=new Date()", " if(window.pennyWeb){const s=$('#rangeInterval'),ko=window.pennyWeb.isKorean();s.replaceChildren(...[['1d','일봉','Daily'],['1h','1시간봉','1 hour'],['30m','30분봉','30 minutes'],['15m','15분봉','15 minutes'],['1m','1분봉','1 minute']].map(([v,k,e])=>new Option(ko?k:e,v)));}\n const today=new Date()");
  patch('bundle-more.mjs', 'const SKIP=[', 'const SKIP=[/^penny\\.web\\./,');
  // recording: the browser asks what to share; a window or screen instead of this tab is recorded whole. The file is a download, nothing to open.
  patch('screen-record.mjs', "const scope = e?.shiftKey", "if (!navigator.mediaDevices?.getDisplayMedia) { toast(window.pennyWeb.isKorean() ? '이 브라우저는 화면 녹화를 지원하지 않습니다. PC의 Chrome, Edge, Safari에서 됩니다.' : 'This browser cannot record the screen. Use Chrome, Edge or Safari on a computer.'); return; }\n    let whole = false; const scope = e?.shiftKey");
  patch('screen-record.mjs', "const rect = () => el && el.isConnected", "const rect = () => !whole && el && el.isConnected");
  patch('screen-record.mjs', "toast(l10n(\"ui.1c86d4144d3c\") + (err?.message || err)); return; }", "if (err?.name !== 'NotAllowedError') toast(l10n(\"ui.1c86d4144d3c\") + (err?.message || err)); return; }\n    whole = (stream.getVideoTracks()[0].getSettings().displaySurface || 'browser') !== 'browser'; if (whole) Object.assign(box, { width: innerWidth, height: innerHeight });");
  patch('screen-record.mjs', "toast(l10n('record.saved') + r.file, { label: l10n(\"ui.eb8f6b72ef36\"), run: () => window.tossDesk.revealRecording({ file: r.file }) });", "toast(l10n('record.saved') + r.file);");

  // keys: the browser takes Ctrl+T / Ctrl+W / Ctrl+Tab before the page; on a Mac the Command key works as Ctrl and keys are written the Mac way
  for (const [from, to] of [["keys:['Ctrl+T']", "keys:['Shift+N']"], ["keys:['Ctrl+W']", "keys:['Shift+X']"], ["keys:['Ctrl+Tab']", "keys:['Shift+.']"], ["keys:['Ctrl+Shift+Tab']", "keys:['Shift+,']"]]) patch('shortcut-model.mjs', from, to);
  patch('shortcut-model.mjs', "if(e.metaKey||['Control'", "const command=e.metaKey&&!!window.pennyWeb?.commandKey(e);if(e.metaKey&&!command||['Control'");
  patch('shortcut-model.mjs', "normalizeChord([e.ctrlKey?'Ctrl':null", "normalizeChord([e.ctrlKey||command?'Ctrl':null");
  patch('shortcut-model.mjs', "!e.ctrlKey&&!e.altKey)?null", "!e.ctrlKey&&!e.altKey&&!e.metaKey)?null");
  patch('screener-pick.mjs', 'else if(e.ctrlKey){', 'else if(e.ctrlKey||e.metaKey){');
  patch('screener-pick.mjs', "&&e.ctrlKey&&(e.key==='a'", "&&(e.ctrlKey||e.metaKey)&&(e.key==='a'");
  patch('i18n.mjs', "return text.replace(/\\{(\\w+)\\}/g,(match,name)=>Object.hasOwn(values,name)?String(values[name]):match);", "const out=text.replace(/\\{(\\w+)\\}/g,(match,name)=>Object.hasOwn(values,name)?String(values[name]):match);return window.pennyWeb?window.pennyWeb.keyText(out):out;");
  for (const [file, count] of [['chrome-ui.mjs', 1], ['quick-actions.mjs', 4], ['shortcut-pop.mjs', 2], ['shortcuts-ui.mjs', 2]]) {
    const f = path.join(APP, file); let n = 0;
    write(f, read(f).replace(/(keysOf\([\w.]+\)|\(window\.appPreferences\?\.shortcuts\?\.\[entry\.action\]\|\|\[\]\)|p\.(?:newTab|save))\.join\(' \/ '\)/g, m => { n++; return `(window.pennyWeb?window.pennyWeb.keyText(${m}):${m})`; }));
    if (n !== count) throw Error(`${file}: ${n} key labels`);
  }
  patch('shortcuts-ui.mjs', 'button.textContent=draft[action.id][slot]||', "button.textContent=window.pennyWeb.keyText(draft[action.id][slot]||'')||");
  patch('radial-menu.mjs', "if(t==='Control')return 'Ctrl';if(MODS.includes(t))return t;", "if(window.pennyWeb?.mac&&MODS.includes(t))return {Control:'⌃ Control',Alt:'⌥ Option',Shift:'⇧ Shift',Meta:'⌘ Command'}[t];if(t==='Control')return 'Ctrl';if(MODS.includes(t))return t;");
  // options: the AI tabs and the add-ons (files the installed app keeps) are not on the web; a tab kept from an earlier visit opened an empty page
  // About: browser reports are not sent automatically. Do not promise desktop-only redaction.
  patch('error-report.mjs', 'API 키와 Windows 사용자 이름은 빼고 복사되며, 어디로도 저절로 보내지 않습니다.', '보고서는 자동으로 전송되지 않습니다. 보내기 전에 API 키나 사용자 이름 등 민감한 정보가 없는지 확인해 주세요.');
  patch('error-report.mjs', 'API keys and the Windows user name are left out, and nothing is sent anywhere on its own.', 'Nothing is sent automatically. Before sharing a report, check that it contains no sensitive information such as API keys or user names.');
  patch('options-tabs.mjs', "if(panels.has(ALIAS[saved]||saved))", "if(!(window.pennyWeb&&/^(models|presets|addons)$/.test(ALIAS[saved]||saved))&&panels.has(ALIAS[saved]||saved))");
  patch('options-tabs.mjs', "function select(id){id=ALIAS[id]||id;", "function select(id){id=ALIAS[id]||id;if(window.pennyWeb&&/^(models|presets|addons)$/.test(id))id='connections';");
  // a new chart of a split starts with a coin, which everyone can see (it was 005930, which needs signing in)
  patch('app.mjs', "(mode==='toss'?settings.defaultSymbol||'NVDA':'005930')", "(window.pennyWeb?'BTCUSDT':mode==='toss'?settings.defaultSymbol||'NVDA':'005930')");
  patch('app.mjs', "exchange:stockModes.includes(mode)?(", "exchange:stockModes.includes(mode)?window.pennyWeb?'BINANCE':(");
  // the system font of a Mac is wider: prices with decimals were cut at the right edge
  patch('vendor/openalgo-charts.mjs', 't.priceAxisWidth??56', "t.priceAxisWidth??(globalThis.pennyWeb?.mac?70:56)");
  for (const [id, ko, en] of [
    ['ui.c1959e2f0583', 'Space 차트 확대 · Q 종목 · Shift+N 새 탭', 'Space: maximize chart · Q: symbol · Shift+N: new tab'],
    ['ui.83d981f817ae', '새 차트 탭 · Shift+N', 'New chart tab · Shift+N'],
    ['ui.187884e39741', 'Ctrl·Alt·Shift만 누르지 말고 다른 키와 함께 눌러주세요. 브라우저나 컴퓨터가 쓰는 키는 지정할 수 없습니다.', 'Combine Ctrl, Alt or Shift with another key. Keys the browser or the computer uses cannot be assigned.'],
    ['ui.7a1e35a024d4', '컴퓨터가 쓰는 단축키입니다.', 'This shortcut is used by the computer.'],
    ['menus.5280c958df2d', '현재 서브탭을 별도 창으로 분리', 'Detach this panel into its own window'],
    ['menus.cbf845fb8ee4', '별도 창으로 열기', 'Open in a separate window'],
    ['menus.025c39f58b7e', '두 번 누르면 차트에 열기 · 끌어서 순서 변경 · 북마크 그룹 위에 놓으면 이동', 'Double-click to open in the chart · drag to reorder · drop on a bookmark group to move'],
  ]) localeText(id, ko, en);

  // Reject unsupported custom coin intervals before replacing the current chart.
  patch('chrome-ui.mjs', "unit.onchange=()=>{input.max=limit[unit.value];hint.textContent='1 ~ '+limit[unit.value];};unit.onchange();", "const coin=()=>/USDT$|^KRW-/i.test(String(window.grid.active().widget.symbol())), coinHint=()=>language==='ko'?'코인은 1·3·5·15·30분, 1·4시간, 1일만 지원합니다. 주·월봉은 W/M 버튼을 사용하세요.':'Coins support 1, 3, 5, 15, 30 minutes, 1 or 4 hours, and 1 day. Use W/M for week/month.';\n  unit.onchange=()=>{input.max=limit[unit.value];hint.textContent=coin()?coinHint():'1 ~ '+limit[unit.value];};unit.onchange();");
  patch('chrome-ui.mjs', "try{window.grid.active().widget.setInterval(n+unit.value);closeMenu();}", "const interval=n+unit.value;\n  if(coin()&&!['1m','3m','5m','15m','30m','1h','4h','1d'].includes(interval)){hint.textContent=(language==='ko'?'지원하지 않는 코인 주기입니다. ':'Unsupported coin interval. ')+coinHint();return;}\n  try{window.grid.active().widget.setInterval(interval);closeMenu();}");
  // 4.1.0: AI signals and Compass as tabs in front of the charts. The Compass is a page of windows.js here, not the PC app's own frame
  fs.copyFileSync(path.join(CLIENT, 'compass-tab.mjs'), path.join(APP, 'compass-tab.mjs'));
  patch('compass-window-compass-window-boot.mjs', 'import "./embed-bridge.mjs";', '');
  patch('compass-window.mjs', "import {embedded} from './embed-bridge.mjs';", 'const embedded=false;');
  // daily bars of stocks are for members: a card says so instead of asking every visitor to sign in
  patch('home-view.mjs', "const d=await call('getBrokerCandles'", "if(!await window.pennyWeb.stocksOpen())return [];const d=await call('getBrokerCandles'");
  // no 화면 간소화 on the web (user, 2027-01-01): no button, no menu entry, and a view saved with it on is shown in full
  patch('screen-simplify.mjs', "const first=head.querySelector('#openLayouts');if(first)first.before(button);else head.append(button);", '');
  patch('screen-simplify.mjs', "hidden:typeof value?.hidden==='boolean'?value.hidden:fallback.hidden", 'hidden:false');
  patch('app-menu.mjs', "item(l10n(\"ui.65575a7c846c\"),()=>window.screenSimplify?.toggle(),{ico:'simplify',check:document.querySelector('#dockTabsToggle')?.getAttribute('aria-pressed')==='true'});", '');
  // the member's bookmarks, drawings ... in step with the apps: the app's own rules on the page's session (client/member-sync.mjs)
  patch('account-sync.mjs', 'const bridge=window.tossDesk,', 'const bridge=window.pennySyncBridge,');
  patch('account-sync.mjs', ',storageArea:localStorage', ''); // the scoped store is not a real Storage object
  // the tabs a new web view starts with, and the ones that need the installed app (client/host-core.js)
  patch('account-sync-settings.mjs', 'const ABSENT=[];', "const ABSENT=['order','account','flow','social','verdict','macro'];");
  patch('account-sync-settings.mjs', "TABS=['watch','order','ai','news','account','layers','flow']", "TABS=['watch','coinflow','news','compass']");
  // the page's own default toolbar (src/shelf-schema.cjs), so an untouched one is told from one the member made
  write(path.join(APP, 'shelf-defaults.mjs'), 'export const defaultShelves=()=>structuredClone(' + JSON.stringify(require('./src/shelf-schema.cjs').migrateChrome().shelves) + ');\n');
  patch('account-sync.mjs', "'PC-'+store.device", "'Web-'+store.device");
  patch('account-sync-ui.mjs', '};mountTop();', '};'); // the page has its own account button
  patch('account-sync-ui.mjs', '};mount();', '};S.build=build;');
  patch('account-sync-ui.mjs', ",el('button',{type:'button',id:'acctOut',textContent:l10n('acct.logout'),onclick:async()=>{await S.logout();msg.textContent=l10n('acct.loggedOut');}})", '');
  { const f = path.join(APP, 'account-sync-ui.mjs'); write(f, read(f).split('#optionsDialog .acct-').join('.acct-').replace("box.addEventListener('close',()=>box.remove());document.body.append(box);box.showModal();\n}\nS.ask", "box.dataset.modal='';box.addEventListener('close',()=>box.remove());document.body.append(box);box.showModal();\n}\nS.ask")); }
  // round company logos (logos/out/<symbol>.png): trademarks of their owners, not part of this repository
  if (fs.existsSync(path.join(__dirname, 'logos', 'out'))) fs.cpSync(path.join(__dirname, 'logos', 'out'), path.join(APP, 'logos'), { recursive: true });
  // after signing in the cards and the index line are read again
  patch('home-view.mjs', 'start(){ready=true;', "start(){ready=true;addEventListener('penny:stocks',()=>{charts.clear();paint();if(!root.hidden)void loadMarkets();});");
  { const f = path.join(APP, 'home-view.mjs'), t = read(f), from = "l10n('home.chartNone')"; if (t.split(from).length !== 3) throw Error('home-view.mjs: chartNone'); write(f, t.split(from).join("(/^\\d/.test(box.signal.symbol)?(window.pennyWeb.isKorean()?'국내 종목 차트는 설치한 앱에서 볼 수 있습니다':'Charts of Korean stocks are in the installed app'):window.pennyWeb.stocks.open?l10n('home.chartNone'):window.pennyWeb.isKorean()?'Alpaca 키를 넣으면 차트가 보입니다':'Add an Alpaca key to see the chart')")); }
  // page: the host script first, own policy, home link
  patch('index.html', '<script src="locale-gate.js"></script>', '<!-- Programs: window.pennyCommands.list() and .run(name, args), see /llms.txt --><link rel="alternate" type="text/plain" title="Commands for programs" href="/llms.txt"><script src="locale-gate.js"></script><link rel="stylesheet" href="web/web.css">');
  patch('index.html', '<script  type="module" src="index-app-boot.mjs"></script><script  type="module" src="index-lan-sync-boot.mjs"></script>', '<script type="module" src="web/bootstrap.mjs"></script>'); // verify workspace ownership before reading local state
  patch('index.html', '<meta charset="utf-8">', '<meta charset="utf-8"><link rel="manifest" href="/app/web/penny.webmanifest"><link rel="icon" type="image/png" sizes="192x192" href="/app/web/penny-pwa-any-192.png"><link rel="apple-touch-icon" href="/app/web/penny-pwa-any-192.png"><meta name="theme-color" content="#181818">');
  patch('index-app-boot.mjs', 'for(const [k,v] of Object.entries(r.data))localStorage.setItem(k,v);', "await window.pennyWorkspace.merge(Object.entries(r.data));");
  const html = read(path.join(APP, 'index.html')), csp = /(<meta http-equiv="Content-Security-Policy" content=")([^"]*)(">)/.exec(html);
  if (!csp) throw Error('index.html: no policy');
  write(path.join(APP, 'index.html'), html.replace(csp[0], () => csp[1] + "default-src 'self' data: blob:; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; connect-src 'self' https://penny-signals.dorytossy.workers.dev https://data-api.binance.vision wss://data-stream.binance.vision https://data.alpaca.markets wss://stream.data.alpaca.markets https://financialmodelingprep.com https://api.itick.org https://fapi.binance.com https://api.exchange.coinbase.com https://api.bybit.com https://api.hyperliquid.xyz https://publicreporting.cftc.gov; img-src 'self' data: blob:; manifest-src 'self'; frame-src 'self' https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'; form-action 'self'" + csp[3]));
  const host=hostScript();
  write(path.join(APP, 'web', 'host.js'), host); // fail-closed entry for cached older HTML
  write(path.join(APP, 'web', 'host-'+version+'.js'), host); // new bootstrap never requests an older host asset
  write(path.join(APP, 'web', 'version.json'), JSON.stringify({ version, pcSourceVersion, platform: 'web' }, null, 2) + '\n');
  for (const f of fs.readdirSync(CLIENT)) if (!['compass-tab.mjs', 'host-core.js', 'installed-only.js', 'bar-store.js', 'ai-direct.js', 'sources.js', 'stocks.js', 'finer-bars.js', 'records.js', 'days.js', 'keys.js', 'windows.js', 'panels.js', 'data-page.js', 'commands.js', 'module-runner.html', 'llms.txt', 'chart-replay.mjs', 'ai-key-ui.mjs'].includes(f)) fs.copyFileSync(path.join(CLIENT, f), path.join(APP, 'web', f));
  patch('web/bootstrap.mjs', "s.src='./web/host.js'", "s.src='./web/host-"+version+".js'");
  fs.copyFileSync(path.join(__dirname, 'api', 'client.mjs'), path.join(APP, 'web', 'account-api.mjs')); fs.copyFileSync(path.join(__dirname, 'api', 'terms.mjs'), path.join(APP, 'web', 'terms.mjs'));
  fs.copyFileSync(path.join(SRC, 'LICENSE'), path.join(APP, 'LICENSE.txt')); fs.copyFileSync(path.join(SRC, 'NOTICE'), path.join(APP, 'NOTICE.txt'));
  fs.copyFileSync(path.join(CLIENT, 'module-runner.html'), path.join(APP, 'module-runner.html'));
  fs.copyFileSync(path.join(CLIENT, 'llms.txt'), path.join(APP, 'llms.txt'));      // publish.cjs puts it at the root of the site as well
  write(path.join(APP, 'web', 'commands.json'), JSON.stringify(commandList()));
  // the script runner keeps the closed policy the desktop host serves it with (modules.rs RUNNER_CSP)
  const MODULE_CSP = "  Content-Security-Policy: sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:";      // modules.cjs CSP
  write(path.join(OUT, '_headers'), ['/app/module-runner.html', MODULE_CSP, '/app/module-runner', MODULE_CSP, "/app/script-runner.html", "  Content-Security-Policy: sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:", '/app/script-runner', "  Content-Security-Policy: sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:", '/app/web/penny.webmanifest', '  Content-Type: application/manifest+json', '/app/*', '  X-Content-Type-Options: nosniff', '  Referrer-Policy: strict-origin-when-cross-origin', '  X-Frame-Options: SAMEORIGIN', ''].join('\n'));

  let files = 0, bytes = 0; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { files++; bytes += fs.statSync(p).size; } } }; walk(OUT);
  console.log(`web ${version} (PC source ${pcSourceVersion}): ${files} files, ${(bytes / 1048576).toFixed(1)} MB`);
})().catch(e => { console.error(e.message); process.exit(1); });
