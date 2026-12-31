const {t:L}=require('./main-locale.cjs');
const fs=require('fs'),path=require('path');
// every data source the mode picker offers (renderer/index.html #mode); a tab in any other mode is refused
const modes=new Set(['sample','free','toss','kis','kiwoom','ls','meritz','daishin','kb','btc','crypto_upbit','crypto_binance']);
function validate(state){
 if(!state||state.version!==1||!Array.isArray(state.tabs)||state.tabs.length<1||state.tabs.length>12)throw Error(L("ui.9848d0134424"));
 if(Buffer.byteLength(JSON.stringify(state))>8*1024*1024)throw Error(L("ui.a7698670769d"));
 const ids=new Set();for(const t of state.tabs){if(typeof t.id!=='string'||!/^[a-z0-9-]{1,80}$/i.test(t.id)||ids.has(t.id)||!modes.has(t.mode)||!t.workspace||!Array.isArray(t.workspace.panes)||t.workspace.panes.length<1||t.workspace.panes.length>12)throw Error(L("ui.63804b6adc53"));ids.add(t.id);}
 if(!ids.has(state.active))throw Error(L("ui.21a614d1d32b"));return structuredClone(state);
}
function createStore(file){
 let data={version:1,current:null,named:[]};try{const read=JSON.parse(fs.readFileSync(file,'utf8'));data={version:1,current:read.current?validate(read.current):null,named:(read.named||[]).filter(x=>x&&typeof x.name==='string').slice(0,30).map(x=>({...x,state:validate(x.state)}))};}catch{}
 function commit(next){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(next));fs.renameSync(file+'.tmp',file);data=next;return structuredClone(data);}
 return {get:()=>structuredClone(data),save(state){return commit({...data,current:validate(state)});},put({name,state}){name=String(name||'').trim().slice(0,60);if(!name)throw Error(L("ui.0fb92c139d4c"));const old=data.named.find(x=>x.name===name);if(!old&&data.named.length>=30)throw Error(L("ui.eb36f113de82"));const next={id:old?.id||require('crypto').randomUUID(),name,state:validate(state),savedAt:new Date().toISOString()};return commit({...data,named:[...data.named.filter(x=>x.id!==next.id),next]});},remove(id){return commit({...data,named:data.named.filter(x=>x.id!==id)});}};
}
function register({app,ipcMain}){const store=createStore(path.join(app.getPath('userData'),'desktop-layout.json'));
 for(const [name,fn] of Object.entries({get:()=>store.get(),save:p=>store.save(p.state),put:p=>store.put(p),remove:p=>store.remove(p.id)}))ipcMain.handle('layout:'+name,async(_e,p)=>{try{return {ok:true,data:fn(p||{})};}catch(e){return {ok:false,error:{message:e.message}};}});
 for(const operation of ['export','import'])ipcMain.handle('layout:'+operation,async(event,p={})=>{try{const {dialog,BrowserWindow}=require('electron'),owner=BrowserWindow.fromWebContents(event.sender);if(operation==='export'){const item=store.get().named.find(x=>x.id===p.id);if(!item)throw Error(L("ui.43378b4518d8"));const r=await dialog.showSaveDialog(owner,{title:L("ui.47c73f5081d3"),defaultPath:item.name.replace(/[<>:"/\\|?*]/g,'_')+'.penny-layout.json',filters:[{name:L("ui.4eb43e3ad542"),extensions:['json']}]});if(r.canceled)return {ok:true,data:{cancelled:true}};fs.writeFileSync(r.filePath,JSON.stringify({format:'penny-chart-layout',version:1,name:item.name,state:item.state},null,2));}else{const r=await dialog.showOpenDialog(owner,{title:L("ui.d43c9ff1f40b"),properties:['openFile'],filters:[{name:L("ui.4eb43e3ad542"),extensions:['json']}]});if(r.canceled)return {ok:true,data:{cancelled:true}};if(fs.statSync(r.filePaths[0]).size>8*1024*1024)throw Error(L("ui.1bc5133b83a2"));const data=JSON.parse(fs.readFileSync(r.filePaths[0],'utf8'));if(data.format!=='penny-chart-layout'||data.version!==1)throw Error(L("ui.8d59f98264a9"));store.put({name:data.name,state:validate(data.state)});}return {ok:true,data:{cancelled:false}};}catch(e){return {ok:false,error:{message:e.message}};}});
 ipcMain.on('layout:save-sync',(event,p)=>{try{if(app.openalgoSecurity?.locked)throw Error(L("ui.e42ef4bafaf6"));store.save(p.state);event.returnValue={ok:true};}catch(e){event.returnValue={ok:false,error:{message:e.message}};}});
 return store;
}
module.exports={validate,createStore,register};
