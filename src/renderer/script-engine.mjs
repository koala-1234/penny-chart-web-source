import {t as l10n} from "./i18n.mjs";
// Penny Script: a small, safe language for custom indicators. It is parsed and evaluated by this file only
// (no eval / Function), so a script can never touch files, the network or the app - it can only compute numbers.
//
//   // comment            name "내 지표"        pane  (or: overlay = drawn on the price chart)
//   fast = ema(close, 12)                      variables: letters/digits/_ , numbers, + - * / % ( )
//   macd = fast - ema(close, 26)               compare: > < >= <= == !=   logic: and or not   if: cond ? a : b
//   plot(macd, "MACD", "#4f8cff")              line:      plot(value, "title", "#color", width)
//   hist(macd - ema(macd, 9), "Hist")          histogram: hist(value, "title", "#color")
//   hline(30, "과매도")                          horizontal line
//
// Series: open high low close volume hl2 hlc3 ohlc4 tr, and x[1] = the value 1 bar ago.
// Functions: sma ema wma rsi atr stdev highest lowest sum change(x,n) abs sqrt log exp sign round max min pow
//            crossover(a,b) crossunder(a,b) nz(x,r) valuewhen-free on purpose (no loops).
import { registerIndicator } from './vendor/openalgo-charts.mjs';

export const LIMITS = { chars: 20000, lines: 200, nodes: 3000, bars: 60000, plots: 8 };
const SERIES = ['open', 'high', 'low', 'close', 'volume', 'hl2', 'hlc3', 'ohlc4', 'tr'];
const COLORS = ['#4f8cff', '#ff9f40', '#26a69a', '#ef5350', '#a77bff', '#ffd23f', '#5ad1ff', '#ff6fa8'];

export class ScriptError extends Error {
  constructor(message, line) { super((line ? line + l10n("menus.1122714e6a56") : '') + message); this.line = line || 0; }
}

