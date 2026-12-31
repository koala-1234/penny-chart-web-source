import {t as l10n} from './i18n.mjs';
// Import and immediately apply explicit Pine files/source to the dropped chart.
import {readScriptFile} from './script-file.mjs';
import {beginScriptTask,yieldScriptPaint} from './script-progress.mjs';
import {retainDroppedPine} from './local-script-import.mjs';
let pending=Promise.resolve();
const pineText=text=>typeof text==='string'&&(/\/\/@version\s*=/.test(text)||/\b(?:indicator|strategy|study)\s*\(/.test(text));
// drags made inside the app (watch list rows, panel tabs, toolbar icons) carry their own type next to text/plain; they are not Pine source
const OUTSIDE=new Set(['Files','text/plain','text/html','text/uri-list']);
const accepted=e=>{const items=[...(e.dataTransfer?.items||[])],types=[...(e.dataTransfer?.types||[])];if(items.length&&items.every(i=>i.kind==='file'&&i.type.startsWith('image/')))return false;if(types.some(t=>!OUTSIDE.has(t)))return false;return types.some(t=>t==='Files'||t==='text/plain');};
const WATCH='application/x-penny-watch-item',watchDrag=e=>[...(e.dataTransfer?.types||[])].includes(WATCH);
export function attachScriptDrop(widget){
 const root=widget?.root;if(!root||root.__pineDrop)return;root.__pineDrop=true;
 let noteTimer;
 const clear=()=>{root.classList.remove('pine-drop-target');};
 function note(text,bad=false,busy=false){root.querySelector('.pine-drop-note')?.remove();clearTimeout(noteTimer);const box=root.ownerDocument.createElement('div');box.className='pine-drop-note'+(bad?' bad':'')+(busy?' busy':'');box.setAttribute('role','status');box.textContent=text;root.append(box);if(!busy)noteTimer=setTimeout(()=>box.remove(),bad?12000:6000);}
 async function add(code,name){
  if(widget.isDestroyed)return;
  if(code.length>200000)throw Error(l10n("ui.4811ad7bf66a"));
  if(!pineText(code))throw Error(l10n("ui.54e0010bcc6f"));
  const cell=window.grid?.cells?.().find(c=>c.widget===widget);if(!cell)throw Error(l10n("ui.70c45b813462"));
  code=code.replace(/^\uFEFF/,'');
  note(l10n("ui.59b429a9aa3b"),false,true);
  const finish=beginScriptTask(l10n("ui.f728720be85f"));
  try{await yieldScriptPaint();
  const {storeScript,askNameClash}=await import('./script-ui.mjs');
  // 3.2.85: same name as a saved script: 덮어쓰기 / 이름 바꿔 추가 / 취소
  let id;if(name){const pick=await askNameClash(name,undefined,root.ownerDocument);if(!pick){note(l10n('scriptClash.cancelled'));return;}if(pick.action==='overwrite')id=pick.id;else if(pick.action==='rename')name=pick.name;}
  const saved=await storeScript({name,code,id,lang:'pine'});
  await retainDroppedPine({name:saved.item.name,code,scriptId:saved.item.id});
  if(widget.isDestroyed)return;
  const result=await window.agentBridge.run('add_indicator',{indicatorId:saved.indicatorId,pane:cell.id,allowDuplicate:false});
  if(result?.ok===false)throw Error(result.error?.message||l10n("ui.4c4508040701"));
  note((result.alreadyPresent?l10n("ui.06708bf1d7f9"):l10n("menus.9f037a738c68"))+saved.item.name+l10n("ui.fd0f7cf63edd")+(saved.warnings?.length?'\n'+saved.warnings.join('\n'):''));
  }finally{finish();}
 }
 // a watch list row dropped on a chart opens that symbol in this chart
 root.addEventListener('dragover',e=>{if(!watchDrag(e))return;e.preventDefault();e.dataTransfer.dropEffect='copy';root.classList.add('symbol-drop-target');});
 root.addEventListener('dragleave',e=>{if(!root.contains(e.relatedTarget))root.classList.remove('symbol-drop-target');});
 root.addEventListener('drop',e=>{if(!watchDrag(e))return;e.preventDefault();root.classList.remove('symbol-drop-target');let item;try{item=JSON.parse(e.dataTransfer.getData(WATCH));}catch{return;}const cell=window.grid?.cells?.().find(c=>c.widget===widget);if(!cell||!item?.symbol)return;window.grid.setActive(cell.id);void window.openChartSymbol?.(item);});
 root.addEventListener('dragenter',e=>{if(!accepted(e))return;e.preventDefault();root.classList.add('pine-drop-target');},true);
 root.addEventListener('dragover',e=>{if(!accepted(e))return;e.preventDefault();e.dataTransfer.dropEffect='copy';root.classList.add('pine-drop-target');},true);
 root.addEventListener('dragleave',e=>{if(!root.contains(e.relatedTarget))clear();});
 root.addEventListener('drop',e=>{
  if(!accepted(e))return;e.preventDefault();e.stopPropagation();clear();
  const files=[...(e.dataTransfer.files||[])],text=e.dataTransfer.getData('text/plain');
  pending=pending.catch(()=>{}).then(async()=>{
   if(files.length){
    for(const file of files){try{if(!/\.(pine|txt)$/i.test(file.name))throw Error(l10n("ui.e8b83fe2af43"));const loaded=await readScriptFile(file);if(loaded.lang!=='pine')throw Error(l10n("ui.e3eb8d738145"));await add(loaded.code,loaded.name);}catch(error){note(file.name+': '+error.message,true);}}
   }else try{await add(text);}catch(error){note(error.message,true);}
  });
 },true);
 widget.chart.on('destroy',()=>{clearTimeout(noteTimer);clear();});
}
