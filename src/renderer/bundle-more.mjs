import {language} from "./i18n.mjs";
import {putBlob} from './image-store.mjs';
// Settings bundle section "more": everything the curated sections do not carry, so a new feature's settings travel without
// touching this file. Three parts:
//   storage  every localStorage key except caches / one-off flags / keys another section already carries
//   files    main-process settings files (bundle-files.cjs FILES), credentials stripped there
//   pine     "내 지표" Pine files the user dropped in (local-indicators, source 'user')
//   images   pictures pasted on charts / watermark (IndexedDB penny-chart-images)
// storage + files are staged and applied on the next start (the running app would write its in-memory copy over them).
export const MORE_TEXT=language==='en'
 ?{label:'Everything else',detail:'Verdict, AI sites, bookmarks, drawings, camera/recording, compass, screener, backtest window, widgets, my Pine files…',
   report:(n,f,p,i)=>`Everything else: ${n} screen ${n===1?'setting':'settings'}, ${f} setting ${f===1?'file':'files'}, ${p} Pine ${p===1?'file':'files'}, ${i} ${i===1?'picture':'pictures'}. Restart to apply.`,
   skipped:n=>` (${n} skipped because ${n===1?'it looked':'they looked'} like ${n===1?'a key or password':'keys or passwords'})`}
 :{label:'그 밖의 모든 설정',detail:'판정·AI 사이트·북마크·그리기·카메라/녹화·나침반·스크리너·백테스트 큰창·위젯·내 Pine 지표 등',
   report:(n,f,p,i)=>`그 밖의 설정: 화면 설정 ${n}개, 설정 파일 ${f}개, 내 Pine 지표 ${p}개, 그림 ${i}개를 받았습니다. 다시 시작하면 적용됩니다.`,
   skipped:n=>` (키·비밀번호로 보이는 ${n}개는 뺐습니다)`};
// carried by another section (bundle-ui.mjs / settings-extras.mjs)
const OWNED=new Set(['desktop.indicatorTemplate.v1','desktop.scripts.v1','penny.indicators.org.v1','desktop.screener.saved.v1','desktop.screener.v1','desk.setupConfig.v1','desktop.link.defaults.v1']);
// caches, histories of what the app downloaded, one-off flags of a single run
const SKIP=[/^desktop\.compass\.marketSnapshot/,/^desktop\.ai\.history/,/^update[.:]/,/^penny\.ui\.(modeToken|appliedModeToken|pendingMode|beforeSetup|hadDataBeforeSetup|workspaceBackup)/,/^penny[.:](quotes|candles|market-state|toast|openChart|storage|canvas-restored|local-indicators)/,/^flow\.alertSent/,/^desktop\.script\.draft$/];
const SECRET=/(secret|token|password|passwd|apikey|api_key|clientid|client_id|credential)/i;
function secretInside(value,depth=0){if(depth>12||value===null||typeof value!=='object')return false;if(Array.isArray(value))return value.some(v=>secretInside(v,depth+1));return Object.keys(value).some(k=>SECRET.test(k)||secretInside(value[k],depth+1));}
export function pickStorage(entries){
 const storage={};let skipped=0;
 for(const [k,v] of entries){
  if(OWNED.has(k)||SKIP.some(r=>r.test(k))||typeof v!=='string'||v.length>4*1024*1024)continue;
  let parsed=null;try{parsed=JSON.parse(v);}catch{}
  if(SECRET.test(k)||secretInside(parsed)||/^enc:/.test(v)){skipped++;continue;}
  storage[k]=v;
 }
 return {storage,skipped};
}
const api=async(name,arg)=>{const r=await window.tossDesk[name](arg);if(!r.ok)throw Error(r.error?.message||'failed');return r.data;};
const blobs=()=>new Promise(res=>{const r=indexedDB.open('penny-chart-images',1);r.onupgradeneeded=()=>r.result.createObjectStore('blobs',{keyPath:'id'});r.onerror=()=>res([]);r.onsuccess=()=>{const q=r.result.transaction('blobs').objectStore('blobs').getAll();q.onsuccess=()=>res(q.result||[]);q.onerror=()=>res([]);};});
const toUrl=blob=>new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=()=>rej(f.error);f.readAsDataURL(blob);});
// data: URLs cannot be fetched under the page's connect-src, so decode by hand
const fromUrl=url=>{const [head,b64]=url.split(','),bin=atob(b64),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);return new Blob([bytes],{type:head.slice(5).split(';')[0]});};
export async function collectMore(){
 const {storage,skipped}=pickStorage(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]));
 // a key-looking field name anywhere would make the whole bundle refuse to save (bundle-merge hasSecretKeys), so drop just that field
 const clean=v=>Array.isArray(v)?v.map(clean):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).filter(([k])=>!SECRET.test(k)).map(([k,x])=>[k,clean(x)])):v;
 const files=clean(await api('bundleFilesGet'));
 const pine=[];try{const lib=await api('localIndicatorLibrary');for(const item of (lib.items||[]).filter(i=>i.source==='user')){try{pine.push({name:item.name,code:(await api('localIndicatorCode',item.id)).code});}catch{}}}catch{}
 const images=[];let size=0;for(const {id,blob} of await blobs()){if(!(blob instanceof Blob)||typeof id!=='string'||size+blob.size>12*1024*1024)continue;size+=blob.size;images.push({id,data:await toUrl(blob)});}
 return {storage,files,pine,images,skipped};
}
// layout: the layouts section's current layout when it was replaced (staged too, see bundle-files.cjs applyFile)
export async function applyMore(more,mode,layout){
 let storage=more.storage||{};if(mode!=='replace')storage=Object.fromEntries(Object.entries(storage).filter(([k])=>localStorage.getItem(k)===null));
 ({storage}=pickStorage(Object.entries(storage)));
 // the other sections wrote their keys a moment ago; the app may quit before the browser saves them to disk, so they are staged too
 const owned=Object.fromEntries([...OWNED].map(k=>[k,localStorage.getItem(k)]).filter(([,v])=>typeof v==='string'));
 const files={...(more.files||{}),...(layout?{'desktop-layout.json':{current:layout}}:{})};
 const staged=await api('bundleStage',{storage:{...owned,...storage},files,mode});
 let pine=0;for(const p of more.pine||[]){try{await api('localIndicatorImport',{name:p.name,code:p.code});pine++;}catch{}}
 let images=0;for(const {id,data} of more.images||[]){try{if(typeof id!=='string'||!/^data:image\//.test(data))continue;await putBlob(id,fromUrl(data));images++;}catch{}}
 window.desktopUI?.suspendPersistence?.();
 return MORE_TEXT.report(Object.keys(storage).length,staged.files-(layout?1:0),pine,images)+(more.skipped?MORE_TEXT.skipped(more.skipped):'');
}
