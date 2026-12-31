import {t as l10n} from "./i18n.mjs";
import {mergeSavedScripts} from './settings-extras-model.mjs';
import {readLinkSettings,saveLinkSettings} from './link-settings.mjs';
const api=async(name,p)=>{const r=await window.tossDesk[name](p);if(!r.ok)throw Error(r.error?.message||l10n("ui.2c3ac85a0647"));return r.data;};
const ENV=['language','backgroundOnClose','closeChoice','desktopNotifications','backgroundRenderSleep','backgroundReleaseGpu','compassRefresh','compassPrefetch'];
const CHART=['smoothRendering','wickDisplay','priceView','sessionMode'];
export async function collectExtras(want,sections){
 if(want.has('environment')){const chart=await api('getSettings');sections.environment={preferences:Object.fromEntries(ENV.map(k=>[k,window.appPreferences[k]])),chart:Object.fromEntries(CHART.map(k=>[k,chart[k]])),links:readLinkSettings(),connections:await api('financialSettings')};}
 if(want.has('watchlist'))sections.watchlist=await api('getWatchlist');
}
export async function applyExtras(sections,choices){
 const report=[];
 if(choices.environment&&sections.environment){const p=sections.environment.preferences||{};const patch=Object.fromEntries(ENV.filter(k=>Object.hasOwn(p,k)).map(k=>[k,p[k]]));window.appPreferences=await api('saveAppPreferences',patch);report.push(l10n("ui.11091449e75e"));}
 if(choices.environment&&sections.environment?.chart){const p=sections.environment.chart;await api('saveSettings',Object.fromEntries(CHART.filter(k=>Object.hasOwn(p,k)).map(k=>[k,p[k]])));}
 if(choices.environment&&sections.environment?.links)saveLinkSettings(sections.environment.links);
 if(choices.watchlist&&sections.watchlist){const cur=await api('getWatchlist');let value={...sections.watchlist,revision:cur.revision||0};if(choices.watchlist==='merge'){const known=new Set(cur.items.map(i=>i.symbol+'|'+i.color));value={...cur,items:[...cur.items,...value.items.filter(i=>!known.has(i.symbol+'|'+i.color))]};}await api('saveWatchlist',value);report.push(l10n("ui.e13705c32c98"));}
 if(choices.environment&&sections.environment?.connections){const x=sections.environment.connections,current=await api('financialSettings');if(choices.environment==='replace'||!current.sec.contact){if(x.sec?.contact)await api('secConfigure',{contact:x.sec.contact});}if(choices.environment==='replace'){if(['auto','sec','fmp'].includes(x.preferred))await api('financialConfigure',{preferred:x.preferred});if(typeof x.fmp?.enabled==='boolean')await api('fmpConfigure',{enabled:x.fmp.enabled});}}
 return report;
}
export {mergeSavedScripts};
