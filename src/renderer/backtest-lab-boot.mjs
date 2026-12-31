import {boot} from './i18n.mjs';
await boot();
await import('./backtest-lab.mjs');
window.__localeGate?.resolve();
