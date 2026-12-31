import {t as l10n} from "./i18n.mjs";
import {uiLocale} from './i18n.mjs';
import {detectScriptLanguage} from './script-converter.mjs';
export async function readScriptFile(file){
 if(!file||! /\.(pine|pnix|js|txt)$/i.test(file.name||''))throw Error(l10n("ui.6287af8ae96c"));
 if(file.size>800000)throw Error(l10n("ui.29a16f249637"));
 const code=(await file.text()).replace(/^\uFEFF/,'');
 const lang=/\.pnix$/i.test(file.name)?'pnix':/\.pine$/i.test(file.name)?'pine':/\.js$/i.test(file.name)?'js':detectScriptLanguage(code);
 const max=lang==='pine'?200000:20000;
 if(code.length>max)throw Error(l10n("ui.b6acdbf2b601")+max.toLocaleString(uiLocale())+l10n("ui.4df12c2496c7"));
 if(!code.trim())throw Error(l10n("ui.b42b3cd4d61b"));
 return {code,lang,name:file.name.replace(/\.[^.]+$/,'').slice(0,30)};
}
