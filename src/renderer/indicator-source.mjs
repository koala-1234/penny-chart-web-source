import {t as l10n} from './i18n.mjs';
import {getIndicator,registeredIndicators} from './vendor/openalgo-charts.mjs';
// 3.2.13 "소스코드 보기": every indicator can show its code in the 코드 tab.
//   · the engine draws a </> button in an indicator's legend row (top left of the chart) when its descriptor says hasSource; it then
//     emits "indicatorSource", which indicator-scope.mjs passes here. All registered descriptors get hasSource (script indicators set it
//     themselves when they register, the rest are marked here before the charts are built).
//   · the indicator settings window gets the same button in its bottom-left corner.
// What is shown: a saved script → its own code (opened for editing); the app's own
// indicators → their module file; engine built-ins → the engine's calc function with the inputs and plots (read only).
const FILES={'rs-line':'rs-line.mjs','compare-symbol':'compare-line.mjs','coin-flow':'coin-flow-indicator.mjs','coin-flow-layer':'coin-flow-indicator.mjs','cftc-cot':'cot-indicator.mjs','ma-bundle':'ma-bundle.mjs','visible-volume-profile':'volume-profile.mjs','liquidation-heatmap':'liquidation-heatmap.mjs','options-levels':'options-levels.mjs','range-breakouts':'range-overlay.mjs',};
function mark(){try{for(const d of registeredIndicators())if(d&&d.hasSource!==true)d.hasSource=true;}catch{/* older engine */}}
mark();setTimeout(mark,0);setInterval(mark,5000);

async function sourceText(indicatorId,name){
 const file=FILES[indicatorId];
 if(file){try{const r=await window.tossDesk.indicatorSource?.(file);if(r?.ok){const text=r.data;
  return /\.pine$/.test(file)?text:`// ${name} · ${l10n('indicatorSource.appModule')} (renderer/${file})\n// ${l10n('indicatorSource.readOnly')}\n\n`+text;}}catch{/* fall through */}}
 const d=getIndicator(indicatorId);if(!d)return '';
 const inputs=(d.inputs||[]).map(i=>`//   ${i.key} (${i.type})${i.default!==undefined?' = '+JSON.stringify(i.default):''}${i.label?'  · '+i.label:''}`).join('\n');
 const plots=(d.plots||[]).map(p=>`//   ${p.key} (${p.type||'line'})${p.title?'  · '+p.title:''}`).join('\n');
 return `// ${name||d.name} (${indicatorId}) · ${l10n('indicatorSource.builtin')}\n// ${l10n('indicatorSource.readOnly')}\n// inputs\n${inputs||'//   —'}\n// plots\n${plots||'//   —'}\n\nconst calc = ${String(d.calc)};\n`;
}
export async function showIndicatorSource(indicatorId,name=''){
 const scripts=window.scriptIndicators;if(!indicatorId||!scripts)return false;
 if(/^script-/.test(indicatorId)){try{scripts.edit(indicatorId.slice(7));return true;}catch{/* not saved here: show what the engine has */}}
 const code=await sourceText(indicatorId,name);if(!code)return false;
 scripts.open(code);return true;
}
// indicator-scope.mjs tells which indicator the settings window being opened belongs to
let pending=null;
export function noteSettingsTarget(info){pending=info?{...info,at:Date.now()}:null;}
export function addSourceButton(panel){
 const info=pending&&Date.now()-pending.at<4000?pending:null;pending=null;
 if(!info||panel.querySelector('.penny-source-btn'))return;
 const lead=panel.querySelector('.oac-dialog__lead')||panel.querySelector('.oac-dialog__foot');if(!lead)return;
 const b=panel.ownerDocument.createElement('button');b.type='button';b.className='oac-btn penny-source-btn';b.textContent=l10n('indicatorSource.button');
 b.title=l10n('indicatorSource.title');b.onclick=()=>void showIndicatorSource(info.indicatorId,info.name);lead.append(b);
}
