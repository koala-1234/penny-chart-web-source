import {language,t as l10n} from './i18n.mjs';
// JavaScript indicators (and Pine indicators compiled to JavaScript by renderer/pine). The code runs only inside renderer/script-runner.html
// (a sandboxed iframe + Worker, see that file): it never sees the app, the network or the order bridge, and an endless loop is stopped after 6 s.
// Besides plain lines a script can emit boxes, lines, markers, labels, bar colours and per-bar coloured lines; the engine draws the lines,
// renderer/script-objects.mjs paints the rest over the price pane.
// The chart asks for indicator values synchronously, so the first draw of new bars shows the previous values (or nothing);
// when the runner answers, the chart instances of that indicator are told to recompute and pick up the stored result.
import {beginScriptTask} from './script-progress.mjs';
import { registerIndicator, getIndicator } from './vendor/openalgo-charts.mjs';
import { fetchSecurity, emptyColumns } from './script-security.mjs';
import { alignedColor, overlayPlot } from './script-geometry.mjs';
const globalTagAuto = () => { try { return Number(JSON.parse(globalThis.localStorage?.getItem('penny.tagLookAll') || '{}')?.auto) || 0; } catch { return 0; } };
import {dashboardContext,loadDashboardMetrics} from './dashboard-data.mjs';

export const JS_LIMITS = { chars: 20000, plots: 64 };
const READY_TIMEOUT = 8000, MIN_GAP = 2500, MIN_GAP_LIVE = 4000;
let frame = null, ready = null, seq = 0;
const waiting = new Map();

function runner() {
  if (ready) return ready;
  ready = new Promise((resolve, reject) => {
    frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
    const timer = setTimeout(() => { ready = null; frame.remove(); reject(new Error(l10n("ui.b1826b86cc1f"))); }, READY_TIMEOUT);
    addEventListener('message', e => {
      if (!frame || e.source !== frame.contentWindow || !e.data) return;
      if (e.data.pennyScript === 'ready') { clearTimeout(timer); resolve(frame); }
      if (e.data.pennyScript === 'result') { const w = waiting.get(e.data.id); if (w) { waiting.delete(e.data.id); w(e.data); } }
    });
    document.body.append(frame);
    frame.src = 'penny-module://script-runner/';
  });
  return ready;
}

const columns = bars => {
  const n = bars.length, c = { time: new Float64Array(n), open: new Float64Array(n), high: new Float64Array(n), low: new Float64Array(n), close: new Float64Array(n), volume: new Float64Array(n) };
  for (let i = 0; i < n; i++) { const b = bars[i]; c.time[i] = Number(b.time); c.open[i] = Number(b.open); c.high[i] = Number(b.high); c.low[i] = Number(b.low); c.close[i] = Number(b.close); c.volume[i] = Number(b.volume); }
  return c;
};

export class JsScriptError extends Error { constructor(message, line) { super((line ? line + l10n("menus.1122714e6a56") : '') + message); this.line = line || 0; } }

