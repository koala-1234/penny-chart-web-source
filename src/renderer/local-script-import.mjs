import {t as l10n} from "./i18n.mjs";
export async function retainDroppedPine({name,code,scriptId}){
 const response=await window.tossDesk.localIndicatorImport({name,code});
 if(!response?.ok)throw Error(l10n("ui.c194f1fda38e")+(response?.error?.message||l10n("ui.424e75d15824")));
 const {item,location}=response.data;
 const library=await import('./script-library/index.mjs');
 if(!library.LIBRARY.some(i=>i.id===item.id))library.LIBRARY.push(item);
 library.LIB_SOURCES.user={title:l10n("ui.5f46bb977069")};
 if(scriptId)(await import('./script-ui.mjs')).linkSavedScript(scriptId,item.id);
 (await import('./indicator-organizer.mjs')).pinImportedIndicator(item.id);
 document.dispatchEvent(new Event('penny:local-indicators'));
 return {item,location};
}
