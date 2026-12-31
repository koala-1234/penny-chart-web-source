import {t} from './i18n.mjs';
const api=()=>window.tossDesk,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state=null,dialog=null,button=null,actionBusy=false;
const deferred=new Set();
const pending=s=>['available','downloading','ready'].includes(s?.status);
function description(s){if(!s)return t('updates.loading');if(!s.configured)return t('updates.unconfigured');if(!s.enabled)return t('updates.development');if(s.status==='available'||s.status==='ready')return t('updates.available',{version:s.version});if(s.status==='error')return s.error||t('updates.failed');return t('updates.'+(['checking','uptodate','downloading','skipped'].includes(s.status)?s.status:'idle'));}
function paintButton(){
 const host=document.querySelector('#workspaceHeader');if(!host)return;
 if(!button){button=document.createElement('button');button.id='updateBtn';button.type='button';button.className='large update-status';button.onclick=()=>void manualCheck();}
 button.dataset.tone=pending(state)?'hot':state?.status==='uptodate'?'ok':state?.status==='error'?'err':'idle';button.textContent=pending(state)?t('updates.title'):state?.status==='uptodate'?t('updates.uptodate'):t('updates.check');button.title=description(state);button.setAttribute('aria-label',description(state));
 const anchor=document.querySelector('#hideToBackground');if(anchor){if(button.previousElementSibling!==anchor)anchor.after(button);}else if(button.parentElement!==host)host.append(button);
 // a new version makes the Penny mark (top left) glow; clicking it asks to update (app-menu.mjs), right-click still opens the menu
 const mark=document.querySelector('.app-mark');if(mark){const on=pending(state);mark.classList.toggle('update-pending',on);if(on)mark.title=t('updates.available',{version:state.version});else if(mark.dataset.updTitle)mark.title=mark.dataset.updTitle;if(!mark.dataset.updTitle&&!on)mark.dataset.updTitle=mark.title;}
}
function receive(next){state=next;paintButton();paintDialog();document.dispatchEvent(new CustomEvent('update:state',{detail:next}));maybeAutoOpen();}
async function manualCheck(){
 if(pending(state)){openDialog();return;}
 try{const r=await api().updateCheck();if(!r.ok)throw Error(r.error.message);receive(r.data);if(pending(state))openDialog();}catch(e){receive({...state,error:e.message,status:'error'});}
}
// 3.3.0: the check made when the app starts (updater.cjs, a few seconds after launch) opens the dialog once if it finds a
// new version (not one the user skipped). Later periodic checks only make the Penny mark glow; "check now" always opens it.
let startupPrompt=true,startupSeen=false;
function startupWants(){
 if(!startupPrompt)return false;const s=state?.status;
 if(s==='checking'){startupSeen=true;return false;}
 if(s==='available'&&!state.manual)return true;
 if(startupSeen&&s!=='checking')startupPrompt=false;return false;
}
function maybeAutoOpen(){const boot=startupWants();if(!state?.manual&&!boot)return;if(!state||!['available','ready'].includes(state.status)||!state.version||deferred.has(state.version))return;if(state.skippedVersion===state.version&&!state.manual)return;if(dialog?.open||document.querySelector('dialog[open]'))return;if(boot)startupPrompt=false;openDialog();}
function paintDialog(){
 if(!dialog?.open||!state)return;
 const s=state,pct=s.size?Math.min(100,Math.floor(s.received/s.size*100)):0;
 dialog.querySelector('.ud-body').innerHTML='<div class="ud-ver"><b>v'+esc(s.version)+'</b><span>'+esc(t('updates.current',{version:s.current}))+'</span></div>'+(s.notes?'<pre class="ud-notes">'+esc(s.notes)+'</pre>':'')+(s.error?'<p class="ud-err">'+esc(s.error)+'</p>':'')+(s.status==='downloading'?'<div class="ud-bar"><i style="width:'+pct+'%"></i></div><p>'+esc(t('updates.progress',{percent:pct}))+'</p>':'')+(s.status==='ready'?'<p>'+esc(t('updates.installing'))+'</p>':'<p class="hint">'+esc(t('updates.applyHint'))+'</p>');
 const act=dialog.querySelector('.ud-act');act.disabled=actionBusy||s.status==='downloading';act.textContent=s.status==='downloading'?t('updates.downloading'):t('updates.apply');
 dialog.querySelector('.ud-skip').disabled=actionBusy||s.status==='downloading';
}
function openDialog(){
 if(!pending(state))return;
 if(!dialog){dialog=document.createElement('dialog');dialog.id='updateDialog';dialog.innerHTML='<div class="ud-head"><strong>'+esc(t('updates.title'))+'</strong><button type="button" class="ud-x" aria-label="'+esc(t('updates.later'))+'">×</button></div><div class="ud-body"></div><div class="ud-foot"><button type="button" class="ud-later">'+esc(t('updates.later'))+'</button><button type="button" class="ud-skip">'+esc(t('updates.skip'))+'</button><button type="button" class="ud-act primary"></button></div>';document.body.append(dialog);
 dialog.querySelector('.ud-x').onclick=dialog.querySelector('.ud-later').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{if(state?.version)deferred.add(state.version);});
 dialog.querySelector('.ud-skip').onclick=async()=>{actionBusy=true;paintDialog();try{const r=await api().updateSkip();if(!r.ok)throw Error(r.error.message);receive(r.data);dialog.close();}catch(e){state={...state,error:e.message};}finally{actionBusy=false;paintDialog();}};
 dialog.querySelector('.ud-act').onclick=async()=>{actionBusy=true;paintDialog();try{const r=await (api().updateApply?api().updateApply():state.status==='ready'?api().updateInstall():api().updateDownload());if(!r.ok)throw Error(r.error.message);if(!r.data?.installing&&!r.data?.dryRun)receive(r.data);}catch(e){state={...state,error:e.message};}finally{actionBusy=false;paintDialog();}};
 }
 dialog.showModal();paintDialog();
}
export function initUpdateUI(){
 if(!api()?.onUpdateState)return;api().onUpdateState(receive);void api().updateState().then(r=>{if(r.ok)receive(r.data);});
 setInterval(()=>{paintButton();maybeAutoOpen();},1500);
 window.updateUI={open:openDialog,get state(){return state;},set state(v){state=v;paintButton();}};
}
export function initUpdateOptions(panel){
 if(!panel)return;const section=document.createElement('section');section.className='op-sec';panel.append(section);
 function paint(){const s=state;section.innerHTML='<h3>'+esc(t('updates.title'))+'</h3><p>'+esc(t('updates.current',{version:s?.current||'—'}))+'</p><p class="hint">'+esc(description(s))+'</p>'+(s?.skippedVersion?'<p>'+esc(t('updates.skippedVersion',{version:s.skippedVersion}))+'</p>':'')+(s?.error?'<p role="status">'+esc(s.error)+'</p>':'')+'<label class="check"><input type="checkbox" id="updateAutoOn"'+(s?.auto!==false?' checked':'')+(!s?.enabled?' disabled':'')+'>'+esc(t('updates.auto'))+'</label><div class="row"><button type="button" id="updateCheckNow"'+(!s?.enabled||s?.status==='checking'?' disabled':'')+'>'+esc(t('updates.check'))+'</button>'+(pending(s)?'<button type="button" class="primary" id="updateOpen">'+esc(t('updates.downloadOpen'))+'</button>':'')+'</div>';}
 section.addEventListener('click',e=>{if(e.target.closest('#updateOpen'))openDialog();else if(e.target.closest('#updateCheckNow'))void manualCheck();});
 section.addEventListener('change',async e=>{if(e.target.id!=='updateAutoOn')return;const r=await api().updateAuto({on:e.target.checked});if(r.ok)receive(r.data);else{state={...state,error:r.error.message};paint();}});
 document.addEventListener('update:state',paint);document.addEventListener('options:tab',e=>{if(e.detail==='about')void api().updateState().then(r=>{if(r.ok){state=r.data;paint();}});});paint();
}
