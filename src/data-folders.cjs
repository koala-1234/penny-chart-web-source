const L10N=(k,v)=>require('./main-locale.cjs').t(k,v);
const fs=require('fs'),path=require('path');
const config=app=>path.join(app.getPath('userData'),'data-folders.json');
function exportFolder(app){try{const p=JSON.parse(fs.readFileSync(config(app),'utf8')).exportFolder;if(typeof p==='string'&&path.isAbsolute(p)&&fs.statSync(p).isDirectory())return p;}catch{}return app.getPath('documents');}
function rememberExportFolder(app,folder){if(!path.isAbsolute(folder)||!fs.statSync(folder).isDirectory())throw Error(L10N('en103.main.folders.check'));fs.writeFileSync(config(app),JSON.stringify({exportFolder:folder},null,2));return folder;}
function register({app,ipcMain,dialog,BrowserWindow,shell}){
 const handle=(channel,fn)=>ipcMain.handle(channel,async e=>{try{if(app.openalgoSecurity?.locked)throw Error(L10N('en103.main.folders.locked'));return {ok:true,data:await fn(BrowserWindow.fromWebContents(e.sender))};}catch(error){return {ok:false,error:{message:error.message}};}});
 handle('data:export-folder',()=>({path:exportFolder(app)}));
 handle('data:export-folder-choose',async win=>{const r=await dialog.showOpenDialog(win,{title:L10N('en103.main.folders.exportTitle'),defaultPath:exportFolder(app),properties:['openDirectory','createDirectory']});if(r.canceled||!r.filePaths[0])return {canceled:true,path:exportFolder(app)};return {path:rememberExportFolder(app,r.filePaths[0])};});
 handle('data:export-folder-open',async()=>{const folder=exportFolder(app),error=await shell.openPath(folder);if(error)throw Error(error);return {path:folder};});
}
// A Videos/Pictures folder can be a link whose target was moved or deleted, or sit on a drive that is gone: nothing can be
// created there. Then recordings and pictures go to Documents, or to the home folder.
function reachable(p){for(;;){try{return fs.statSync(p).isDirectory();}catch{}try{fs.lstatSync(p);return false;}catch{}const up=path.dirname(p);if(up===p)return false;p=up;}}
function mediaFolder(app,which){const first=app.getPath(which);return reachable(first)?first:[app.getPath('documents'),app.getPath('home')].find(p=>p&&reachable(p))||first;}
module.exports={register,mediaFolder,exportFolder,rememberExportFolder};
