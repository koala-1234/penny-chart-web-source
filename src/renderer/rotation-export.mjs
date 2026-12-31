import {t as l10n} from "./i18n.mjs";
import {rotationView} from './rotation-view.mjs';
export function rotationExport(result,{tail=12,hidden=[],period='daily',endDate,range=252,exportedAt=new Date().toISOString()}={}){
 if(!result?.data?.SPY?.length)throw Error(l10n("ui.e83148afc4ee"));
 const view=rotationView(result,{tail,hidden,period,endDate,range});const sectors=view.rows.map(({allValues,...s})=>s);
 return {schema:'penny.campus.v2',exportedAt,asOf:view.asOf,provider:result.provider,benchmark:'SPY',parameters:{window:20,momentum:5,tail,period,range,adjusted:true,excludeCurrentNewYorkDate:true,excludeIncompleteWeek:period==='weekly',before:result.before||null},formula:{strength:'100 * (ETF / SPY) / SMA20(ETF / SPY)',momentum:'100 * strength / strength_5_periods_ago'},status:structuredClone(result.status),rawDailyCloses:structuredClone(result.data),periodCloses:view.data,sectors};
}
const cell=v=>'"'+String(v??'').replaceAll('"','""')+'"';
export function rotationCsv(snapshot){
 const weekly=snapshot.parameters.period==='weekly';
 const rows=[[l10n("ui.6f061eb634c7"),l10n("ui.5a5d3fc36dc9"),l10n("ui.5caa75a8f14a"),l10n("ui.1e91e23fdc94"),l10n("ui.25aa36ed1e63"),'ETF/SPY',weekly?l10n("ui.ee5aae803d22"):l10n("ui.c5348346068e"),l10n("ui.ac81f95094b1"),weekly?l10n("ui.dddf6c6cb612"):l10n("ui.57567f2b8f77"),l10n("ui.e88570470e7b"),l10n("ui.8bbe2a82c8de"),l10n("ui.d0ffc287aa0f"),l10n("ui.a614177d5ae2"),l10n("ui.4947d53d465d")]];
 for(const s of snapshot.sectors){const dates=new Set(s.trail.map(p=>p.date));for(const p of s.values)rows.push([s.symbol,s.name,p.date,p.etfClose,p.spyClose,p.value,p.mean,p.x,p.previousStrength,p.y,p.quadrant,dates.has(p.date),s.visible,snapshot.provider]);}
 return '\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n');
}
