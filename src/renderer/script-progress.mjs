import {t as l10n} from "./i18n.mjs";
const tasks=new Map(),listeners=new Set();
const snapshot=()=>({active:tasks.size>0,count:tasks.size,label:[...tasks.values()].at(-1)||''});
function publish(){const state=snapshot();for(const listener of listeners)listener(state);}
export function beginScriptTask(label=l10n("ui.f268acb16e76")){
 const id=Symbol();tasks.set(id,label);publish();let ended=false;
 return ()=>{if(ended)return;ended=true;tasks.delete(id);publish();};
}
export function onScriptProgress(listener){listeners.add(listener);listener(snapshot());return ()=>listeners.delete(listener);}
export const yieldScriptPaint=()=>new Promise(resolve=>setTimeout(resolve,25));