// Run code over bars → {name, overlay, plots:[{type,title,color,width,style,alpha,values,colors?}], objects:{boxes,lines,labels,markers,fills,alerts,barcolor,bgcolor}, inputs:[...]}
// opts.pine = a compiled Pine program (instead of code); opts.inputs = the indicator settings.
export async function runJs(code,bars,opts={}){const finish=opts.background?()=>{}:beginScriptTask(opts.noFetch?l10n("ui.a12d9cf4d721"):l10n("ui.b95b3d9d02ab"));try{return await executeJs(code,bars,opts);}finally{finish();}}
async function executeJs(code, bars, opts = {}) {
  const pine = opts.pine;
  if (pine === undefined) {
    if (typeof code !== 'string' || !code.trim()) throw new JsScriptError(l10n("ui.583252a11b34"));
    if (code.length > JS_LIMITS.chars) throw new JsScriptError(l10n("ui.e83cf56560f3") + JS_LIMITS.chars + l10n("ui.bb5d86e6ad7a"));
  } else if (typeof pine !== 'string' || !pine) throw new JsScriptError(l10n("ui.196ff64f83e8"));
  const f = await runner(), data = columns(bars), symbol = opts.symbol !== undefined ? opts.symbol : chartSymbol();
  const security = {}, missing = [];
  // request.security: the run answers {needs:[{symbol,tf}]} until every other series it asked for has been supplied (at most 3 rounds)
  for (let round = 0; round < 4; round++) {
    const id = ++seq, answer = new Promise(resolve => waiting.set(id, resolve));
    f.contentWindow.postMessage({ pennyScript: 'run', id, code: pine === undefined ? code : undefined, pine, inputs: opts.inputs || {}, bars: data, security, symbol: symbol || undefined, lang: language }, '*');
    const r = await answer;
    if (!r.ok) throw new JsScriptError(r.error || l10n("ui.24b68c348600"), r.line);
    if (!r.needs) { if (missing.length) r.data.securityMissing = missing; return r.data; }
    await Promise.all(r.needs.map(async n => {
      const key = n.symbol + '|' + n.tf;
      if (security[key]) return;
      let cols = null;
      // 3.2.84: a caller that has the bars itself (a backtest: its benchmark) answers here even with noFetch
      if (opts.securityFrom) { try { cols = await opts.securityFrom(n.symbol, n.tf); } catch { cols = null; } }
      if (!cols && !opts.noFetch) { try { cols = await fetchSecurity({ symbol: n.symbol, tf: n.tf, chartSymbol: symbol, chartBars: bars }); } catch { cols = null; } }
      if (!cols) { cols = emptyColumns(); if (!opts.noFetch) missing.push(n.symbol + ' ' + n.tf); }
      security[key] = cols;
    }));
  }
  throw new JsScriptError(l10n("ui.b4a237b1fd00"));
}
const chartSymbol = () => { try { return window.grid?.active?.()?.widget?.symbol?.() || ''; } catch { return ''; } };