// ---------- tokenizer ----------
function tokenize(src, line) {
  const out = []; let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') break;
    if (c === '#') break;
    if (/[0-9.]/.test(c)) { const m = /^(?:[0-9]+[.]?[0-9]*|[.][0-9]+)(?:[eE][+-]?[0-9]+)?/.exec(src.slice(i)); if (!m) throw new ScriptError(l10n("ui.416ea65ff236"), line); out.push({ t: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue; }
    if (/[A-Za-z_ㄱ-힝]/.test(c)) { const m = /^[A-Za-z_ㄱ-힝][A-Za-z0-9_ㄱ-힝]*/.exec(src.slice(i)); out.push({ t: 'id', v: m[0] }); i += m[0].length; continue; }
    if (c === '"' || c === "'") { const j = src.indexOf(c, i + 1); if (j < 0) throw new ScriptError(l10n("ui.aa85986acb90"), line); out.push({ t: 'str', v: src.slice(i + 1, j) }); i = j + 1; continue; }
    const two = src.slice(i, i + 2);
    if (['>=', '<=', '==', '!=', '&&', '||'].includes(two)) { out.push({ t: 'op', v: two }); i += 2; continue; }
    if ('+-*/%()[],<>=?:!'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue; }
    throw new ScriptError(l10n("ui.2cd3edba2fdd") + c, line);
  }
  return out;
}

// ---------- parser (recursive descent) ----------
function parseExpr(tokens, line, budget) {
  let p = 0;
  const peek = () => tokens[p], next = () => tokens[p++];
  const isOp = v => peek() && peek().t === 'op' && peek().v === v;
  const isId = v => peek() && peek().t === 'id' && peek().v === v;
  const node = n => { if (--budget.n < 0) throw new ScriptError(l10n("ui.d9eef8452c70"), line); return n; };
  function ternary() {
    const c = orExpr();
    if (isOp('?')) { next(); const a = ternary(); if (!isOp(':')) throw new ScriptError(l10n("ui.87855af40b26"), line); next(); const b = ternary(); return node({ k: 'if', c, a, b }); }
    return c;
  }
  function orExpr() { let l = andExpr(); while (isId('or') || isOp('||')) { next(); l = node({ k: 'bin', op: 'or', l, r: andExpr() }); } return l; }
  function andExpr() { let l = notExpr(); while (isId('and') || isOp('&&')) { next(); l = node({ k: 'bin', op: 'and', l, r: notExpr() }); } return l; }
  function notExpr() { if (isId('not') || isOp('!')) { next(); return node({ k: 'not', e: notExpr() }); } return cmp(); }
  function cmp() {
    let l = add();
    while (peek() && peek().t === 'op' && ['>', '<', '>=', '<=', '==', '!='].includes(peek().v)) { const op = next().v; l = node({ k: 'bin', op, l, r: add() }); }
    return l;
  }
  function add() { let l = mul(); while (isOp('+') || isOp('-')) { const op = next().v; l = node({ k: 'bin', op, l, r: mul() }); } return l; }
  function mul() { let l = unary(); while (isOp('*') || isOp('/') || isOp('%')) { const op = next().v; l = node({ k: 'bin', op, l, r: unary() }); } return l; }
  function unary() { if (isOp('-')) { next(); return node({ k: 'neg', e: unary() }); } if (isOp('+')) { next(); return unary(); } return postfix(); }
  function postfix() {
    let e = primary();
    while (isOp('[')) { next(); const t = peek(); if (!t || t.t !== 'num') throw new ScriptError(l10n("ui.df83e2a01f49"), line); next(); if (!isOp(']')) throw new ScriptError(l10n("ui.857333702db8"), line); next(); e = node({ k: 'shift', e, n: Math.max(0, Math.floor(t.v)) }); }
    return e;
  }
  function primary() {
    const t = next();
    if (!t) throw new ScriptError(l10n("ui.eeef6be496a8"), line);
    if (t.t === 'num') return node({ k: 'num', v: t.v });
    if (t.t === 'str') return node({ k: 'str', v: t.v });
    if (t.t === 'id') {
      if (isOp('(')) {
        next(); const args = [];
        if (!isOp(')')) { for (;;) { args.push(ternary()); if (isOp(',')) { next(); continue; } break; } }
        if (!isOp(')')) throw new ScriptError(l10n("ui.c7af2bdb068e"), line); next();
        return node({ k: 'call', f: t.v, args });
      }
      return node({ k: 'var', v: t.v });
    }
    if (t.t === 'op' && t.v === '(') { const e = ternary(); if (!isOp(')')) throw new ScriptError(l10n("ui.c7af2bdb068e"), line); next(); return e; }
    throw new ScriptError(l10n("ui.8c6380193295") + t.v + l10n("ui.e566e2bada75"), line);
  }
  const e = ternary();
  if (p < tokens.length) throw new ScriptError(l10n("ui.6a5a37e3879f") + (tokens[p].v ?? ''), line);
  return e;
}

export function parse(code) {
  if (typeof code !== 'string') throw new ScriptError(l10n("ui.583252a11b34"));
  if (code.length > LIMITS.chars) throw new ScriptError(l10n("ui.e83cf56560f3") + LIMITS.chars + l10n("ui.bb5d86e6ad7a"));
  const lines = code.split('\n');
  if (lines.length > LIMITS.lines) throw new ScriptError(l10n("ui.5595676b32e8") + LIMITS.lines + l10n("ui.2c13a2bf2f7a"));
  const prog = { name: '', placement: 'pane', stmts: [], plots: [] };
  const budget = { n: LIMITS.nodes };
  lines.forEach((raw, idx) => {
    const line = idx + 1, tokens = tokenize(raw, line);
    if (!tokens.length) return;
    const t0 = tokens[0];
    if (t0.t === 'id' && t0.v === 'name' && tokens[1]?.t === 'str') { prog.name = tokens[1].v.slice(0, 30); return; }
    if (t0.t === 'id' && (t0.v === 'pane' || t0.v === 'overlay') && tokens.length === 1) { prog.placement = t0.v === 'overlay' ? 'onchart' : 'pane'; return; }
    if (t0.t === 'id' && tokens[1]?.t === 'op' && tokens[1].v === '=' && !['plot', 'hist', 'hline'].includes(t0.v)) {
      if (SERIES.includes(t0.v)) throw new ScriptError(t0.v + l10n("ui.f521b16547fe"), line);
      prog.stmts.push({ k: 'let', name: t0.v, e: parseExpr(tokens.slice(2), line, budget), line }); return;
    }
    const e = parseExpr(tokens, line, budget);
    if (e.k !== 'call' || !['plot', 'hist', 'hline'].includes(e.f)) throw new ScriptError(l10n("ui.7ab090d05fba"), line);
    const [val, title, color, width] = e.args;
    if (!val) throw new ScriptError(e.f + l10n("ui.2fe912d3b606"), line);
    if (prog.plots.length >= LIMITS.plots) throw new ScriptError(l10n("ui.c246205d1295") + LIMITS.plots + l10n("ui.d26276b32e8e"), line);
    const pl = { type: e.f === 'hist' ? 'histogram' : 'line', e: val, title: title?.k === 'str' ? title.v.slice(0, 24) : e.f + (prog.plots.length + 1), color: color?.k === 'str' && /^#[0-9a-fA-F]{6}$/.test(color.v) ? color.v : COLORS[prog.plots.length % COLORS.length], width: width?.k === 'num' ? Math.max(1, Math.min(4, width.v)) : 1.5, line };
    prog.plots.push(pl);
  });
  if (!prog.plots.length) throw new ScriptError(l10n("ui.bfa27d0589c4"));
  return prog;
}

// ---------- evaluation (vectors of numbers, NaN = no value) ----------
const arr = n => new Float64Array(n).fill(NaN);
function asSeries(v, n) { if (typeof v === 'number') return new Float64Array(n).fill(v); return v; }
function map2(a, b, n, f) { const x = asSeries(a, n), y = asSeries(b, n), o = arr(n); for (let i = 0; i < n; i++) o[i] = f(x[i], y[i]); return o; }
function sma(x, len, n) { const o = arr(n); let sum = 0, cnt = 0; for (let i = 0; i < n; i++) { const v = x[i]; if (Number.isFinite(v)) { sum += v; cnt++; } if (i >= len) { const w = x[i - len]; if (Number.isFinite(w)) { sum -= w; cnt--; } } if (i >= len - 1 && cnt === len) o[i] = sum / len; } return o; }
function ema(x, len, n) { const o = arr(n), k = 2 / (len + 1); let prev = NaN, seed = [], started = false; for (let i = 0; i < n; i++) { const v = x[i]; if (!Number.isFinite(v)) continue; if (!started) { seed.push(v); if (seed.length === len) { prev = seed.reduce((a, b) => a + b, 0) / len; o[i] = prev; started = true; } } else { prev = v * k + prev * (1 - k); o[i] = prev; } } return o; }
function wma(x, len, n) { const o = arr(n), den = len * (len + 1) / 2; for (let i = len - 1; i < n; i++) { let s = 0, ok = true; for (let j = 0; j < len; j++) { const v = x[i - j]; if (!Number.isFinite(v)) { ok = false; break; } s += v * (len - j); } if (ok) o[i] = s / den; } return o; }
function rma(x, len, n) { const o = arr(n); let prev = NaN, seed = [], started = false; for (let i = 0; i < n; i++) { const v = x[i]; if (!Number.isFinite(v)) continue; if (!started) { seed.push(v); if (seed.length === len) { prev = seed.reduce((a, b) => a + b, 0) / len; o[i] = prev; started = true; } } else { prev = (prev * (len - 1) + v) / len; o[i] = prev; } } return o; }
function windowFn(x, len, n, f) { const o = arr(n); for (let i = len - 1; i < n; i++) { let ok = true; for (let j = 0; j < len; j++) if (!Number.isFinite(x[i - j])) { ok = false; break; } if (ok) o[i] = f(x, i, len); } return o; }
const stdev = (x, len, n) => windowFn(x, len, n, (a, i, L) => { let m = 0; for (let j = 0; j < L; j++) m += a[i - j]; m /= L; let s = 0; for (let j = 0; j < L; j++) s += (a[i - j] - m) ** 2; return Math.sqrt(s / L); });
const highest = (x, len, n) => windowFn(x, len, n, (a, i, L) => { let m = -Infinity; for (let j = 0; j < L; j++) m = Math.max(m, a[i - j]); return m; });
const lowest = (x, len, n) => windowFn(x, len, n, (a, i, L) => { let m = Infinity; for (let j = 0; j < L; j++) m = Math.min(m, a[i - j]); return m; });
const sumFn = (x, len, n) => windowFn(x, len, n, (a, i, L) => { let s = 0; for (let j = 0; j < L; j++) s += a[i - j]; return s; });
function rsi(x, len, n) {
  const up = arr(n), dn = arr(n);
  for (let i = 1; i < n; i++) { const d = x[i] - x[i - 1]; if (Number.isFinite(d)) { up[i] = Math.max(d, 0); dn[i] = Math.max(-d, 0); } }
  const a = rma(up, len, n), b = rma(dn, len, n), o = arr(n);
  for (let i = 0; i < n; i++) if (Number.isFinite(a[i]) && Number.isFinite(b[i])) o[i] = b[i] === 0 ? 100 : 100 - 100 / (1 + a[i] / b[i]);
  return o;
}
const lenOf = (v, line, what) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < 1 || v > 2000 || Math.floor(v) !== v) throw new ScriptError(what + l10n("ui.3e62b5a39810"), line); return v; };

