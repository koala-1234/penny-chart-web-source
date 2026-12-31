// 4.1.0: 기능 폴더 — a toolbar button that holds other toolbar functions, like a bookmark folder.
// Saved as a shelf entry {uid, action:'folder', icon, label?, style?, folder:{name, items:[action id]}} (shelf-schema.cjs / shelf_schema.rs).
// Moving is the rule: a function put in leaves its toolbar, one taken out goes back next to the folder, and deleting a folder
// puts its functions back on the toolbar, so nothing gets lost by accident.
import {language} from './i18n.mjs';
import {SHELF_ACTIONS,actionIcon} from './shelf-model.mjs';
import {beginDrag,isShelfDrag,dragInfo,clearGhost,MIME} from './shelf-drag.mjs';
import {CELL_ACTIONS} from './text-cells.mjs';
const en=language==='en';
export const FOLDER_MAX=30,BAR_MAX=64;
const T=en?{name:'Tools',empty:'This folder is empty. Add functions below, or drag toolbar icons here.',out:'Take out to the toolbar',erase:'Remove from the folder only',up:'Move up',down:'Move down',add:'Add functions',done:'Done',search:'Find a function',none:'No match',rename:'Rename',del:'Delete folder',delKeep:'Delete folder (functions go back to the toolbar)',delAll:'Delete folder and its functions',into:'Put in folder',fresh:'New folder',full:'The folder holds up to '+FOLDER_MAX+' functions.',barFull:'The toolbar is full ('+BAR_MAX+'). Remove some icons first.',count:n=>n+' functions'}
 :{name:'기능 폴더',empty:'폴더가 비어 있습니다. 아래에서 기능을 넣거나 도구바 아이콘을 끌어다 놓으세요.',out:'도구바로 빼기',erase:'폴더에서만 지우기',up:'위로',down:'아래로',add:'기능 넣기',done:'완료',search:'기능 찾기',none:'찾는 기능이 없습니다',rename:'이름 바꾸기',del:'폴더 삭제',delKeep:'폴더 삭제 (기능은 도구바로)',delAll:'폴더와 안의 기능 모두 삭제',into:'폴더에 넣기',fresh:'새 폴더',full:'폴더에는 기능을 '+FOLDER_MAX+'개까지 넣을 수 있습니다.',barFull:'도구바가 가득 찼습니다('+BAR_MAX+'개). 아이콘을 먼저 줄여 주세요.',count:n=>'기능 '+n+'개'};
// not drawn as toolbar icons (or not functions), so not in folders either
const NEVER=new Set(['folder','separator','textCell','layoutMenu','candlesMenu','indicators','sessions','chartDisplay',...CELL_ACTIONS]);
export const foldable=id=>!NEVER.has(id)&&!/^layout_/.test(id)&&SHELF_ACTIONS.some(a=>a.id===id&&!a.hidden);
export const folderName=e=>e?.folder?.name||T.name;
const labelOf=id=>(SHELF_ACTIONS.find(a=>a.id===id)?.label||id);

// ---- pure edits on a shelves object ({side:[entries]}); each returns '' or the reason it did nothing
const find=(s,uid)=>{for(const side of Object.keys(s)){const i=s[side].findIndex(e=>e.uid===uid);if(i>=0)return {side,list:s[side],i,entry:s[side][i]};}};
const NAMED=['screener','compass','heatmap'];   // these show their name on the toolbar by default
const barEntry=action=>({uid:crypto.randomUUID(),action,icon:'auto',...(NAMED.includes(action)?{label:true}:{})});
export const newFolder=(items=[])=>({uid:crypto.randomUUID(),action:'folder',icon:'auto',label:true,folder:{name:'',items}});
export function putIn(s,folderUid,action,{from,before}={}){
 const f=find(s,folderUid);if(!f||!foldable(action))return '';
 const items=(f.entry.folder?.items||[]).filter(x=>x!==action);if(items.length>=FOLDER_MAX)return T.full;
 const at=items.indexOf(before);items.splice(at<0?items.length:at,0,action);f.entry.folder={name:f.entry.folder?.name||'',items};
 const src=from&&find(s,from);if(src)src.list.splice(src.i,1);
 const same=s[f.side].findIndex(e=>e.action===action);if(same>=0)s[f.side].splice(same,1);
 return '';
}
export function takeOut(s,folderUid,action,{side,before}={}){
 const f=find(s,folderUid);if(!f)return '';const to=s[side]||f.list;
 if(!to.some(e=>e.action===action)){if(to.length>=BAR_MAX)return T.barFull;const at=side?to.findIndex(e=>e.uid===before):f.i+1;to.splice(at<0?to.length:at,0,barEntry(action));}
 f.entry.folder={...f.entry.folder,items:(f.entry.folder?.items||[]).filter(x=>x!==action)};return '';
}
export function eraseItem(s,folderUid,action){const f=find(s,folderUid);if(f)f.entry.folder={...f.entry.folder,items:f.entry.folder.items.filter(x=>x!==action)};return '';}
export function deleteFolder(s,folderUid,keep=true){
 const f=find(s,folderUid);if(!f)return '';const back=keep?(f.entry.folder?.items||[]).filter(a=>!f.list.some(e=>e.action===a)):[];
 if(f.list.length-1+back.length>BAR_MAX)return T.barFull;f.list.splice(f.i,1,...back.map(barEntry));return '';
}
export const renameFolder=(s,folderUid,name)=>{const f=find(s,folderUid);if(f)f.entry.folder={items:[],...f.entry.folder,name:String(name).replace(/[\u0000-\u001f]/g,'').trim().slice(0,20)};return '';};
export function wrapInFolder(s,uid){const f=find(s,uid);if(!f||!foldable(f.entry.action))return '';f.list.splice(f.i,1,newFolder([f.entry.action]));return '';}

