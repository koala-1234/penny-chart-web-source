import {t as l10n} from "./i18n.mjs";
// Chart prices travel independently from the small JSON settings file.
export function initTransferUI(panel){
 const section=document.createElement('section');section.className='op-sec chart-data-transfer data-section';
 section.innerHTML=`<h3>${l10n("ui.06c8ed229746")}</h3><p class="hint">${l10n("ui.79f51e204526")}</p><div class="transfer-columns"><div class="transfer-card"><h4>${l10n("ui.c3a6ac356a63")}</h4><p class="hint">${l10n("ui.0326305c71f8")}</p><button id="exportChartData" type="button">${l10n("ui.c3a6ac356a63")}</button></div><div class="transfer-card file-drop-zone" tabindex="0" aria-label="${l10n("ui.e70f454011e3")}"><h4>${l10n("ui.7cf2b30a552d")}</h4><p class="hint">${l10n("ui.f3977434408e")}</p><button id="importChartData" type="button">${l10n("ui.7cf2b30a552d")}</button><button id="restartChartData" type="button" hidden>${l10n("ui.e2184bdfd4c0")}</button></div></div><p id="chartTransferStatus" role="status" aria-live="polite"></p>`;
 panel.append(section);const $=id=>section.querySelector('#'+id);let busy=false;
 window.tossDesk.onTransferProgress(p=>{if(p.scope!=='charts')return;$('chartTransferStatus').textContent=`${p.operation==='export'?l10n("menus.1989e931f803"):l10n("menus.c3df27521934")} · ${p.files}${l10n("menus.32c6d08573b9")}${(p.bytes/1048576).toFixed(1)} MB`;});
 async function run(operation,file){
  if(busy)return;busy=true;for(const id of ['exportChartData','importChartData'])$(id).disabled=true;
  try{
   $('chartTransferStatus').textContent=l10n("ui.aeb2668f3d9b");
   const r=file?await window.tossDesk.importDroppedChartData(file):await window.tossDesk[operation==='export'?'exportChartData':'importChartData']();
   if(!r.ok)throw Error(r.error.message);if(r.data.cancelled){$('chartTransferStatus').textContent=l10n("ui.72a564eab4ea");return;}
   $('chartTransferStatus').textContent=operation==='export'?l10n("menus.55f065def0c5")+r.data.files+l10n("menus.32c6d08573b9")+r.data.saved:l10n("menus.d5eef7fa4276");
   if(operation==='import')$('restartChartData').hidden=false;
   document.dispatchEvent(new Event('data:export-folder'));
  }catch(e){$('chartTransferStatus').textContent=e.message;}
  finally{busy=false;for(const id of ['exportChartData','importChartData'])$(id).disabled=false;}
 }
 const drop=section.querySelector('.file-drop-zone');
 drop.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy';drop.classList.add('drop-active');}});
 drop.addEventListener('dragleave',e=>{if(!drop.contains(e.relatedTarget))drop.classList.remove('drop-active');});
 drop.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();drop.classList.remove('drop-active');if(busy)return;const files=e.dataTransfer.files;if(files.length!==1||! /\.penny-data$/i.test(files[0].name)){$('chartTransferStatus').textContent=l10n("ui.99e70ceb9fcc");return;}void run('import',files[0]);});
 $('exportChartData').onclick=()=>run('export');$('importChartData').onclick=()=>run('import');$('restartChartData').onclick=()=>window.tossDesk.restartApp();return section;
}