function evalNode(nd, env, line) {
  const n = env.n;
  switch (nd.k) {
    case 'num': return nd.v;
    case 'str': throw new ScriptError(l10n("ui.1bff5abdb9d8"), line);
    case 'var': {
      if (Object.prototype.hasOwnProperty.call(env.vars, nd.v)) return env.vars[nd.v];
      if (Object.prototype.hasOwnProperty.call(env.series, nd.v)) return env.series[nd.v];
      throw new ScriptError(l10n("ui.185dc91341c7") + nd.v, line);
    }
    case 'neg': { const v = evalNode(nd.e, env, line); return typeof v === 'number' ? -v : v.map(x => -x); }
    case 'not': { const v = asSeries(evalNode(nd.e, env, line), n), o = arr(n); for (let i = 0; i < n; i++) o[i] = Number.isFinite(v[i]) ? (v[i] ? 0 : 1) : NaN; return o; }
    case 'shift': { const v = asSeries(evalNode(nd.e, env, line), n), o = arr(n); for (let i = nd.n; i < n; i++) o[i] = v[i - nd.n]; return o; }
    case 'if': { const c = asSeries(evalNode(nd.c, env, line), n), a = asSeries(evalNode(nd.a, env, line), n), b = asSeries(evalNode(nd.b, env, line), n), o = arr(n); for (let i = 0; i < n; i++) o[i] = Number.isFinite(c[i]) ? (c[i] ? a[i] : b[i]) : NaN; return o; }
    case 'bin': {
      const l = evalNode(nd.l, env, line), r = evalNode(nd.r, env, line);
      const f = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => (b === 0 ? NaN : a / b), '%': (a, b) => (b === 0 ? NaN : a % b),
        '>': (a, b) => (a > b ? 1 : 0), '<': (a, b) => (a < b ? 1 : 0), '>=': (a, b) => (a >= b ? 1 : 0), '<=': (a, b) => (a <= b ? 1 : 0), '==': (a, b) => (a === b ? 1 : 0), '!=': (a, b) => (a !== b ? 1 : 0),
        and: (a, b) => (a && b ? 1 : 0), or: (a, b) => (a || b ? 1 : 0) }[nd.op];
      if (typeof l === 'number' && typeof r === 'number') return f(l, r);
      return map2(l, r, n, f);
    }
    case 'call': return callFn(nd, env, line);
    default: throw new ScriptError(l10n("ui.46eb6532f1cc"), line);
  }
}

