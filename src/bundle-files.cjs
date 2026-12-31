// File dialogs for the settings bundle (penny-bundle/1 JSON, never contains keys / passwords). Content is validated again in the renderer.
const L10N=(k,v)=>require('./main-locale.cjs').t(k,v);
const fs=require('fs'),path=require('path');
const {exportFolder,rememberExportFolder}=require('./data-folders.cjs');
const {sanitize,credentialField}=require('./credential-policy.cjs');
// Main-process settings files carried by the bundle's "more" section. Credentials are stripped (credential-policy) and the
// user's own keys on the receiving PC are never overwritten. Left out on purpose: desktop-layout / watchlist (own sections),
// window positions, chart-history location, phone pairing, vault / security, trade journal, caches.
const DROP={
 'app-preferences.json':['shortcuts','version'],
 'presentation-settings.json':['customTabs','version'],
 'settings.json':['mockMode','windowBounds','chartLibraryVersion'],
 'ai-settings.json':[],'grok-settings.json':[],'broker-settings.json':[],'alpaca.json':[],'fmp-settings.json':[],'sec-settings.json':[],
 'dart-settings.json':[],'financial-settings.json':[],'discord-settings.json':[],'update-prefs.json':['skippedVersion'],
 'download-selection.json':[],'record-folder.json':[],'data-folders.json':[]
};
const FILES=Object.keys(DROP);
const PENDING='bundle-pending.json';
const readJson=file=>{try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch{return null;}};
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
function collectFiles(root){
 const out={};
 for(const name of FILES){const value=readJson(path.join(root,name));if(!isObj(value))continue;const clean=sanitize(value);for(const k of DROP[name])delete clean[k];
  // credential-shaped fields come out as '' / false: leave them out entirely so the file reads as plain settings
  const strip=v=>{if(!isObj(v))return v;return Object.fromEntries(Object.entries(v).filter(([k])=>!credentialField(k)).map(([k,x])=>[k,strip(x)]));};
  out[name]=strip(clean);}
 return out;
}
// replace: incoming wins; merge: only fills what this PC does not have yet. Credential fields always stay as they are here.
function mergeInto(current,incoming,mode){
 const out=isObj(current)?{...current}:{};
 for(const [k,v] of Object.entries(incoming||{})){
  if(credentialField(k))continue;
  if(isObj(v)&&isObj(out[k]))out[k]=mergeInto(out[k],v,mode);
  else if(mode==='replace'||!(k in out))out[k]=v;
 }
 return out;
}
const folderOk=p=>typeof p==='string'&&path.isAbsolute(p)&&fs.existsSync(p)&&fs.statSync(p).isDirectory();
function applyFile(root,name,incoming,mode){
 // the current layout of the layouts section: the app saves its own layout while quitting, so it is put back at the next start
 if(name==='desktop-layout.json'){if(!isObj(incoming.current))return false;const file=path.join(root,name),current=readJson(file)||{version:1,named:[]};current.current=incoming.current;fs.writeFileSync(file+'.import',JSON.stringify(current));fs.renameSync(file+'.import',file);return true;}
 if(!FILES.includes(name)||!isObj(incoming))return false;
 const clean=sanitize(incoming);for(const k of DROP[name])delete clean[k];
 if(name==='record-folder.json'&&!folderOk(clean.folder))return false; // a folder of the other PC that does not exist here
 if(name==='data-folders.json'&&!folderOk(clean.exportFolder))return false;
 const file=path.join(root,name),current=readJson(file)||{},next=mergeInto(current,clean,mode);
 // an import never turns live orders / AI trading on: they keep this PC's value
 if(name==='settings.json')next.liveOrdersEnabled=current.liveOrdersEnabled===true;
 if(name==='ai-settings.json')next.aiTradingEnabled=current.aiTradingEnabled===true;
 if(name==='discord-settings.json')next.enabled=current.enabled===true;
 fs.writeFileSync(file+'.import',JSON.stringify(next,null,2));fs.renameSync(file+'.import',file);return true;
}
// Called from main.cjs right after userData is known, before any module reads its settings.
function applyPendingFiles(root){
 const file=path.join(root,PENDING),pending=readJson(file);if(!isObj(pending)||!isObj(pending.files))return;
 for(const [name,value] of Object.entries(pending.files)){try{applyFile(root,name,value,pending.mode);}catch{}}
 pending.files={};try{fs.writeFileSync(file,JSON.stringify(pending));}catch{}
}
function register({ipcMain,dialog,BrowserWindow,app}){
 const locked=()=>{if(app.openalgoSecurity?.locked)throw Error(L10N('en103.main.bundle.locked'));};
 const handle=(name,fn)=>ipcMain.handle(name,async(e,p)=>{try{locked();return {ok:true,data:await fn(BrowserWindow.fromWebContents(e.sender),p||{})};}catch(error){return {ok:false,error:{message:error.message}};}});
 const root=()=>app.getPath('userData');
 handle('bundle:save',async(win,{text,name})=>{
  if(typeof text!=='string'||text.length>64*1024*1024)throw Error(L10N('en103.main.bundle.badContent'));JSON.parse(text);
  const r=await dialog.showSaveDialog(win,{title:L10N('en103.main.bundle.saveTitle'),defaultPath:path.join(exportFolder(app),String(name||'Penny-settings').replace(/[^\w.\-가-힣 ]/g,'_').slice(0,60)+'.penny-bundle.json'),filters:[{name:L10N('en103.main.bundle.filter'),extensions:['json']}]});
  if(r.canceled||!r.filePath)return {canceled:true};fs.writeFileSync(r.filePath,text,'utf8');rememberExportFolder(app,path.dirname(r.filePath));return {saved:r.filePath};
 });
 handle('bundle:open',async(win)=>{
  const r=await dialog.showOpenDialog(win,{title:L10N('en103.main.bundle.openTitle'),properties:['openFile'],filters:[{name:L10N('en103.main.bundle.filter'),extensions:['json']}]});
  if(r.canceled||!r.filePaths[0])return {canceled:true};const f=r.filePaths[0];if(fs.statSync(f).size>64*1024*1024)throw Error(L10N('en103.main.bundle.fileBig'));return {text:fs.readFileSync(f,'utf8'),name:require('path').basename(f)};
 });
 handle('bundle:files-get',async()=>collectFiles(root()));
 // keep what the import brought until the next start: files are merged by applyPendingFiles, storage is handed to the renderer
 handle('bundle:stage',async(_win,{storage,files,mode})=>{
  if(!isObj(storage)||!isObj(files))throw Error(L10N('en103.main.bundle.badImport'));
  const keep=Object.fromEntries(Object.entries(files).filter(([n,v])=>(FILES.includes(n)||n==='desktop-layout.json')&&isObj(v)));
  const text=JSON.stringify({createdAt:new Date().toISOString(),mode:mode==='replace'?'replace':'merge',files:keep,storage:Object.fromEntries(Object.entries(storage).filter(([k,v])=>typeof k==='string'&&typeof v==='string'))});
  if(text.length>48*1024*1024)throw Error(L10N('en103.main.bundle.importBig'));
  fs.writeFileSync(path.join(root(),PENDING),text);return {files:Object.keys(keep).length,storage:Object.keys(storage).length};
 });
 handle('bundle:pending-storage',async()=>{const file=path.join(root(),PENDING),p=readJson(file);if(!p)return null;fs.rmSync(file,{force:true});return isObj(p.storage)&&Object.keys(p.storage).length?p.storage:null;});
}
module.exports={register,applyPendingFiles,collectFiles,mergeInto,FILES};
