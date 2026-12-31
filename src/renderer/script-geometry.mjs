// Pure decisions / geometry of the script overlay (renderer/script-objects.mjs) - no DOM, so tools/pine-test/wp5-tests.mjs can assert them.
//   selectDrawables  : which emitted objects belong on the price chart (a pane script only owns what it asked for with force_overlay = true)
//   fillShapes       : polygons of fill(plot1, plot2) with per-bar colour / alpha; nothing where either plot is na
//   lineRuns         : polylines of a plot drawn by the overlay (per-bar colours, force_overlay plots of pane scripts)
//   barTint          : colour + alpha of barcolor() on one bar (alpha 0 = leave the candle alone)
//   boxTextFits      : TradingView does not print box text that does not fit into the box
const LINE_STYLES = new Set(['line', 'linebr', 'stepline', 'steplinebr', 'area', 'areabr']);
const DOT_STYLES = new Set(['circles', 'cross']);
const STEP_STYLES = new Set(['stepline', 'steplinebr']);
const AREA_STYLES = new Set(['area', 'areabr']);
export const isAreaStyle = s => AREA_STYLES.has(s);

// plots the engine cannot draw (it only knows plain lines and histograms): dots (circles / cross), step lines and areas. The overlay paints them and the engine's own line is made invisible.
export const overlayPlot = p => !!p && !p.hidden && !p.forceOverlay && (DOT_STYLES.has(p.style) || STEP_STYLES.has(p.style) || AREA_STYLES.has(p.style));

// plot.style_area: the space between the line and the base value (histbase, 0) in the colour of the bar (the colour of the right-hand bar of each pair).
// -> [{color, alpha, q:[x0,y0,x1,y1,x1,yb,x0,yb]}]; p.colors[i] may already carry its own alpha (#rrggbbaa)
export function areaShapes(p, from, to, X, Y, baseY) {
  const out = [], fin = Number.isFinite; let prev = null;
  for (let i = from; i < to; i++) {
    const v = p.values[i], x = X(i), y = v == null ? NaN : Y(v), c = p.colors ? p.colors[i] : p.color;
    if (!fin(x) || !fin(y) || !c) { prev = null; continue; }
    if (prev && fin(baseY)) out.push({ color: c, alpha: p.colors ? 1 : (p.alpha == null ? 1 : p.alpha), q: [prev.x, prev.y, x, y, x, baseY, prev.x, baseY] });
    prev = { x, y };
  }
  return out;
}

export function selectDrawables(placement, o, plots) {
  const onChart = placement === 'onchart', owns = x => onChart || !!x.fo;
  o = o || {}; plots = plots || [];
  return {
    fills: (o.fills || []).filter(f => onChart || f.fo),
    candles: (o.candles || []).filter(owns),
    markers: (o.markers || []).filter(owns),
    bgcolor: o.bgcolor && (onChart || o.bgcolor.fo) ? o.bgcolor : null,
    barcolor: o.barcolor || null,
    barcolorAlpha: o.barcolorAlpha || null,
    // plots the overlay paints itself: bar-coloured lines of on-chart scripts, dots / step lines, and force_overlay plots of pane scripts (those are not pane series)
    plots: plots.filter(p => !p.hidden && (LINE_STYLES.has(p.style) || DOT_STYLES.has(p.style)) && (onChart ? ((p.colors && LINE_STYLES.has(p.style)) || overlayPlot(p)) : p.forceOverlay))
  };
}

// What a pane script (overlay = false) paints over its OWN pane (script-objects.mjs): fills between its plots, background bands, markers (plotshape / plotchar), plotcandle series
// and the plots the engine cannot draw (dots, step lines). Objects it flagged force_overlay belong to the price chart (selectDrawables).
export function selectPaneDrawables(o, plots) {
  o = o || {}; plots = plots || [];
  return {
    fills: (o.fills || []).filter(f => !f.fo),
    candles: (o.candles || []).filter(x => !x.fo),
    markers: (o.markers || []).filter(x => !x.fo),
    bgcolor: o.bgcolor && !o.bgcolor.fo ? o.bgcolor : null,
    barcolor: null,
    barcolorAlpha: null,
    plots: plots.filter(overlayPlot)
  };
}

// f: {a, b, color, alpha, colors?, alphas?}; pa / pb: the two plots' {values}. X(i) -> pixel or NaN, Y(price) -> pixel or NaN.
// -> [{kind:'band', color, alpha, pts:[{x, ya, yb}]}] (one colour: a band over consecutive bars) or [{kind:'quad', color, alpha, q:[x0,ya0,x1,ya1,x1,yb1,x0,yb0]}] (colour per bar)
export function fillShapes(f, pa, pb, from, to, X, Y) {
  const out = [], fin = Number.isFinite;
  const at = (p, i) => { const v = p.values[i]; return v == null ? NaN : Y(v); };
  if (f.colors) {
    let prev = null;
    for (let i = from; i < to; i++) {
      const x = X(i), ya = at(pa, i), yb = at(pb, i);
      if (!fin(x) || !fin(ya) || !fin(yb)) { prev = null; continue; }
      const c = f.colors[i], al = f.alphas ? f.alphas[i] : f.alpha;
      if (prev && c && al > 0) out.push({ kind: 'quad', color: c, alpha: al, q: [prev.x, prev.ya, x, ya, x, yb, prev.x, prev.yb] });
      prev = { x, ya, yb };
    }
    return out;
  }
  let pts = [];
  const flush = () => { if (pts.length > 1 && f.alpha > 0) out.push({ kind: 'band', color: f.color, alpha: f.alpha, pts }); pts = []; };
  for (let i = from; i < to; i++) {
    const x = X(i), ya = at(pa, i), yb = at(pb, i);
    if (fin(x) && fin(ya) && fin(yb)) pts.push({ x, ya, yb }); else flush();
  }
  flush();
  return out;
}