function callFn(nd, env, line) {
  const n = env.n, name = nd.f, a = nd.args;
  const need = (min, max = min) => { if (a.length < min || a.length > max) throw new ScriptError(name + l10n("ui.fe55d727bc9f") + (min === max ? min : min + '~' + max) + l10n("ui.5be559f4028d"), line); };
  const val = i => evalNode(a[i], env, line), ser = i => asSeries(val(i), n), len = i => lenOf(val(i), line, name + '()');
  switch (name) {
    case 'sma': need(2); return sma(ser(0), len(1), n);
    case 'ema': need(2); return ema(ser(0), len(1), n);
    case 'wma': need(2); return wma(ser(0), len(1), n);
    case 'rma': need(2); return rma(ser(0), len(1), n);
    case 'rsi': need(2); return rsi(ser(0), len(1), n);
    case 'stdev': need(2); return stdev(ser(0), len(1), n);
    case 'highest': need(2); return highest(ser(0), len(1), n);
    case 'lowest': need(2); return lowest(ser(0), len(1), n);
    case 'sum': need(2); return sumFn(ser(0), len(1), n);
    case 'atr': need(1); return rma(env.series.tr, len(0), n);
    case 'change': { need(1, 2); const x = ser(0), k = a.length > 1 ? len(1) : 1, o = arr(n); for (let i = k; i < n; i++) o[i] = x[i] - x[i - k]; return o; }
    case 'abs': case 'sqrt': case 'log': case 'exp': case 'sign': case 'round': {
      need(1); const f = { abs: Math.abs, sqrt: Math.sqrt, log: Math.log, exp: Math.exp, sign: Math.sign, round: Math.round }[name], v = val(0);
      return typeof v === 'number' ? f(v) : v.map(f);
    }
    case 'max': case 'min': { need(2); const f = name === 'max' ? Math.max : Math.min; return map2(val(0), val(1), n, f); }
    case 'pow': { need(2); return map2(val(0), val(1), n, Math.pow); }
    case 'crossover': { need(2); const x = ser(0), y = ser(1), o = arr(n); for (let i = 1; i < n; i++) o[i] = Number.isFinite(x[i]) && Number.isFinite(y[i]) && Number.isFinite(x[i - 1]) && Number.isFinite(y[i - 1]) ? (x[i - 1] <= y[i - 1] && x[i] > y[i] ? 1 : 0) : NaN; return o; }
    case 'crossunder': { need(2); const x = ser(0), y = ser(1), o = arr(n); for (let i = 1; i < n; i++) o[i] = Number.isFinite(x[i]) && Number.isFinite(y[i]) && Number.isFinite(x[i - 1]) && Number.isFinite(y[i - 1]) ? (x[i - 1] >= y[i - 1] && x[i] < y[i] ? 1 : 0) : NaN; return o; }
    case 'nz': { need(1, 2); const x = ser(0), r = a.length > 1 ? val(1) : 0, o = arr(n); for (let i = 0; i < n; i++) o[i] = Number.isFinite(x[i]) ? x[i] : (typeof r === 'number' ? r : r[i]); return o; }
    case 'plot': case 'hist': case 'hline': throw new ScriptError(name + l10n("ui.ad2349e981a4"), line);
    default: throw new ScriptError(l10n("ui.0fba0c11356e") + name + '()', line);
  }
}

