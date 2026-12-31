import {t as l10n} from "./i18n.mjs";
import {initTransferUI} from './transfer-ui.mjs';
import {initBundleUI} from './bundle-ui.mjs';
export function initDataTransferUI(panel){
 panel.classList.add('data-page');
 const heading=document.createElement('header');heading.className='data-page-heading';heading.innerHTML=`<h2>${l10n("ui.0c6de345da4b")}</h2><p>${l10n("ui.c64c8a3739fc")}</p>`;panel.prepend(heading);
 const bundle=initBundleUI(panel),chart=initTransferUI(panel);bundle.after(chart);
 const folder=document.createElement('div');folder.className='data-folder';folder.innerHTML=`<div><strong>${l10n("ui.0565952c8899")}</strong><span id="exportFolderInfo">${l10n("ui.33c1f78f448b")}</span></div><div class="row"><button id="chooseExportFolder" type="button">${l10n("ui.cc111aa47213")}</button><button id="openExportFolder" type="button">${l10n("ui.eb8f6b72ef36")}</button></div>`;bundle.before(folder);
 // 녹화 저장 폴더: where the camera menu's 녹화하기 saves (default Videos\Penny Chart)
 const video=document.createElement('div');video.className='data-folder';video.id='recordFolderBox';video.innerHTML=`<div><strong>${l10n('record.folder')}</strong><span id="recordFolderInfo">${l10n("ui.33c1f78f448b")}</span></div><div class="row"><button id="chooseRecordFolder" type="button">${l10n("ui.cc111aa47213")}</button><button id="resetRecordFolder" type="button">${l10n('record.folderDefault')}</button><button id="openRecordFolder" type="button">${l10n("ui.eb8f6b72ef36")}</button></div>`;folder.after(video);
 const stored=panel.querySelector('.chart-storage-settings');
 if(stored){
  const location=stored.querySelector('#changeHistoryLocation')?.closest('.op-row');
  if(location){location.classList.add('chart-location');location.querySelector('.op-label').textContent=l10n("ui.068389cefe41");location.querySelector('.op-ctrl').append(stored.querySelector('#openHistoryFolder'));chart.append(location);}
  // 3.3.15: the storage-level row sits under the folder row
  const retention=stored.querySelector('#historyRetention')?.closest('.op-row');if(retention){retention.classList.add('chart-location','chart-retention');chart.append(retention);}
  const open=stored.querySelector('#openHistory');if(open){open.hidden=true;panel.append(open);}stored.remove();
 }
 const old=document.querySelector('#historyDialog');
 if(old){
  const manager=document.createElement('section');manager.id='historyManager';manager.className='op-sec data-section history-manager';
  const title=document.createElement('h3');title.textContent=l10n("ui.5c5095ab96c4");manager.append(title);
  const note=document.createElement('p');note.className='hint';note.textContent=l10n("ui.cf46811ac1b4");manager.append(note);
  const status=old.querySelector('.hd-status'),foot=old.querySelector('.hd-foot'),errors=old.querySelector('#downloadErrors');
  const toss=document.createElement('div');toss.className='download-source';toss.append(status.querySelector('.hd-src'),status.querySelector('#downloadSummary'),status.querySelector('#downloadProgress'),status.querySelector('#downloadDetails'));status.prepend(toss);status.querySelector('#alpacaBlock').classList.add('download-source');manager.append(status);
  const activity=document.createElement('div');activity.className='download-activity';activity.append(foot.querySelector('#pauseDownload'),foot.querySelector('#resumeDownload'));status.after(activity);manager.append(errors);
  const selection=document.createElement('details');selection.className='download-selection';const summary=document.createElement('summary');summary.textContent=l10n("ui.4eb58fe8be7f");selection.append(summary,old.querySelector('#downloadGroups'),foot);manager.append(selection);
  const range=old.querySelector('.hd-range');if(range){const details=document.createElement('details');details.className='download-range';const label=document.createElement('summary');label.textContent=l10n("ui.2d5dca3e9e56");range.querySelector('.hd-src')?.remove();range.querySelector('.hd-range-note').textContent=l10n("ui.6d1defd3fcca");details.append(label,range);manager.append(details);}
  const advanced=old.querySelector('.hd-more');if(advanced){advanced.querySelector('summary').textContent=l10n("ui.609745c0a6f0");manager.append(advanced);}panel.append(manager);old.remove();
 }
 const info=folder.querySelector('#exportFolderInfo');async function refresh(){const r=await window.tossDesk.exportFolder();info.textContent=r.ok?r.data.path:r.error.message;info.title=info.textContent;}void refresh();
 folder.querySelector('#chooseExportFolder').onclick=async()=>{const r=await window.tossDesk.chooseExportFolder();if(!r.ok)info.textContent=r.error.message;else void refresh();};
 folder.querySelector('#openExportFolder').onclick=async()=>{const r=await window.tossDesk.openExportFolder();if(!r.ok)info.textContent=r.error.message;};
 const vinfo=video.querySelector('#recordFolderInfo'),vshow=r=>{vinfo.textContent=r?.ok?r.data.path:(r?.error?.message||'');vinfo.title=vinfo.textContent;video.querySelector('#resetRecordFolder').hidden=!!r?.data?.isDefault;};
 async function vrefresh(){if(!window.tossDesk.recordFolder)return;vshow(await window.tossDesk.recordFolder());}void vrefresh();
 video.querySelector('#chooseRecordFolder').onclick=async()=>{const r=await window.tossDesk.chooseRecordFolder();if(!r.ok)vshow(r);else void vrefresh();};
 video.querySelector('#resetRecordFolder').onclick=async()=>{await window.tossDesk.resetRecordFolder();void vrefresh();};
 video.querySelector('#openRecordFolder').onclick=()=>window.tossDesk.recordingFolder();
 document.addEventListener('data:export-folder',()=>{void refresh();void vrefresh();});document.addEventListener('options:tab',e=>{if(e.detail==='data'){void refresh();void vrefresh();}});
}