// ---- the button and its panel
const DRAG='folder:';   // drag id of a function inside a folder: folder:<folder uid>:<action>
export const folderDrag=uid=>{if(typeof uid!=='string'||!uid.startsWith(DRAG))return null;const [folder,action]=uid.slice(DRAG.length).split(':');return {folder,action};};
export function initFolders({run,editEntries,popupMenu,paintSelected}){
 let panel=null,owner=null,uid='',entry=null,picking=false,naming=false,query='',chain=Promise.resolve();
 const say=text=>{const el=document.querySelector('#status');if(el&&text)el.textContent=text;const h=panel?.querySelector('.folder-note');if(h)h.textContent=text||'';};
 // one save at a time: two quick clicks must not overwrite each other
 const edit=fn=>chain=chain.then(()=>{let why='';return Promise.resolve(editEntries(s=>{why=fn(s)||'';})).then(()=>{if(why)say(why);});}).catch(e=>say(e.message));
 function close(focus){panel?.remove();panel=null;owner?.setAttribute('aria-expanded','false');if(focus)owner?.focus();owner=null;uid='';entry=null;picking=naming=false;query='';}
 function place(){if(!panel||!owner)return;const r=owner.getBoundingClientRect(),m=panel.getBoundingClientRect(),side=owner.closest('[data-shelf]')?.dataset.shelf;
  let x=r.left,y=r.bottom+5;if(side==='left'){x=r.right+5;y=r.top;}else if(side==='right'){x=r.left-m.width-5;y=r.top;}
  panel.style.left=Math.max(5,Math.min(innerWidth-m.width-5,x))+'px';panel.style.top=Math.max(5,Math.min(innerHeight-m.height-5,y))+'px';}
 const btn=(cls,text,title,fn)=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;b.title=title||text;b.setAttribute('aria-label',title||text);b.onclick=fn;return b;};
 function row(action){
  const el=document.createElement('div');el.className='folder-row';el.dataset.folderItem=action;el.draggable=true;
  const go=document.createElement('button');go.type='button';go.className='folder-run';go.dataset.shelfAction=action;go.innerHTML=actionIcon(action);const t=document.createElement('span');t.textContent=labelOf(action);go.append(t);
  go.onclick=()=>{const anchor=owner;close();run(action,anchor);paintSelected();setTimeout(paintSelected,120);};
  el.append(go,btn('folder-out','×',T.out,()=>edit(s=>takeOut(s,uid,action))));
  el.ondragstart=e=>{e.stopPropagation();beginDrag(e,{uid:DRAG+uid+':'+action,action,html:actionIcon(action)},el);};
  el.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();const items=entry.folder?.items||[],i=items.indexOf(action),id=uid,shift=d=>edit(s=>{const f=find(s,id);if(!f)return '';const a=f.entry.folder.items.filter(x=>x!==action);a.splice(i+d,0,action);f.entry.folder={...f.entry.folder,items:a};return '';});
   popupMenu(el,[{label:T.out,run:()=>edit(s=>takeOut(s,id,action))},{label:T.up,disabled:i<=0,run:()=>shift(-1)},{label:T.down,disabled:i>=items.length-1,run:()=>shift(1)},{sep:true},{label:T.erase,danger:true,run:()=>edit(s=>eraseItem(s,id,action))}],{label:labelOf(action),at:{x:e.clientX,y:e.clientY}});};
  return el;
 }
 function drawPicker(host){
  host.replaceChildren();const have=new Set(entry.folder?.items||[]),q=query.trim().toLowerCase();
  const list=SHELF_ACTIONS.filter(a=>foldable(a.id)&&!have.has(a.id)&&(!q||(a.label+' '+a.id).toLowerCase().includes(q)));
  if(!list.length){const p=document.createElement('p');p.className='hint';p.textContent=T.none;host.append(p);return;}
  for(const a of list){const b=document.createElement('button');b.type='button';b.className='folder-pick';b.dataset.folderPick=a.id;b.innerHTML=actionIcon(a.id);const t=document.createElement('span');t.textContent=a.label;b.append(t);b.onclick=()=>edit(s=>putIn(s,uid,a.id));host.append(b);}
 }
 function draw(){
  if(!panel)return;const scroll=panel.querySelector('.folder-picks')?.scrollTop||0,typing=document.activeElement?.matches?.('.folder-search');panel.replaceChildren();
  const head=document.createElement('div');head.className='folder-head';
  if(naming){const input=document.createElement('input');input.className='folder-name-input';input.maxLength=20;input.value=entry.folder?.name||'';input.placeholder=T.name;input.setAttribute('aria-label',T.rename);
   const save=()=>{if(!naming)return;naming=false;const v=input.value,id=uid;if(v.trim()!==(entry.folder?.name||''))edit(s=>renameFolder(s,id,v));draw();};
   input.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();save();}else if(e.key==='Escape'){e.preventDefault();naming=false;draw();}};input.onblur=save;head.append(input);setTimeout(()=>{input.focus();input.select();},0);}
  else{const name=document.createElement('strong');name.textContent=folderName(entry);name.title=T.rename;name.ondblclick=()=>{naming=true;draw();};head.append(name,btn('folder-rename','✎',T.rename,()=>{naming=true;draw();}));}
  const list=document.createElement('div');list.className='folder-list';
  for(const a of entry.folder?.items||[])if(foldable(a))list.append(row(a));
  if(!list.children.length){const p=document.createElement('p');p.className='hint';p.textContent=T.empty;list.append(p);}
  const mark=e=>{const rows=[...list.querySelectorAll('.folder-row')],next=rows.find(r=>{const b=r.getBoundingClientRect();return e.clientY<b.top+b.height/2;});for(const r of rows)r.classList.toggle('drop-before',r===next);list.classList.toggle('drop-end',!next);return next?.dataset.folderItem;};
  const clear=()=>{list.classList.remove('drop-end');for(const r of list.querySelectorAll('.drop-before'))r.classList.remove('drop-before');};
  panel.ondragover=e=>{if(!isShelfDrag(e)||!foldable(dragInfo()?.action))return;e.preventDefault();e.stopPropagation();clearGhost();mark(e);};panel.ondragleave=e=>{if(!panel?.contains(e.relatedTarget))clear();};
  panel.ondrop=e=>{e.preventDefault();e.stopPropagation();const before=mark(e);clear();dropped(e,uid,before);};
  const foot=document.createElement('div');foot.className='folder-foot';const id=uid;
  foot.append(btn('folder-add',picking?T.done:'＋ '+T.add,picking?T.done:T.add,()=>{picking=!picking;query='';draw();if(picking)panel.querySelector('.folder-search')?.focus();}),btn('folder-delete',T.del,T.delKeep,()=>edit(s=>deleteFolder(s,id))));
  panel.append(head,list);
  if(picking){const search=document.createElement('input');search.type='search';search.className='folder-search';search.placeholder=T.search;search.setAttribute('aria-label',T.search);search.value=query;const picks=document.createElement('div');picks.className='folder-picks';search.oninput=()=>{query=search.value;drawPicker(picks);};search.onkeydown=e=>{if(e.key!=='Escape')e.stopPropagation();};panel.append(search,picks);drawPicker(picks);picks.scrollTop=scroll;if(typing)search.focus();}
  const note=document.createElement('p');note.className='folder-note';note.setAttribute('role','status');panel.append(foot,note);paintSelected();place();
 }
 function dropped(e,folderUid,before){
  let p;try{p=JSON.parse(e.dataTransfer.getData(MIME));}catch{return;}const inner=folderDrag(p.uid);
  if(before===p.action)return;
  if(inner&&inner.folder!==folderUid)edit(s=>{const why=putIn(s,folderUid,inner.action,{before});return why||eraseItem(s,inner.folder,inner.action);});
  else edit(s=>putIn(s,folderUid,p.action,{before,from:inner?undefined:p.uid}));
 }
 function open(e,b,{pick=false,rename=false}={}){
  if(panel&&uid===e.uid&&!pick&&!rename){close();return;}close();
  uid=e.uid;entry=e;owner=b;picking=pick;naming=rename;panel=document.createElement('div');panel.className='shelf-menu shelf-folder';panel.setAttribute('role','dialog');panel.setAttribute('aria-label',folderName(e));
  panel.onkeydown=ev=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();close(true);return;}if(!['ArrowDown','ArrowUp'].includes(ev.key))return;const bs=[...panel.querySelectorAll('.folder-run,.folder-pick')],i=bs.indexOf(document.activeElement);if(!bs.length)return;ev.preventDefault();ev.stopPropagation();bs[(i+(ev.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();};
  document.body.append(panel);b.setAttribute('aria-expanded','true');draw();if(!pick&&!rename)panel.querySelector('.folder-run')?.focus({focusVisible:false});if(pick)panel.querySelector('.folder-search')?.focus();
 }
 // called for every folder button apply() builds
 function decorate(b,e,edits){
  const n=(e.folder?.items||[]).filter(foldable).length,name=folderName(e);b.classList.add('shelf-folder-btn');b.title=name+' · '+T.count(n);b.setAttribute('aria-label',b.title);b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');
  const text=b.querySelector('.shelf-label');if(text)text.textContent=name;const caret=document.createElement('i');caret.className='folder-caret';caret.textContent='▾';caret.setAttribute('aria-hidden','true');b.append(caret);
  b.ondblclick=null;if(!edits)b.onclick=()=>open(e,b);
  // the outer quarter on each side still reorders the toolbar; the middle puts the icon in
  const inside=ev=>{const r=b.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width,y=(ev.clientY-r.top)/r.height;return b.closest('.shelf-left,.shelf-right')?y>.2&&y<.8:x>.2&&x<.8;};
  const mine=ev=>isShelfDrag(ev)&&foldable(dragInfo()?.action)&&dragInfo()?.uid&&inside(ev);
  b.ondragover=ev=>{if(!mine(ev)){b.classList.remove('drop-into');return;}ev.preventDefault();ev.stopPropagation();clearGhost();b.classList.add('drop-into');};
  b.ondragleave=()=>b.classList.remove('drop-into');b.ondrop=ev=>{if(!mine(ev))return;ev.preventDefault();ev.stopPropagation();b.classList.remove('drop-into');dropped(ev,e.uid);};
 }
 // after the toolbars were rebuilt: keep the open panel on its new button
 function refresh(shelves){if(!panel)return;const f=find(shelves,uid),b=f&&document.querySelector('[data-shelf-uid="'+uid+'"]');if(!f||!b){close();return;}owner=b;entry=f.entry;b.setAttribute('aria-expanded','true');if(naming)place();else draw();}
 // right-click menus (chrome-ui.mjs itemMenu)
 const folderMenu=(e,b)=>[{label:T.add,run:()=>open(e,b,{pick:true})},{label:T.rename,run:()=>open(e,b,{rename:true})},{label:T.fresh,run:()=>edit(s=>{const f=find(s,e.uid);if(!f)return '';if(f.list.length>=BAR_MAX)return T.barFull;f.list.splice(f.i+1,0,newFolder());return '';})}];
 const folderRemove=e=>[{label:T.delKeep,run:()=>edit(s=>deleteFolder(s,e.uid))},{label:T.delAll,danger:true,run:()=>edit(s=>deleteFolder(s,e.uid,false))}];
 const intoMenu=(e,shelves)=>foldable(e.action)?[{label:T.into,sub:[...Object.values(shelves||{}).flat().filter(x=>x.action==='folder').map(x=>({label:folderName(x),icon:actionIcon('folder',x.icon),run:()=>edit(s=>putIn(s,x.uid,e.action,{from:e.uid}))})),{label:'＋ '+T.fresh,icon:actionIcon('folder'),run:()=>edit(s=>wrapInFolder(s,e.uid))}]}]:[];
 document.addEventListener('pointerdown',e=>{if(panel&&!panel.contains(e.target)&&!owner?.contains(e.target)&&!e.target.closest?.('.popup-menu'))close();},true);window.addEventListener('resize',()=>close());
 return {decorate,refresh,close,folderMenu,folderRemove,intoMenu,dropOut:(d,side,before)=>edit(s=>takeOut(s,d.folder,d.action,{side,before}))};
}
