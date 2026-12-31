import {t as l10n} from "./i18n.mjs";
export function mergeSavedScripts(current,incoming,mode='merge'){
 if(!Array.isArray(incoming)||incoming.length>240)throw Error(l10n("ui.b10aa49f73bf"));
 const ids=new Set();for(const s of incoming){if(!s||typeof s.id!=='string'||!/^[a-zA-Z0-9_-]{1,120}$/.test(s.id)||ids.has(s.id)||typeof s.name!=='string'||typeof s.code!=='string'||s.code.length>800000||!['pine','js','pnix','penny',undefined].includes(s.lang))throw Error(l10n("ui.755453ed5db5"));ids.add(s.id);}
 const value=mode==='replace'?structuredClone(incoming):[...current,...structuredClone(incoming.filter(s=>!current.some(c=>c.id===s.id)))];
 if(value.length>240||value.filter(s=>!s.lib).length>40)throw Error(l10n("ui.47ace4b64617"));return value;
}