// '#rrggbb' / '#rrggbbaa' -> 'rgba(r,g,b,a)'
const cssOf = (c, alphaScale = 1) => { const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c || ''); if (!m) return null; const n = parseInt(m[1], 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + (((m[2] ? parseInt(m[2], 16) : 255) / 255) * alphaScale).toFixed(3) + ')'; };
const rgbOf = c => { const m = /^#([0-9a-f]{6})/i.exec(c || ''); if (!m) return null; const n = parseInt(m[1], 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',0)'; };
// The gradient overload fill(p1, p2, top_value, bottom_value, top_color, bottom_color): between two plots, per bar pair, a vertical gradient from top_color at the pixel of top_value
// down to bottom_color at the pixel of bottom_value (an na colour fades out to transparent). -> [{q:[x0,ya0,x1,ya1,x1,yb1,x0,yb0], y0, y1, c0, c1}] (c0 / c1: css colours)
export function gradShapes(f, pa, pb, from, to, X, Y) {
  const out = [], fin = Number.isFinite, G = f.grad; if (!G) return out; let prev = null;
  const at = (p, i) => { const v = p.values[i]; return v == null ? NaN : Y(v); };
  for (let i = from; i < to; i++) {
    const x = X(i), ya = at(pa, i), yb = at(pb, i);
    if (!fin(x) || !fin(ya) || !fin(yb)) { prev = null; continue; }
    const tv = G.tv[i], bv = G.bv[i], tc = G.tc[i], bc = G.bc[i];
    if (prev && tv != null && bv != null && (tc || bc)) {
      const c0 = cssOf(tc) || rgbOf(bc), c1 = cssOf(bc) || rgbOf(tc);
      const y0 = Y(tv), y1 = Y(bv);
      if (fin(y0) && fin(y1)) out.push({ q: [prev.x, prev.ya, x, ya, x, yb, prev.x, prev.yb], y0, y1, c0, c1 });
    }
    prev = { x, ya, yb };
  }
  return out;
}

// p: plot {values, colors?, color, style, width, alpha}; -> [{color, pts:[{x,y}], step}] runs of one colour, or {dots:[{x,y}]} for circles / cross
export function lineRuns(p, from, to, X, Y) {
  const fin = Number.isFinite, step = STEP_STYLES.has(p.style);
  if (DOT_STYLES.has(p.style)) {
    const dots = [];
    for (let i = from; i < to; i++) { const v = p.values[i], x = X(i), y = v == null ? NaN : Y(v), c = p.colors ? p.colors[i] : p.color; if (fin(x) && fin(y) && c) dots.push({ x, y, color: c }); }
    return [{ dots }];
  }
  const runs = []; let prev = null, run = null;
  for (let i = from; i < to; i++) {
    const v = p.values[i], c = p.colors ? p.colors[i] : p.color, x = X(i), y = v == null ? NaN : Y(v);
    if (!fin(x) || !fin(y) || !c) { run = null; prev = null; continue; }
    if (prev) {
      if (!run || run.color !== c) { run = { color: c, step, pts: [{ x: prev.x, y: prev.y }] }; runs.push(run); }
      if (step) run.pts.push({ x, y: prev.y });
      run.pts.push({ x, y });
    }
    prev = { x, y };
  }
  return runs;
}

export function barTint(o, i) {
  const c = o && o.barcolor && o.barcolor[i];
  if (!c) return null;
  const a = o.barcolorAlpha ? o.barcolorAlpha[i] : 1;
  return a > 0 ? { color: c, alpha: a == null ? 1 : a } : null;
}

// bh: box height in pixels, fs: font size, lines: number of text lines
export const boxTextFits = (bh, fs, lines) => bh >= fs * Math.max(1, lines) * 0.9;

// bars [{time(s), open, high, low, close, volume}] -> one bar per bucketOf(time) (open of the first, high/low extremes, close of the last, volume summed), oldest first
export function aggregateByBucket(bars, bucketOf) {
  const groups = new Map();
  for (const b of bars) {
    const t = bucketOf(b.time), g = groups.get(t);
    if (!g) groups.set(t, { time: t, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 });
    else { if (b.high > g.high) g.high = b.high; if (b.low < g.low) g.low = b.low; g.close = b.close; g.volume += b.volume || 0; }
  }
  return [...groups.values()].sort((a, b) => a.time - b.time);
}

// colour of bar `index` of a series of n values when `colors` belongs to a (possibly longer) newest result: both are aligned at the right end
export const alignedColor = (colors, n, index) => (colors && colors.length ? colors[colors.length - n + index] || undefined : undefined);
