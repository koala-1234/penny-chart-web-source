const {t:L}=require('./main-locale.cjs');
// Extension store in the user-data folder:  extensions/inbox  (AI or the user drops *.penny.json here, never active)
//                                           extensions/installed (only after the user confirms in Penny)
// Nothing here executes code; files are validated JSON.
const fs=require('fs'),path=require('path');
const {validateExtension}=require('./extension-schema.cjs');
const {specText}=require('./extension-spec.cjs');
const MAX_BYTES=256*1024;
function register({app,ipcMain}){
 const root=path.join(app.getPath('userData'),'extensions'),inbox=path.join(root,'inbox'),installed=path.join(root,'installed');
 for(const d of [inbox,installed])fs.mkdirSync(d,{recursive:true});
 const safeName=n=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,100}\.penny\.json$/.test(n);
 async function read(dir,name){
  try{const file=path.join(dir,name),st=fs.statSync(file);if(!st.isFile()||st.size>MAX_BYTES)return {name,ok:false,errors:[{path:'$',message:L("ui.6b97cb92d36a")}],summary:{adds:[]}};
   const obj=JSON.parse(fs.readFileSync(file,'utf8')),v=await validateExtension(obj);return {name,...v,extension:v.ok?obj:undefined};}
  catch(e){return {name,ok:false,errors:[{path:'$',message:L("ui.8ad53d173bb0")+e.message.slice(0,120)}],summary:{adds:[]}};}
 }
 const names=dir=>fs.readdirSync(dir).filter(safeName).sort().slice(0,100);
 const list=async()=>({inbox:await Promise.all(names(inbox).map(n=>read(inbox,n))),installed:await Promise.all(names(installed).map(n=>read(installed,n))),inboxPath:inbox});
 const wrap=fn=>async(_e,p)=>{try{return {ok:true,data:await fn(p||{})};}catch(e){return {ok:false,error:{message:e.message}};}};
 ipcMain.handle('extensions:list',wrap(()=>list()));
 // spec for the LLM, and "propose": validate a generated extension and put it in the inbox (never active until the user installs it)
 ipcMain.handle('extensions:spec',wrap(()=>({text:specText()})));
 ipcMain.handle('extensions:propose',wrap(async({extension})=>{
  let obj=extension;if(typeof obj==='string'){try{obj=JSON.parse(obj);}catch{return {valid:false,errors:[{path:'$',message:L("ui.f5de10475397")}]};}}
  const v=await validateExtension(obj);if(!v.ok)return {valid:false,errors:v.errors};
  const text=JSON.stringify(obj,null,2);if(text.length>MAX_BYTES)throw Error(L("ui.6b97cb92d36a"));
  const name=obj.manifest.id+'.penny.json';if(!safeName(name))throw Error(L("ui.e7f91e876e11"));
  const target=path.join(inbox,name);fs.writeFileSync(target+'.tmp',text);fs.renameSync(target+'.tmp',target);return {valid:true,name,summary:v.summary};
 }));
 // install = re-validate the inbox file, then copy it under its id (a newer version replaces the older one)
 ipcMain.handle('extensions:install',wrap(async({name})=>{
  if(!safeName(String(name)))throw Error(L("ui.61849abdafcd"));const r=await read(inbox,name);if(!r.ok)throw Error(L("ui.2cd62d7b32e9")+r.errors[0].path+' '+r.errors[0].message);
  const target=path.join(installed,r.summary.id+'.penny.json');fs.writeFileSync(target+'.tmp',JSON.stringify(r.extension,null,2));fs.renameSync(target+'.tmp',target);fs.unlinkSync(path.join(inbox,name));return {installed:r.summary.id};
 }));
 ipcMain.handle('extensions:remove',wrap(async({id})=>{const name=String(id)+'.penny.json';if(!safeName(name))throw Error(L("ui.47341f0df63e"));const f=path.join(installed,name);if(!fs.existsSync(f))throw Error(L("ui.c417c714d50c"));fs.unlinkSync(f);return {removed:id};}));
 ipcMain.handle('extensions:open-folder',wrap(async()=>{const {shell}=require('electron');const err=await shell.openPath(inbox);if(err)throw Error(err);return {opened:inbox};}));
 ipcMain.handle('extensions:discard',wrap(async({name})=>{if(!safeName(String(name)))throw Error(L("ui.61849abdafcd"));const f=path.join(inbox,name);if(fs.existsSync(f))fs.unlinkSync(f);return {discarded:name};}));
 return {list,inbox,installed};
}
module.exports={register};