// a script that calls one of the object APIs needs the overlay even if its conditions are not met on the sample bars
const OBJECT_CALLS = /(^|[^.\w])(box|marker|label|barColor|bgColor|fill)\s*\(|(^|[^.\w])line\s*\(|colors\s*:/;
const SAMPLE = Array.from({ length: 300 }, (_, i) => { const c = 100 + Math.sin(i / 6) * 8 + i * 0.1; return { time: 1700000000 + i * 86400, open: c - 0.5, high: c + 1.5, low: c - 1.5, close: c, volume: 1000 + (i % 7) * 50 }; });
// Check on sample bars; the result describes the plots and inputs so the indicator can be registered without running again at start-up.
export async function checkJs(code, opts = {}) {
  const r = await runJs(code, SAMPLE, { noFetch: true, ...opts });
  const o = r.objects || {};
  return {
    name: r.name, placement: r.overlay ? 'onchart' : 'pane',
    plots: r.plots.map(p => ({ title: p.title, type: p.type, color: p.color, width: p.width, style: p.style, alpha: p.alpha, colored: Array.isArray(p.colors), hidden: !!p.hidden, forceOverlay: !!p.forceOverlay })),
    inputs: r.inputs || [],
    objects: { polys: (o.polys || []).length, boxes: (o.boxes || []).length, lines: (o.lines || []).length, markers: (o.markers || []).length, labels: (o.labels || []).length, barcolor: !!o.barcolor, bgcolor: !!o.bgcolor, fills: (o.fills || []).length, tables: (o.tables || []).length, strategy: !!r.strategy },
    empty: !!r.empty, notices: Array.isArray(r.notices) ? r.notices : [],
    usesObjects: OBJECT_CALLS.test(String(code || '')) || !!((o.boxes || []).length || (o.polys || []).length || (o.lines || []).length || (o.markers || []).length || (o.labels || []).length || o.barcolor || o.bgcolor || (o.fills || []).length || (o.tables || []).length || (o.candles || []).length || !!r.strategy || r.plots.some(p => Array.isArray(p.colors) || p.forceOverlay || overlayPlot(p)))
  };
}

const keyOf = (bars, inputs, withoutVolume=false) => bars.length + '|' + bars[0]?.time + '|' + bars.at(-1)?.time + '|' + bars.at(-1)?.open + ',' + bars.at(-1)?.high + ',' + bars.at(-1)?.low + ',' + bars.at(-1)?.close + '|' + (withoutVolume?'':bars.at(-1)?.volume) + '|' + JSON.stringify(inputs);
const sameStart = (key, bars) => key.split('|')[1] === String(bars[0]?.time);
const barsKeyOf = bars => keyOf(bars, {}).slice(0, -2);   // the part of the key that describes the bars (everything before the settings)
// An input value coming from the settings dialog / the AI tool / a saved chart: numbers are forced into the declared range (and to whole numbers for int inputs),
// a value that is not a number at all falls back to the default (undefined). Exported for the tests.
export function sanitizeInput(def, v) {
  if (!def || v === undefined || v === null) return v;
  if (def.type === 'number') {
    let n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v);
    if (!Number.isFinite(n)) return undefined;
    if (def.int) n = Math.round(n);
    if (Number.isFinite(def.min) && n < def.min) n = def.min;
    if (Number.isFinite(def.max) && n > def.max) n = def.max;
    return n;
  }
  if (def.type === 'boolean') return !!v;
  return v;
}
function fit(out, n) {
  const r = {};
  for (const [k, v] of Object.entries(out)) r[k] = v.length === n ? v : v.length > n ? v.slice(v.length - n) : [...new Array(n - v.length).fill(null), ...v];
  return r;
}
// meta.inputs (what the script declared) -> the engine's input definitions (shown in the indicator's settings dialog)
const engineInputs = list => (list || []).map(i => {
  const base = { key: i.key, label: i.label || i.key, default: i.default, group: i.group || 'Inputs', ...(i.inline ? { inline: i.inline } : {}) };   // 3.2.92: inline (same id + group = one settings row) is read by the widget form
  if (i.type === 'boolean') return { ...base, type: 'boolean' };
  if (i.type === 'color') return { ...base, type: 'color' };
  if (i.type === 'number' || i.type === 'int' || i.type === 'float') return { ...base, type: 'number', min: i.min, max: i.max, step: i.step, ...(i.int ? { int: true } : {}) };
  if (Array.isArray(i.options) && i.options.length) return { ...base, type: 'select', options: i.options.map(o => (typeof o === 'object' ? o : { label: String(o), value: o })) };
  return null; // free text inputs are not editable in the dialog; the default stays in effect
}).filter(Boolean);

// 3.2.34: options every script indicator gets in its settings dialog (painting only: the run never sees them, see inputsOf)
const COMMON_INPUTS = [{ key: '__tagTransparency', label: l10n('scriptCommon.tagTransparency'), default: 45, group: l10n('scriptCommon.group'), type: 'number', min: 0, max: 100, step: 5, int: true },
  { key: '__tagBorder', label: l10n('scriptCommon.tagBorder'), default: 0, group: l10n('scriptCommon.group'), type: 'number', min: 0, max: 2, step: 1, int: true },
  { key: '__tagFont', label: l10n('scriptCommon.tagFont'), default: 100, group: l10n('scriptCommon.group'), type: 'number', min: 60, max: 200, step: 10, int: true },
  { key: '__tagLayout', label: l10n('scriptCommon.tagLayout'), default: 0, group: l10n('scriptCommon.group'), type: 'number', min: 0, max: 1, step: 1, int: true },
  // 3.2.65: bubble look preset (see script-objects TAG_PRESETS)
  { key: '__tagPreset', label: l10n('scriptCommon.tagPreset'), default: 'bubble', group: l10n('scriptCommon.group'), type: 'select', options: [['clean', 'tagPresetClean'], ['code', 'tagPresetCode'], ['bubble', 'tagPresetBubble'], ['detail', 'tagPresetDetail']].map(([value, k]) => ({ value, label: l10n('scriptCommon.' + k) })) }];
// Objects of the latest run per indicator, for the overlay: scriptObjectStore(indicatorId).get(bars, settings) -> objects | null
const stores = new Map();
const registeredPrograms = new Map();
export const scriptObjectStore = indicatorId => stores.get(indicatorId) || null;

export function registerJs({ id, name, code, pine, meta }, indicatorId) {
  if (!meta?.plots?.length) throw new Error(l10n("ui.4fa4e73543a0"));
  if (meta.plots.some(overlayPlot)) meta.usesObjects = true;   // scripts saved before dots / step lines were painted by the overlay
  const metadata=JSON.stringify({...meta,name:null}),previous=registeredPrograms.get(indicatorId);
  // A chart instance holds the registered calculator. Replacing only its
  // object store on an identical registration disconnects its drawings forever.
  if(previous&&previous.code===code&&previous.pine===pine&&previous.metadata===metadata){
    // Renaming changes presentation only; keep the calculator and drawing store.
    const def=getIndicator(indicatorId),title=(meta.name||name||id).slice(0,30);
    if(previous.name===name&&def.name===title)return indicatorId;
    if(def)def.name=title;
    const store=stores.get(indicatorId);if(store)store.meta.name=meta.name;
    previous.name=name;
    for(const c of window.grid?.cells?.()||[])for(const ind of c.widget?.chart?.indicators?.()||[])if(ind.indicatorId===indicatorId){ind.name=title;ind._legend?.setOptions({title});}
    return indicatorId;
  }
  // plot(force_overlay = true) of a pane script lives on the price chart (drawn by script-objects.mjs): it must not be a pane series, or its price-sized
  // values stretch the pane's scale and flatten the oscillator
  const idxs = meta.plots.map((_, i) => i).filter(i => !(meta.placement !== 'onchart' && meta.plots[i].forceOverlay));
  if (!idxs.length) meta.plots.forEach((_, i) => idxs.push(i));
  const contextOf=bars=>meta.dashboardMetrics?dashboardContext(bars,window.grid?.cells?.()||[]):null;
  const keyFor=(bars,inputs)=>keyOf(bars,meta.dashboardMetrics?{...inputs,__dashboardSymbol:contextOf(bars)?.symbol}:inputs,meta.volumeIndependent===true);
  const results = new Map(), pending = new Map(), keys = idxs.map(i => 'p' + i);
  let latestPlots = [];   // plots (with per-bar colour arrays) of the newest finished run, read by the histogram colorBy below
  const empty = n => Object.fromEntries(keys.map(k => [k, new Array(n).fill(null)]));
  // 3.2.81: a free text input (not in the settings dialog) runs with the default the definition was registered with (a strategy group
  // s1_tree, its tagRules), not with the script's own empty one
  const inputsOf = settings => { const o = {}; for (const i of meta.inputs || []) if (settings && settings[i.key] !== undefined) { const v = sanitizeInput(i, settings[i.key]); if (v !== undefined) o[i.key] = v; } else if (i.type === 'string' && typeof i.default === 'string' && i.default) o[i.key] = i.default;
    // The global switch controls painting. Ignore a stale dashOn from a saved chart.
    if (meta.factoryDashboard) o.dashOn = true;
    // App-wide 위 · 아래 reaches built-ins with a tagAuto input: 1 = from the data, 2 = the indicator's fixed side, 0 = its own setting.
    else if ((meta.inputs || []).some(i => i.key === 'tagAuto')) { const auto = globalTagAuto(); if (auto) o.tagAuto = auto === 1; }
    return o;
  };
  const trendAlertHeads = new Map();
  const notifyTrendClose = (job, alerts) => {
    const {symbol,interval}=job.context||{};
    const current=job.bars.at(-1),closed=job.bars.at(-2);
    if(!symbol||!interval||!current||!closed)return;
    const id=symbol+'|'+interval;
    const previous=trendAlertHeads.get(id);
    if(previous>current.time)return;
    trendAlertHeads.set(id,current.time);
    if(trendAlertHeads.size>100)trendAlertHeads.delete(trendAlertHeads.keys().next().value);
    if(!job.inputs.trendNotify||previous!==closed.time)return;
    for(const condition of alerts||[]){
      if(!condition.title.startsWith('TL ')||!condition.series?.at(-2))continue;
      void window.tossDesk?.notifyAlert?.({provider:'factory',paneId:indicatorId,symbol,interval,
        alertId:indicatorId+':'+condition.title,time:closed.time,price:closed.close,
        title:symbol+' · '+condition.message,message:condition.message,
        fingerprint:indicatorId+'|'+condition.title})?.catch?.(()=>{});
    }
  };
  // Every request gets a sequence number; a result is only kept (and only used as the stand-in while newer settings are computed) if no newer request has been answered before it.
  let activeKey=null;
  let running = false, lastEnd = 0, timer = 0, lastSig = '', changed = true, lastDur = 0, lastLen = 0, lastTime = 0, reqSeq = 0, version = 0;
  const latest = (bars,inputs) => { let best = null; for (const [k, r] of results) if (!r.failed && sameStart(k, bars) && (!meta.dashboardMetrics||r.symbol===contextOf(bars)?.symbol) && (inputs===undefined||r.inputsKey===JSON.stringify(inputs)) && (!best || r.gen >= best.gen)) best = r; return best; };
  // what the chart shows until this request's own result arrives (or when it failed): the same settings if computed before, else the newest result of any settings - never a blank overlay
  const shown = (bars, inputs) => latest(bars, inputs) || latest(bars);
  const refreshCharts = () => {
    for (const c of window.grid?.cells?.() || []) for (const ind of c.widget?.chart?.indicators?.() || []) if (ind.indicatorId === indicatorId) { try { ind.setSettings({}); } catch { /* chart closing */ } }
  };
  const dashAnswers=new Map(),dashPending=new Map();
  function metricFor(key,job){
    if(dashAnswers.has(key))return dashAnswers.get(key);
    if(!dashPending.has(key)){
      const bridgeCall=async(method,p)=>{const reply=await window.tossDesk?.[method]?.(p);if(!reply?.ok)throw Error(reply?.error?.message||l10n('en103.ui.dataNotConnected'));return reply.data;};
      const p=loadDashboardMetrics({...job.context,bars:job.bars,inputs:job.inputs,provider:document.querySelector('#mode')?.value||'toss',call:bridgeCall}).catch(()=>null).then(metrics=>{
        dashPending.delete(key);dashAnswers.set(key,metrics);while(dashAnswers.size>16)dashAnswers.delete(dashAnswers.keys().next().value);
        // Statistics must not hold up trading signals behind a provider timeout.
        if(activeKey!==key){results.delete(key);refreshCharts();}
        return metrics;
      });dashPending.set(key,p);
    }
    return null;
  }
  // A live chart changes its last bar on every tick; recomputing a whole script that often flickers the chart and burns the CPU.
  // Runs are spaced by MIN_GAP (the newest bars win) and the previous result keeps being shown in between.
  async function pump() {
    if (running || !pending.size || timer) return;
    const next = pending.values().next().value, sameBar = next && next.bars.length === lastLen && next.bars.at(-1)?.time === lastTime;
    // the spacing only protects against a live feed: a settings change, or a history load that changes the number of bars a lot, is computed at once
    const live = next && !next.now && Math.abs(next.bars.length - lastLen) <= 1;
    // the forming bar only ticks: run at most every few seconds (and never more than ~25% of the time); a new bar is picked up quickly
    const gap = sameBar ? Math.max(MIN_GAP_LIVE, lastDur * 4) : Math.max(MIN_GAP, lastDur * 2), wait = lastEnd + gap - Date.now();
    if (wait > 0 && live && [...results.keys()].some(k => sameStart(k, next.bars))) { timer = setTimeout(() => { timer = 0; void pump(); }, wait); return; }
    running = true; window.__scriptRuns = (window.__scriptRuns || 0) + 1; const t0 = Date.now();
    const [key, job] = pending.entries().next().value;
    pending.delete(key);activeKey=key;
    let usedMetrics=null,usedMetricsReady=false;
    try {
      let runInputs=job.inputs;
      if(meta.dashboardMetrics&&job.inputs.dashOn){
        usedMetricsReady=dashAnswers.has(key);
        usedMetrics=metricFor(key,job);
        runInputs={...job.inputs,__dashMetrics:usedMetrics||{basis:dashPending.has(key)?l10n('en103.ui.dailyLoading'):l10n('en103.ui.dataNotConnected'),rows:{}}};
      }
      const r = await runJs(code, job.bars, { pine, inputs: runInputs, ...(job.context?{symbol:job.context.symbol}:{}), background:!!latest(job.bars,job.inputs)&&!job.now }), out = {};
      // a plot the script hides (display.none / data window) is not drawn, so its values must not stretch the pane's scale either (a hidden 0..360 phase would flatten a -1..1 sine wave);
      // fill() reads the full values from r.plots below, not from this engine series
      idxs.forEach(i => { out['p' + i] = !r.plots[i]?.hidden && r.plots[i]?.values || new Array(job.bars.length).fill(null); });
      if(meta.factoryDashboard)notifyTrendClose(job,r.objects?.alerts);
      latestPlots = r.plots;
      // Compare the complete drawing result, not just object counts / the last 40 values.
      const sig=JSON.stringify([out,r.plots,r.objects,r.strategy,r.securityMissing,r.notices,r.empty]);
      const previousResult=latest(job.bars,job.inputs);
      changed=job.now||!previousResult||previousResult.sig!==sig;
      const old = results.get(key);
      const notices=Array.isArray(r.notices)?r.notices:[];
      if(r.empty&&!notices.length)notices.push({level:'info',text:l10n("ui.5fa3de0b2ce5")+job.bars.length+l10n("ui.dc2b1ad9f927")});
      if (!old || old.failed || old.gen <= job.gen) results.set(key, { out, objects: r.objects || null, plots: r.plots, strategy: r.strategy || null, missing: r.securityMissing || null, notices, symbol:job.context?.symbol,inputsKey:JSON.stringify(job.inputs),sig, gen: job.gen, ver: changed?++version:previousResult.ver });
    } catch (e) {   // the script window shows the error; the chart keeps showing the last good result (see latest()) instead of going blank
      changed = true; const old = results.get(key);
      if (!old || old.gen <= job.gen) results.set(key, { out: empty(job.bars.length), objects: null, plots: [], failed: true, notices: [{ level: 'error', text: l10n("ui.c5ecd5e84111") + String(e && e.message || e).slice(0, 200) }], gen: job.gen, ver: ++version });
    }
    while (results.size > 16) results.delete(results.keys().next().value);
    if(meta.dashboardMetrics&&dashAnswers.has(key)&&(!usedMetricsReady||dashAnswers.get(key)!==usedMetrics)){results.delete(key);changed=true;}
    activeKey=null;running = false; lastEnd = Date.now(); lastDur = lastEnd - t0; lastLen = job.bars.length; lastTime = job.bars.at(-1)?.time;
    if (changed) refreshCharts();   // an identical result (a tick that changed nothing the script draws) needs no redraw
    void pump();
  }
  const def = {
    id: indicatorId, script: true, name: (meta.name || name || id).slice(0, 30), category: 'Script', placement: meta.placement, inputs: [...engineInputs(meta.inputs), ...COMMON_INPUTS],
    plots: idxs.map(i => { const p = meta.plots[i], key = 'p' + i;
      // (dots and step lines are painted by the overlay, see script-geometry overlayPlot: the engine's plain line for them is invisible)
      const def = { key, type: p.type, title: p.title, colorKey: null, style: { color: p.hidden || overlayPlot(p) ? 'rgba(0,0,0,0)' : p.color, lineWidth: p.hidden ? 1 : p.width } };
      // per-bar colours of a histogram / columns plot (plot(..., color = cond ? a : b, style = plot.style_columns)) or of a line plot (plot(x, color = cond ? a : b)): the engine asks for the colour of each bar.
      // Whether a plot is bar-coloured is only known from the real run (the check run on sample bars may not see it), so every visible plot asks; no colour = the plot's own colour
      if (!p.hidden) def.colorBy = ({ index, values }) => {
        const cs = latestPlots[i] && latestPlots[i].colors;   // the newest result is aligned to the right end of the chart's bars
        const col = cs ? alignedColor(cs, values && values[key] ? values[key].length : cs.length, index) : undefined;
        return col === undefined && cs ? 'rgba(0,0,0,0)' : col;   // a bar whose colour is na is not drawn
      };
      return def; }),
    calc: (bars, settings) => {
      if (!Array.isArray(bars) || !bars.length) return empty(0);
      const inputs = inputsOf(settings), key = keyFor(bars, inputs), hit = results.get(key);
      if (hit && !hit.failed) return hit.out;
      if (hit && hit.failed && Date.now() - lastEnd < 10000) { const prev = shown(bars,inputs); return prev ? fit(prev.out, bars.length) : hit.out; }   // a failed run is not repeated at once
      // same bars, other settings = the user changed a setting: no waiting for the live-feed spacing and a full repaint afterwards
      if(activeKey===key){const prev=shown(bars,inputs);return prev?fit(prev.out,bars.length):empty(bars.length);}
      const bk = keyFor(bars,{}).slice(0,-2), now = [...results.keys()].some(k => k.startsWith(bk) && k !== key) || [...pending.keys()].some(k => k.startsWith(bk) && k !== key);
      const context=contextOf(bars);
      for (const [k,p] of pending) if (sameStart(k, bars)&&(!meta.dashboardMetrics||p.context?.symbol===context?.symbol)) pending.delete(k); // only the newest bars of a chart matter
      pending.set(key, { bars: bars.slice(), inputs, context,gen: ++reqSeq, now });
      void pump();
      const prev = shown(bars,inputs); if (prev) return fit(prev.out, bars.length); // previous values until the new ones arrive
      return empty(bars.length);
    },
    __pennyCache: true // indicator-cache.mjs must not wrap it: this calc keeps its own results
  };
  def.hasSource = true;   // 3.2.13: </> in the legend opens this script in the 코드 tab
  registerIndicator(def);
  stores.set(indicatorId, {
    meta,
    // the stored result for exactly these bars and settings (null while the runner is still working)
    // (when the newest bars are still being computed the previous result of the same chart is returned, so the overlay never blanks out)
    get: (bars, settings) => {
      let v = results.get(keyFor(bars, inputsOf(settings)));
      if (!v || v.failed) v = shown(bars,inputsOf(settings)) || (v && v.failed ? v : null);
      return v ? { objects: v.objects, plots: v.plots, strategy: v.strategy, missing: v.missing, notices: v.notices || [], ver: v.ver } : null;
    }
  });
  registeredPrograms.set(indicatorId,{code,pine,name,metadata});
  return indicatorId;
}

export const JS_EXAMPLES = [
  { name: l10n("ui.5e9eb820231f"), code: l10n("ui.10e2b691f638") },
  { name: 'MACD', code: l10n("ui.f5a8f4a1bd24") },
  { name: l10n("ui.b67e3e79ac74"), code: l10n("ui.302a396e9b99") },
  { name: l10n("ui.5d43d76a1b61"), code: l10n("ui.410b9d4a0a4a") },
  { name: l10n("ui.0207e94700ca"), code: l10n("ui.7a96c4017190") },
  { name: l10n("ui.a7170a6d4b6b"), code: l10n("ui.395bed9fb87b") }
];

export const JS_HELP = [
  l10n("ui.84d4a2c2ba12"),
  l10n("ui.ef641a5970dc"),
  l10n("ui.e94b173a726c"),
  l10n("ui.07bd0f1231f5"),
  l10n("ui.3e40017c9c13"),
  l10n("ui.b748742e7cb0"),
  l10n("ui.1d1854422af5"),
  l10n("ui.a694150a91cf"),
  l10n("ui.0d2777cf35f1"),
  l10n("ui.efaa9b9b455c"),
  l10n("ui.075ad4c4e56b"),
  l10n("ui.2662ef124daa"),
  l10n("ui.0bdd9e7f2f88"),
  l10n("ui.095172e23e4e")
];

// For other AI tools: paste this and ask for an indicator.
export const JS_SPEC = [
  l10n("ui.9491dc36f932"),
  l10n("ui.2a1cdeb08a35"),
  l10n("ui.2ce2385bdc9a"),
  l10n("ui.a44341515aea"),
  l10n("ui.8fa1f842e81e"),
  l10n("ui.70c9283c0caa"),
  l10n("ui.dc4b69bb38c4"),
  l10n("ui.332c61d4bce8"),
  l10n("ui.7fc68384ecb9"),
  l10n("ui.8f396c31de2f"),
  l10n("ui.8e86d29c4596"),
  l10n("ui.e141d736de64"),
  l10n("ui.e3ad2e487fa0"),
  l10n("ui.3143c6d58beb")
].join('\n');

// Penny Script never contains these; JavaScript nearly always does.
export const looksLikeJs = code => /\b(const|let|var|function|return)\b|=>|;\s*$|\bindicator\s*\(|\bta\.|\bmath\./m.test(String(code || ''));
