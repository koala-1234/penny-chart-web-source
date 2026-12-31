// 4.0.14 (user): TradingAgents "추가 자료" — before 시작 the user can type news / notes / their own view and attach images
// (button, Ctrl+V, drag and drop). The text and the pictures go to every agent of the run (trading_agents.rs user_material,
// agent-bridge attachments); the report keeps the text and the image names.
import {t} from './i18n.mjs';
// 4.0.17 (user): 20 images, 20,000 characters, and other files (documents, tables, text, zip); trading_agents.rs holds the same limits
export const MAX_IMAGES=20,MAX_BYTES=8*1024*1024,MAX_NOTES=20000,MAX_FILES=20,MAX_FILE_BYTES=25*1024*1024,MAX_TOTAL=100*1024*1024;
const TEXT=/\.(txt|md|csv|tsv|json|log|html?|xml|ya?ml|pine|py)$/i,DOCS=/\.(pdf|docx|xlsx|xlsm|pptx|hwpx|zip)$/i;
const ACCEPT='image/png,image/jpeg,image/gif,image/webp,.pdf,.docx,.xlsx,.xlsm,.pptx,.hwpx,.zip,.txt,.md,.csv,.tsv,.json,.log,.html,.htm,.xml,.yaml,.yml,.pine,.py';
// a Korean text or CSV file saved in the old Windows code page (CP949) becomes UTF-8; a UTF-16 file as well
async function utf8(file){
 const b=new Uint8Array(await file.arrayBuffer());let s;
 if(b[0]===0xff&&b[1]===0xfe)s=new TextDecoder('utf-16le').decode(b);
 else try{new TextDecoder('utf-8',{fatal:true}).decode(b);return file;}catch{s=new TextDecoder('euc-kr').decode(b);}
 return new File([s],file.name,{type:'text/plain'});
}
const TYPES=new Set(['image/png','image/jpeg','image/gif','image/webp']);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kb=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
const readUrl=file=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result||''));r.onerror=()=>rej(r.error||Error('read'));r.readAsDataURL(file);});
export function createInputs(host){
 const images=[],docs=[];let disabled=false,msgTimer=0;
 const box=document.createElement('section');box.className='ta-in';box.id='taInputs';
 box.innerHTML=`<div class="ta-in-head"><span class="ta-in-title" title="${esc(t('ta.in.tip'))}">${esc(t('ta.in.title'))}<small>${esc(t('ta.in.optional'))}</small></span>`+
  `<span class="ta-in-hint">${esc(t('ta.in.hint'))}</span><span class="grow"></span><span class="ta-in-count" aria-live="polite"></span>`+
  `<button type="button" class="ta-in-attach" title="${esc(t('ta.in.attachTip',{n:MAX_IMAGES,mb:MAX_BYTES/1048576,files:MAX_FILES,fileMb:MAX_FILE_BYTES/1048576}))}">${esc(t('ta.in.attach'))}</button>`+
  `<button type="button" class="ta-in-clear" title="${esc(t('ta.in.clearTip'))}">${esc(t('ta.in.clear'))}</button>`+
  `<input type="file" class="ta-in-file" accept="${ACCEPT}" multiple hidden></div>`+
  `<div class="ta-in-body"><textarea class="ta-in-notes" rows="2" maxlength="${MAX_NOTES}" spellcheck="false" placeholder="${esc(t('ta.in.placeholder'))}" aria-label="${esc(t('ta.in.title'))}"></textarea>`+
  `<div class="ta-in-imgs" role="list" aria-label="${esc(t('ta.in.images'))}"></div><div class="ta-in-files" role="list" aria-label="${esc(t('ta.in.files'))}"></div></div><p class="ta-in-msg" role="status" hidden></p>`;
 host.after(box);
 const q=s=>box.querySelector(s),notes=q('.ta-in-notes'),list=q('.ta-in-imgs'),docList=q('.ta-in-files'),file=q('.ta-in-file'),msg=q('.ta-in-msg');
 const say=(text,warn)=>{msg.textContent=text;msg.hidden=!text;msg.classList.toggle('warn',!!warn);clearTimeout(msgTimer);if(text)msgTimer=setTimeout(()=>{msg.hidden=true;},7000);};
 const grow=()=>{notes.style.height='auto';notes.style.height=Math.min(notes.scrollHeight+2,420)+'px';};
 const paint=()=>{
  q('.ta-in-count').textContent=t('ta.in.count',{chars:notes.value.length.toLocaleString(),max:MAX_NOTES.toLocaleString(),n:images.length,maxImg:MAX_IMAGES,f:docs.length,maxFile:MAX_FILES});
  list.innerHTML=images.map((im,i)=>`<figure role="listitem" title="${esc(im.name+' · '+kb(im.size))}"><img src="${im.url}" alt="${esc(im.name)}"><figcaption>${esc(im.name)}</figcaption><button type="button" data-i="${i}" aria-label="${esc(t('ta.in.remove',{name:im.name}))}" title="${esc(t('ta.in.remove',{name:im.name}))}">×</button></figure>`).join('');
  docList.innerHTML=docs.map((d,i)=>`<span class="ta-in-doc" role="listitem" title="${esc(d.name)}"><b>${esc(d.name.split('.').pop().toUpperCase())}</b><i>${esc(d.name)}</i><small>${kb(d.size)}</small><button type="button" data-i="${i}" aria-label="${esc(t('ta.in.remove',{name:d.name}))}" title="${esc(t('ta.in.remove',{name:d.name}))}">×</button></span>`).join('');
  list.hidden=!images.length;docList.hidden=!docs.length;box.classList.toggle('has-content',!!(images.length||docs.length||notes.value.trim()));
  for(const el of [notes,q('.ta-in-attach'),q('.ta-in-clear'),...box.querySelectorAll('.ta-in-imgs button,.ta-in-files button')])el.disabled=disabled;
  q('.ta-in-attach').disabled=disabled||images.length>=MAX_IMAGES&&docs.length>=MAX_FILES;q('.ta-in-clear').disabled=disabled||!(images.length||docs.length||notes.value);
 };
 // one batch at a time, so the limits hold; a run waits for the files still being read (ready)
 let reading=Promise.resolve();
 const add=files=>{const batch=[...files];return reading=reading.then(()=>addNow(batch)).catch(()=>0);};
 async function addNow(files){
  if(disabled)return 0;let added=0,docsAdded=0;const skipped=new Set();
  const full=f=>{const over=[...images,...docs].reduce((n,x)=>n+x.size,0)+f.size>MAX_TOTAL;if(over)skipped.add(t('ta.in.tooBigAll',{mb:MAX_TOTAL/1048576}));return over;};
  for(let f of files){
   if(!f)continue;
   if(!String(f.type||'').startsWith('image/')){
    const name=String(f.name||'');
    if(!TEXT.test(name)&&!DOCS.test(name)){skipped.add(t('ta.in.badType',{name:name||f.type||'?'}));continue;}
    if(docs.length>=MAX_FILES){skipped.add(t('ta.in.tooManyFiles',{n:MAX_FILES}));continue;}
    if(f.size>MAX_FILE_BYTES){skipped.add(t('ta.in.tooBig',{name,mb:MAX_FILE_BYTES/1048576}));continue;}
    if(!f.size){skipped.add(t('ta.in.readFail',{name}));continue;}
    if(full(f))continue;
    try{if(TEXT.test(name))f=await utf8(f);const url=await readUrl(f);docs.push({name,type:f.type,size:f.size,data:url.slice(url.indexOf(',')+1)});docsAdded++;}catch{skipped.add(t('ta.in.readFail',{name}));}
    continue;
   }
   if(images.length>=MAX_IMAGES){skipped.add(t('ta.in.tooMany',{n:MAX_IMAGES}));continue;}
   if(!TYPES.has(f.type)){skipped.add(t('ta.in.badType',{name:f.name||f.type}));continue;}
   if(f.size>MAX_BYTES){skipped.add(t('ta.in.tooBig',{name:f.name||'image',mb:MAX_BYTES/1048576}));continue;}
   if(full(f))continue;
   try{const url=await readUrl(f);const data=url.slice(url.indexOf(',')+1);if(!data)continue;
    const name=String(f.name||'').trim()&&!/^image\.(png|jpe?g|gif|webp)$/i.test(f.name)?f.name:t('ta.in.pasted',{n:images.length+1})+'.'+(f.type.split('/')[1]==='jpeg'?'jpg':f.type.split('/')[1]);
    images.push({name,type:f.type,size:f.size,url,data});added++;}catch{skipped.add(t('ta.in.readFail',{name:f.name||'image'}));}
  }
  paint();say(skipped.size?[...skipped].join(' · '):[added&&t('ta.in.added',{n:added}),docsAdded&&t('ta.in.addedFiles',{n:docsAdded})].filter(Boolean).join(' · '),skipped.size>0);return added+docsAdded;
 }
 q('.ta-in-attach').onclick=()=>file.click();
 file.onchange=()=>{void add([...file.files]);file.value='';};
 q('.ta-in-clear').onclick=()=>{images.length=0;docs.length=0;notes.value='';grow();paint();say('');notes.focus();};
 list.addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b||disabled)return;images.splice(+b.dataset.i,1);paint();});
 docList.addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b||disabled)return;docs.splice(+b.dataset.i,1);paint();});
 notes.addEventListener('input',()=>{grow();paint();});
 // Ctrl+V anywhere in the window adds a copied picture or file; plain text pastes as usual
 document.addEventListener('paste',e=>{const files=[...(e.clipboardData?.files||[])];if(!files.length||disabled)return;e.preventDefault();void add(files);});
 // drop pictures or files anywhere on the window
 let depth=0;const hasFiles=e=>[...(e.dataTransfer?.types||[])].includes('Files');
 document.addEventListener('dragenter',e=>{if(!hasFiles(e)||disabled)return;depth++;box.classList.add('is-drop');});
 document.addEventListener('dragleave',e=>{if(!hasFiles(e))return;depth=Math.max(0,depth-1);if(!depth)box.classList.remove('is-drop');});
 // 4.0.16: while locked a file drop is still taken (never left to the webview, which would open the file) but shown as not allowed
 document.addEventListener('dragover',e=>{if(hasFiles(e)){e.preventDefault();e.dataTransfer.dropEffect=disabled?'none':'copy';}});
 document.addEventListener('drop',e=>{if(!hasFiles(e))return;e.preventDefault();depth=0;box.classList.remove('is-drop');if(!disabled)void add([...e.dataTransfer.files]);});
 paint();
 return {
  add,
  ready:()=>reading,
  setDisabled(b){if(disabled===!!b)return;disabled=!!b;paint();},
  // what run() sends: the text and the pictures as base64 without the data: prefix
  payload(){return {userNotes:notes.value.trim().slice(0,MAX_NOTES),userImages:images.map(({name,type,data})=>({name,type,data})),userFiles:docs.map(({name,type,data})=>({name,type,data}))};},
  summary(){return {notes:notes.value.trim(),images:images.map(({name,type,size})=>({name,type,bytes:size})),files:docs.map(({name,type,size})=>({name,type,bytes:size}))};},
  get count(){return images.length+docs.length;},
 };
}
// one line for the decision panel: "메모 120자 · 이미지 2장 (a.png, b.png)" and the start of the text
export function inputSummaryHtml(u){
 if(!u||typeof u!=='object')return '';
 const n=String(u.notes||''),names=l=>Array.isArray(l)?l.map(x=>String(x?.name||'')).filter(Boolean):[],imgs=names(u.images),files=names(u.files);
 if(!n&&!imgs.length&&!files.length)return '';
 const head=[n&&t('ta.in.sumNotes',{chars:n.length.toLocaleString()}),imgs.length&&t('ta.in.sumImages',{n:imgs.length})+' ('+imgs.join(', ')+')',files.length&&t('ta.in.sumFiles',{n:files.length})+' ('+files.join(', ')+')'].filter(Boolean).join(' · ');
 return esc(head)+(n?`<span class="ta-in-quote" title="${esc(n.slice(0,2000))}">${esc(n.length>220?n.slice(0,220)+'…':n)}</span>`:'');
}
