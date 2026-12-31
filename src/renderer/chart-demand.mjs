// A small lookback margin for studies and panning; no whole-history fetch here.
export function visibleDemand(range, fallback = 160) {
  const span = Number(range?.to) - Number(range?.from);
  return Math.min(2000, Math.max(120, Math.ceil(Number.isFinite(span) && span > 1 ? span : fallback) + 80));
}
export function needsHistory(state, count, range) {
  return state?.status === 'ready' && !state.paused && state.hasMore !== false &&
    !['error', 'limited'].includes(state.historyStatus) &&
    (count < visibleDemand(range) || (Number.isFinite(range?.from) && range.from < 40));
}
export function attachDemandLoading(w, isCurrent, onError) {
  let stopped = false, timer, running = false, rerun = false;
  const valid = () => !stopped && !w.isDestroyed && isCurrent();
  const schedule = () => {
    if (!valid()) return;
    if (running) { rerun = true; return; }
    if (timer) return;
    timer = setTimeout(run, 100);
  };
  async function run() {
    timer = null;
    if (!valid()) return;
    const symbol = w.symbol(), interval = w.interval();
    if (!needsHistory(w.dataController?.getState(), w.series.getData().length, w.chart.getVisibleLogicalRange())) return;
    running = true; rerun = false;
    try {
      const count = w.series.getData().length;
      await w.dataController.loadMore();
      // Prepending shifts the viewport together with the candles. Reassess it
      // after every page, allowing an interval change to cancel its controller.
      if (valid() && w.symbol() === symbol && w.interval() === interval && w.series.getData().length > count) rerun = true;
    } catch (e) { if (valid() && e.name !== 'AbortError') onError?.(e); }
    finally { running = false; if (rerun) schedule(); }
  }
  const off = [w.on('data', schedule), w.on('symbol', schedule), w.on('interval', schedule),
    ...['pan', 'zoom', 'resize'].map(event => w.chart.on(event, schedule))];
  w.chart.on('destroy', () => { stopped = true; clearTimeout(timer); off.forEach(fn => fn()); });
  schedule();
}
