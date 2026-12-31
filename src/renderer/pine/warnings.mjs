import {t as l10n} from "../i18n.mjs";
// Warning policy for compiled Pine scripts (pure functions, no imports; used by index.mjs and renderer/script-ui.mjs, tested by tools/pine-test/wp2-tests.mjs).
//
// v6Differences(source) -> [ '설명', ... ]   Pine v6 constructs whose MEANING differs from the v5 reading this engine uses. The "Pine v6 스크립트입니다.
// v5 기준으로 해석합니다" warning is only shown when this list is not empty (QA report item 7: it used to be attached to 95% of all scripts).
// The detector is deliberately conservative (few false alarms, may miss some):
//   1. dynamic request.*  - symbol / timeframe argument built at run time (str.*, a ternary, a history index or a call), v5 required a simple string
//   2. and / or short-circuit - NOT flagged: this engine already evaluates and / or lazily (v6 behaviour), scripts that rely on it run as written
//   3. integer division - `int x = a / b` (typed int declaration that divides, no math.floor/round/ceil/int() around it): v6 keeps the fraction
//   4. bool na - a `bool` / `array<bool>` variable initialised with na AND tested with na() / nz() / == na: v6 bool is never na (initialising only is harmless)
//   5. for-loop bound re-evaluation - `for i = a to array.size(x)` where the loop body changes x (v6 re-evaluates the bound every iteration)
// Everything else about v6 (syntax, new namespaces) is handled by the engine and needs no warning.

// comments and string contents removed (strings keep their quotes) so that regexes do not trip over text; splitPine also returns the string literals
export function splitPine(src) {
  let out = '', kept = '', i = 0, q = '', cur = '';
  const strings = [], s = String(src || '');
  while (i < s.length) {
    const c = s[i];
    if (q) { if (c === '\\') { cur += s[i + 1] || ''; i += 2; continue; } kept += c; if (c === q) { q = ''; out += c; strings.push(cur); cur = ''; } else cur += c; i++; continue; }
    if (c === '"' || c === "'") { q = c; out += c; kept += c; i++; continue; }
    if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue; }
    out += c; kept += c; i++;
  }
  return { code: out, strings, text: kept };
}
export const stripPine = src => splitPine(src).code;

// the argument texts of the call that starts at s[open] === '('
function callArgs(s, open) {
  const args = []; let depth = 0, cur = '';
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (c === '(' || c === '[') { depth++; if (depth > 1) cur += c; continue; }
    if (c === ')' || c === ']') { depth--; if (depth === 0) { args.push(cur); return args; } cur += c; continue; }
    if (c === ',' && depth === 1) { args.push(cur); cur = ''; continue; }
    cur += c;
  }
  return args;
}
const dynamicArg = a => {
  const t = String(a || '').replace(/^\s*\w+\s*=(?!=)/, '').trim();   // named argument: take its value
  return /\bstr\.|\?|\w\[|[\w.]+\(/.test(t) && !/^(syminfo\.\w+|timeframe\.\w+|ticker\.\w+\(.*\)|input\.\w+\(.*\))$/.test(t) && !/^"[^"]*"$/.test(t) && !/^'[^']*'$/.test(t);
};

export function v6Differences(source) {
  const s = stripPine(source), found = [];
  const add = m => { if (!found.includes(m)) found.push(m); };
  // 1. dynamic request.*
  const reqRe = /\brequest\.(security|security_lower_tf)\s*\(/g;
  let m;
  while ((m = reqRe.exec(s))) {
    const a = callArgs(s, m.index + m[0].length - 1);
    if (dynamicArg(a[0]) || dynamicArg(a[1])) { add('request.' + m[1] + l10n("ui.f1b7585db25f")); break; }
  }
  // 2. (and / or) - NOT flagged: the engine already evaluates `and` / `or` lazily like v6 (codegen emits && / ||), so scripts relying on short-circuit work as written.
  // 3. integer division: `int x = a / b` without math.floor / round / ceil / int() around it - v6 keeps the fractional part unless truncated explicitly
  for (const line of s.split('\n')) {
    if (/\bint\s+\w+\s*=[^=][^\n]*[^/]\/[^/=]/.test(line) && !/\bmath\.(floor|round|ceil|trunc)\s*\(|\bint\s*\(/.test(line.replace(/^\s*int\s+\w+/, ''))) { add(l10n("ui.a49f7b940ed5")); break; }
  }
  // 4. bool na: only when the script also TESTS the value for na (a bool that is na is simply false in conditions, so merely initialising with na changes nothing)
  const boolNa = [...s.matchAll(/\b(?:bool\s+)?(\w+)\s*(?::?=)\s*na\b/g)].map(x => x[1]).filter(n => new RegExp('\\bbool\\s+' + n + '\\b').test(s) || new RegExp('\\barray<bool>\\s+' + n + '\\b').test(s));
  if (boolNa.some(n => new RegExp('\\bna\\(\\s*' + n + '\\s*\\)|\\b' + n + '\\s*[!=]=\\s*na\\b|\\bnz\\(\\s*' + n + '\\b').test(s))) add(l10n("ui.c7d34e0ecc7b"));
  // 5. for-loop bound that the body changes
  const lines = s.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const f = /^(\s*)for\s+\w+\s*=\s*[^\n]*?\bto\s+(?:array\.size\(\s*(\w+)\s*\)|(\w+)\.size\(\s*\))/.exec(lines[i]);
    if (!f) continue;
    const name = f[2] || f[3], ind = f[1].length;
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[j].trim() && lines[j].match(/^\s*/)[0].length <= ind) break;
      if (new RegExp('\\barray\\.(push|pop|shift|unshift|insert|remove|clear)\\s*\\(\\s*' + name + '\\b|\\b' + name + '\\.(push|pop|shift|unshift|insert|remove|clear)\\s*\\(').test(lines[j])) { add(l10n("ui.387bc4bba724") + name + l10n("ui.d4daee2b1561")); break; }
    }
  }
  return found;
}

// "overlay 박스/마커 색은 가격 차트에서만 보임" is only useful when the indicator sits in its own pane AND really uses things that are painted
// on the price pane only (box / line / label / table / polyline objects, plotshape / plotchar / plotarrow markers, barcolor / bgcolor, plotcandle),
// and does not draw on the price chart through force_overlay.
const PANE_DRAWING = /\b(plotshape|plotchar|plotarrow|barcolor|bgcolor|plotcandle|plotbar)\s*\(/;   // boxes / lines / labels / tables of a pane script are painted in its own pane (script-objects.mjs)
export function needsOverlayNote({ source, placement, forceOverlay, objects }) {
  if (placement === 'onchart' || forceOverlay) return false;
  if (PANE_DRAWING.test(stripPine(source))) return true;
  const o = objects || {};
  return !!((o.markers || 0) || o.barcolor || o.bgcolor);
}
