import {t as l10n} from "./i18n.mjs";
// The screener also runs inside the main window (sub-tab "스크리너", an iframe). There the preload API lives on the parent,
// so it is borrowed before any other module reads window.tossDesk. Opening a result then switches the main chart instead
// of creating a new tab.
export const embedded=window.parent!==window;
if(embedded&&!window.tossDesk&&window.parent.tossDesk)window.tossDesk=window.parent.tossDesk;
export async function openResult({symbol,exchange}){
 if(embedded&&window.parent.openChartSymbol){await window.parent.openChartSymbol({symbol,exchange,name:symbol});return {opened:symbol};}
 const r=await window.tossDesk.screenerChart({symbol,exchange});if(!r?.ok)throw Error(r?.error?.message||l10n("ui.0b69a6d53261"));return r.data;
}
