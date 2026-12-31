import {t as l10n} from './i18n.mjs';
// Validation of indicator settings that come from outside the settings dialog (the AI / MCP tools update_indicator and add_indicator).
// A number outside the declared min/max (or a fraction for a whole-number input) is moved to the nearest allowed value instead of failing,
// and `notes` gets one Korean line per adjustment so the caller can tell the user. Wrong kinds of values still throw.
export function settingsPatch(d, settings = {}, notes = []) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings) || Object.keys(settings).length > 100) throw Error(l10n("menus.14684c81a89b"));
  const patch = {};
  for (const [key, value] of Object.entries(settings)) {
    const input = d.inputs.find(x => x.key === key);
    if (!input) throw Error(l10n("menus.d59871f3914e") + key);
    if (['number', 'price', 'timestamp', 'time'].includes(input.type)) {
      if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1e15) throw Error(l10n("menus.65fdb18d3990") + key);
      let v = input.int ? Math.round(value) : value;
      if (typeof input.min === 'number' && v < input.min) v = input.min;
      if (typeof input.max === 'number' && v > input.max) v = input.max;
      if (v !== value) notes.push(key + ': ' + value + ' → ' + v + l10n("menus.2786d50292e1") + (input.min ?? '-∞') + ' ~ ' + (input.max ?? '∞') + l10n("menus.274ef5a5a4c1"));
      patch[key] = v;
      continue;
    }
    if (input.type === 'boolean') { if (typeof value !== 'boolean') throw Error(l10n("menus.bc2f31bfc6fa") + key); }
    else if (typeof value !== 'string' || value.length > 2000) throw Error(l10n("menus.07d39bd27c96") + key);
    patch[key] = value;
  }
  return patch;
}