// Run a parsed program over bars -> one value array per plot (null where there is no value).
export function run(prog, bars) {
  const n = bars.length;
  if (n > LIMITS.bars) bars = bars.slice(n - LIMITS.bars);
  const m = bars.length, s = {};
  for (const k of ['open', 'high', 'low', 'close', 'volume']) s[k] = Float64Array.from(bars, b => Number(b[k]));
  s.hl2 = Float64Array.from(bars, (b, i) => (s.high[i] + s.low[i]) / 2);
  s.hlc3 = Float64Array.from(bars, (b, i) => (s.high[i] + s.low[i] + s.close[i]) / 3);
  s.ohlc4 = Float64Array.from(bars, (b, i) => (s.open[i] + s.high[i] + s.low[i] + s.close[i]) / 4);
  s.tr = Float64Array.from(bars, (b, i) => (i === 0 ? s.high[i] - s.low[i] : Math.max(s.high[i] - s.low[i], Math.abs(s.high[i] - s.close[i - 1]), Math.abs(s.low[i] - s.close[i - 1]))));
  const env = { n: m, vars: Object.create(null), series: s };
  for (const st of prog.stmts) env.vars[st.name] = evalNode(st.e, env, st.line);
  const out = {};
  prog.plots.forEach((pl, i) => {
    const v = asSeries(evalNode(pl.e, env, pl.line), m);
    out['p' + i] = Array.from(v, x => (Number.isFinite(x) ? x : null));
  });
  if (m !== n) for (const k of Object.keys(out)) out[k] = [...new Array(n - m).fill(null), ...out[k]];
  return out;
}

