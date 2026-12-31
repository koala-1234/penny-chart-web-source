// The commands of the PC app's AI connection for a program that drives this page (a browser agent): no clicking, no pictures.
//   await pennyCommands.list()              every command with what it takes
//   await pennyCommands.run(name, args)     does it, or throws with the reason
// The work is done by agent-bridge.mjs (PC app) and commands.js. Same rules as by hand: stocks need a signed-in visitor.
import { lookupSymbol } from '../universe.mjs';
import { resolveSymbol } from '../agent-bridge.mjs';
const web = window.pennyWeb, say = (ko, en) => web.isKorean() ? ko : en, WAIT = 90000;
let table = null; const load = () => table ||= fetch(new URL('./commands.json', import.meta.url)).then(r => { if (!r.ok) throw new Error('commands.json: ' + r.status); return r.json(); }).catch(e => { table = null; throw e; });

const seen = c => { const r = c.element?.getBoundingClientRect?.(); return !!r && r.width > 8 && r.height > 8; };
// the four charts always exist; side by side or as tabs of one place
const shown = () => window.grid.cells().filter(seen).map(c => c.id);
const layoutNow = () => { const r = window.grid.cells().filter(seen).map(c => c.element.getBoundingClientRect()); return r.length === 1 ? '1x1' : r.length === 2 ? Math.abs(r[0].left - r[1].left) > 8 ? '1x2' : '2x1' : r.length === 4 ? '2x2' : r.length + ' charts'; };
const own = { ...web.commands.tools,
  async set_layout(args, next) { await next(args); await new Promise(r => setTimeout(r, 300)); const ids = shown(); return { layout: layoutNow(), chartsShown: ids.length, panes: ids, note: say('웹 화면은 1·2·4개로 나뉩니다. 안 보이는 차트는 탭으로 남아 있습니다.', 'The web page shows 1, 2 or 4 charts. The others stay as tabs.') }; },
  async get_app_state(args, next) { const r = await next(args), ids = shown(); return { ...r, layout: layoutNow(), signedIn: await web.signedIn(), chartsShown: ids.length, charts: r.charts.map(c => ({ ...c, shown: ids.includes(c.pane) })) }; },
};
const OPENS = ['open_chart', 'new_tab', 'run_backtest'];

async function run(name, args = {}, next) {
  const { commands, left } = await load(), known = commands.find(c => c.name === name);
  if (!known) throw new Error(left.includes(name) ? say('웹에는 없는 명령입니다: ', 'Not available on the web: ') + name : say('알 수 없는 명령: ', 'Unknown command: ') + name);
  if (typeof args === 'string') args = JSON.parse(args);
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error(say('입력값은 객체여야 합니다.', 'args must be an object.'));
  for (const k of known.inputSchema.required || []) if (args[k] === undefined) throw new Error(say('빠진 입력값: ', 'Missing: ') + k);
  if (OPENS.includes(name) && args.symbol) {
    const s = resolveSymbol(args.symbol), why = await web.refusal(lookupSymbol(s.symbol) || s);
    if (why === 'key') throw new Error(say('미국 주식은 사용자가 옵션 > 연결에서 본인의 Alpaca 키를 넣어야 볼 수 있습니다: ', 'US stocks need the visitor to add an Alpaca key by hand in Options > Connections: ') + s.symbol);
    if (why) throw new Error(say('웹에서 볼 수 없는 종목: ', 'Not available on the web: ') + s.symbol);
  }
  let timer; const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(say('90초 안에 끝나지 않았습니다: ', 'No answer in 90 seconds: ') + name)), WAIT); });
  try { return await Promise.race([own[name] ? own[name](args, a => next(name, a)) : next(name, args), late]); } finally { clearTimeout(timer); }
}

// also for the sub-tab modules, which ask through agentBridge
const bridge = window.agentBridge, inner = bridge.run.bind(bridge);
bridge.run = async (name, args) => { await window.ready; return run(name, args, inner); };
window.pennyCommands = Object.freeze({
  about: 'await pennyCommands.list(); await pennyCommands.run(name, args)',
  list: async () => structuredClone((await load()).commands),
  run: (name, args) => bridge.run(name, args),
});
document.documentElement.dataset.pennyCommands = 'ready';
