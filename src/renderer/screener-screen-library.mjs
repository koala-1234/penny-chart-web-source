import {t as l10n,relocalizeName} from './i18n.mjs';
// Saved configurations use the existing saved-screen key. Folders are metadata, never a second copy of the filters.
const FOLDER_KEY='desktop.screener.folders.v1';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const btn=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b;};
export function normalizeSavedScreens(input=[]){
 if(!Array.isArray(input))return [];
 return input.filter(s=>s&&typeof s==='object'&&typeof s.screenName==='string').slice(0,200).map(s=>({...s,screenId:String(s.screenId||crypto.randomUUID()),screenFolder:String(s.screenFolder||'')}));
}
export function initScreenLibrary({getSaved,setSaved,onLoad,onStack,getFolder=()=>'',setFolder=()=>{},storage=localStorage}){
 let folders=[];try{const v=JSON.parse(storage.getItem(FOLDER_KEY)||'[]');folders=Array.isArray(v)?v.filter(f=>f&&typeof f.id==='string'&&typeof f.name==='string').slice(0,100):[];}catch{}
 const root=el('details','screen-library');root.id='screenLibrary';root.innerHTML='<summary>'+l10n('sl.summary')+'</summary><div class="screen-library-head"><h3>'+l10n('ui.88522631c5e8')+'</h3><input type="search" aria-label="'+l10n('sl.searchAria')+'" placeholder="'+l10n('sl.searchPh')+'"></div><div class="screen-folder-bar"></div><div class="screen-library-list"></div><p class="library-status" role="status" aria-live="polite"></p>';
 document.querySelector('.filters').before(root);
 const find=s=>root.querySelector(s),status=t=>find('.library-status').textContent=t;
 let selected='all',query='';
 function saveFolders(next){storage.setItem(FOLDER_KEY,JSON.stringify(next));folders=next;}
 const folderName=id=>relocalizeName(folders.find(f=>f.id===id)?.name)||l10n('sl.unfiled');
 function folderSelect(value,all=false){const s=el('select');s.setAttribute('aria-label',all?l10n('sl.folderFilter'):l10n('sl.screenFolder'));if(all)s.add(new Option(l10n('sl.allFolders'),'all'));s.add(new Option(l10n('sl.unfiled'),''));for(const f of folders)s.add(new Option(f.name,f.id));s.value=value;return s;}
 function editor(title,initial,submit){
  const d=el('dialog','screen-name-dialog');const h=el('h3','',title),input=el('input');input.value=initial;input.maxLength=80;input.setAttribute('aria-label',title);const actions=el('div','row'),error=el('p','library-status');
  const save=()=>{const text=input.value.trim();if(!text){error.textContent=l10n('sl.needName');return;}try{submit(text);d.close();}catch(e){error.textContent=e.message;}};
  actions.append(btn(l10n('sl.cancel'),()=>d.close()),btn(l10n('sl.save'),save,'primary'));d.append(h,input,error,actions);d.onclose=()=>d.remove();input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save();}};document.body.append(d);d.showModal();input.focus();input.select();
 }
 function paint(){
  root.querySelector('summary').textContent=l10n('sl.summaryN',{s:getSaved().length,f:folders.length});
  const bar=find('.screen-folder-bar');bar.replaceChildren();const select=folderSelect(selected,true);select.onchange=()=>{selected=select.value;paint();};
  const newFolder=btn(l10n('sl.newFolderBtn'),()=>editor(l10n('sl.newFolderName'),'',name=>{if(folders.some(f=>f.name===name))throw Error(l10n('sl.dupFolder'));if(folders.length>=100)throw Error(l10n('sl.maxFolders'));const f={id:crypto.randomUUID(),name};saveFolders([...folders,f]);selected=f.id;setFolder(f.id);paint();}));
  bar.append(select,newFolder);
  if(selected&&selected!=='all'){
   bar.append(btn(l10n('sl.renameFolder'),()=>editor(l10n('sl.renameFolder'),folderName(selected),name=>{if(folders.some(f=>f.id!==selected&&f.name===name))throw Error(l10n('sl.dupFolder'));saveFolders(folders.map(f=>f.id===selected?{...f,name}:f));paint();})),btn(l10n('sl.delFolder'),()=>{
    const next=getSaved().map(s=>s.screenFolder===selected?{...s,screenFolder:''}:s);setSaved(next);saveFolders(folders.filter(f=>f.id!==selected));if(getFolder()===selected)setFolder('');selected='all';status(l10n('sl.folderDeleted'));paint();
   },'danger'));
  }
  const saveTo=folderSelect(getFolder());saveTo.setAttribute('aria-label',l10n('sl.saveToAria'));saveTo.onchange=()=>setFolder(saveTo.value);const label=el('label','screen-save-folder',l10n('sl.saveToLabel'));label.append(saveTo);bar.append(label);
  const list=find('.screen-library-list');list.replaceChildren();const rows=getSaved().filter(s=>(selected==='all'||(s.screenFolder||'')===selected)&&s.screenName.toLowerCase().includes(query.toLowerCase()));
  for(const row of rows){
   const card=el('article','saved-screen');card.dataset.screenId=row.screenId;const text=el('div','saved-screen-label');text.append(el('strong','',relocalizeName(row.screenName)),el('small','',folderName(row.screenFolder)+(row.interval&&row.interval!=='1d'?' · '+row.interval:'')+(row.formulaText?.trim()?l10n('sl.advFormula'):'')));card.append(text);
   card.append(btn(l10n('sl.load'),()=>{onLoad(structuredClone(row));status(l10n('sl.loaded',{name:row.screenName}));}),btn(l10n('sl.stack'),()=>{try{onStack(structuredClone(row));status(l10n('sl.stacked',{name:row.screenName}));}catch(e){status(e.message);}}));
   const move=folderSelect(row.screenFolder);move.setAttribute('aria-label',l10n('sl.moveAria',{name:row.screenName}));move.onchange=()=>{setSaved(getSaved().map(s=>s.screenId===row.screenId?{...s,screenFolder:move.value}:s));status(l10n('sl.moved'));paint();};card.append(move);
   card.append(btn(l10n('sl.rename'),()=>editor(l10n('sl.renameScreen'),row.screenName,name=>{if(getSaved().some(s=>s.screenId!==row.screenId&&s.screenFolder===row.screenFolder&&s.screenName===name))throw Error(l10n('sl.dupName'));setSaved(getSaved().map(s=>s.screenId===row.screenId?{...s,screenName:name}:s));paint();})),btn(l10n('sl.delete'),()=>{setSaved(getSaved().filter(s=>s.screenId!==row.screenId));status(l10n('sl.deleted'));paint();},'danger'));list.append(card);
  }
  if(!rows.length)list.append(el('p','hint',l10n('sl.empty')));
 }
 find('input').oninput=e=>{query=e.target.value;paint();};paint();
 return {paint,folders:()=>folders.map(f=>({...f}))};
}