// ---------- chart registration ----------
export const scriptIndicatorId = id => 'script-' + id;
// a quick dry run on synthetic bars so unknown names / functions are reported when the script is saved, not while the chart draws
const SAMPLE = Array.from({ length: 80 }, (_, i) => { const c = 100 + Math.sin(i / 6) * 8 + i * 0.1; return { time: 1700000000 + i * 86400, open: c - 0.5, high: c + 1.5, low: c - 1.5, close: c, volume: 1000 + (i % 7) * 50 }; });
export function checkScript(code) { const prog = parse(code); run(prog, SAMPLE); return { name: prog.name, placement: prog.placement, plots: prog.plots.map(p => ({ title: p.title, type: p.type })) }; }

export function registerScript({ id, name, code }) {
  const prog = parse(code);
  run(prog, SAMPLE);
  const indicatorId = scriptIndicatorId(id);
  registerIndicator({
    hasSource: true,   // 3.2.13: </> in the legend opens this script in the 코드 tab
    id: indicatorId,
    name: (prog.name || name || id).slice(0, 30),
    category: 'Script',
    script: true,   // 3.2.36: run as a script (legend ■), not native app code (★)
    placement: prog.placement,
    inputs: [],
    plots: prog.plots.map((p, i) => ({ key: 'p' + i, type: p.type, title: p.title, colorKey: null, style: { color: p.color, lineWidth: p.width } })),
    calc: bars => { try { return run(prog, bars); } catch { return Object.fromEntries(prog.plots.map((_, i) => ['p' + i, bars.map(() => null)])); } }
  });
  return indicatorId;
}

export const EXAMPLES = [
  { name: l10n("ui.5e9eb820231f"), code: l10n("ui.7ad6593aa6b1") },
  { name: 'MACD', code: l10n("ui.f343e530ad6b") },
  { name: l10n("ui.b67e3e79ac74"), code: l10n("ui.580ba1e386f7") },
  { name: l10n("ui.5d43d76a1b61"), code: l10n("ui.578587dbfd66") },
  { name: l10n("ui.c3d13dab502f"), code: l10n("ui.e5dc44e49a17") }
];

export const HELP = [
  l10n("menus.4b9a8b53f0e4"),
  l10n("menus.209144e4ddef"),
  l10n("menus.6ce9e0eaecf5"),
  l10n("menus.d3c095e9ace8"),
  l10n("menus.ba68dc7b2e5d"),
  l10n("menus.c82d07dc0456"),
  l10n("ui.ed5bf3efcf32"),
  l10n("menus.6fa870b7ca3c")
];
