import {t as l10n} from './i18n.mjs';
// Copy one study and its study-output dependencies. Values are recalculated from
// the destination chart's data; no source candles or cached plot values are copied.
export function placeIndicatorBelow(widget, study) {
  const key = 'indicator:' + study.id;
  const stack = widget.objects?.stack(study.paneIndex);
  if (stack?.length) {
    const bottom = stack.find(item => item.id !== key);
    if (bottom && stack[0].id !== key) widget.objects.place(key, bottom.id, 'below');
  } else {
    const order = widget.chart.seriesStack?.(study.paneIndex) || [];
    if (order.length && order[0] !== key) widget.chart.moveInSeriesStack(key, order[0], 'below');
  }
}

export function copyIndicator(source, target, instanceId) {
  if (!source || !target || source === target || source.isDestroyed || target.isDestroyed) return null;
  const state = source.chart.getState();
  const studies = new Map(state.indicators.map(study => [study.instanceId, study]));
  if (!studies.has(instanceId)) return null;
  const existing = target.chart.indicators();
  if (existing.some(study => study.indicatorId === studies.get(instanceId).indicatorId)) return null;
  const ids = new Map(), visiting = new Set(), added = [], panes = new Map();
  panes.set(state.primaryPane ?? 0, target.chart.primaryPaneIndex());
  function copy(id) {
    if (ids.has(id)) return ids.get(id);
    if (visiting.has(id)) throw Error(l10n('itr.cycle'));
    const saved = studies.get(id);
    if (!saved) throw Error(l10n('itr.noSource'));
    const match = target.chart.indicators().find(study => study.indicatorId === saved.indicatorId);
    if (match) { ids.set(id, match.id); return match.id; }
    visiting.add(id);
    const settings = structuredClone(saved.settings);
    for (const key of saved.studyInputs || []) {
      const input = settings[key];
      if (!input || typeof input.instanceId !== 'string') throw Error(l10n('itr.noInput'));
      settings[key] = {...input, instanceId: copy(input.instanceId)};
    }
    const fresh = 'indicator-copy-' + crypto.randomUUID();
    if (!panes.has(saved.paneIndex)) panes.set(saved.paneIndex, target.chart.panes().length);
    const study = target.chart.addIndicator(saved.indicatorId, settings, {
      instanceId: fresh, paneIndex: panes.get(saved.paneIndex),
      ...(saved.priceScaleId ? {priceScaleId: saved.priceScaleId} : {}),
      ...(saved.plotPriceScaleIds ? {plotPriceScaleIds: structuredClone(saved.plotPriceScaleIds)} : {}),
      ...(saved.policy ? {policy: {...saved.policy}} : {}),
      ...(saved.barSource ? {barSource: saved.barSource} : {}),
    });
    added.push(study.id);
    placeIndicatorBelow(target, study);
    // addIndicator varies default colors for repeated studies. Restore the exact
    // source settings after insertion, including explicitly chosen plot colors.
    if (study.setSettings(settings) === false) throw Error(l10n('itr.apply'));
    study.setVisible(saved.visible !== false);
    ids.set(id, study.id); visiting.delete(id);
    return study.id;
  }
  try { return copy(instanceId); }
  catch (error) {
    for (const id of added.reverse()) target.chart.removeIndicator(id, {force: true});
    throw error;
  }
}
