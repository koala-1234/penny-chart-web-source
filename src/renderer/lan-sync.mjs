import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
// Options > 동기화: one button (QR / 6-digit number / the phone's number), one status line, one kill switch.
// Same module also drives the status pill in the title bar: green = both devices reachable and synced a moment ago, yellow = linked but the phone is off / closed / not synced yet, grey = not linked.
// The phone is the main device (it registers on the relay and manages connections); this PC is the sub and can only connect, report, and erase through the kill switch.
const bridge=window.tossDesk,esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const style=document.createElement('style');style.textContent=`
.syncpill{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;margin:0 6px;border-radius:13px;border:1px solid #353535;background:#1a1a1a;color:#adadad;font-size:11.5px;font-weight:600;white-space:nowrap;cursor:pointer;-webkit-app-region:no-drag}
.syncpill.ok{color:#9be3c4}.syncpill.warn{color:#f6d37a}
.sdot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#848484;flex:none}
.syncpill.ok .sdot,.syncbox.ok .sdot{background:#2ebd85;box-shadow:0 0 6px #2ebd8599}.syncpill.warn .sdot,.syncbox.warn .sdot{background:#f0b429;box-shadow:0 0 6px #f0b42999}
#optionsDialog .sync-devs{display:grid;gap:6px;margin-bottom:6px}#optionsDialog .sync-dev{display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:8px;background:#101010;border:1px solid #303030;font-size:12.5px;color:#dedede}#optionsDialog .sync-dev__kind{min-width:44px;color:#9a9a9a;font-size:11.5px}#optionsDialog .sync-dev__tag{padding:1px 7px;border-radius:9px;border:1px solid #444;font-size:11px;color:#bdbdbd}#optionsDialog .sync-dev__tag.main{border-color:#8a7440;color:#e6c77a}#optionsDialog .sync-dev__tag.wait{border-color:#7a6420;color:#f0b429}
#optionsDialog .syncbox{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:9px;background:#101010;border:1px solid #353535;font-size:13px;line-height:1.45;color:#dedede;margin-bottom:10px}
#optionsDialog .sync-pair{display:grid;grid-template-columns:230px minmax(0,1fr);column-gap:18px;margin-top:12px;align-items:start}
#optionsDialog .sync-qr{box-sizing:border-box;width:230px;height:230px;border-radius:10px;background:#101010;border:1px solid #353535;display:grid;place-items:center}
#optionsDialog .sync-qr img{width:100%;height:100%;object-fit:contain;display:block;border-radius:8px}
#optionsDialog .sync-big{font-size:34px;letter-spacing:9px;font-weight:700;color:#f0f0f0;font-variant-numeric:tabular-nums;margin:4px 0 6px}
#optionsDialog .sync-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
#optionsDialog .sync-row input{width:150px;font-size:16px;letter-spacing:4px;text-align:center}
#optionsDialog button.kill{background:#4a1f26;border-color:#8a3a45;color:#ffd6db}
#optionsDialog .sync-log{max-height:260px;overflow:auto;font-size:12px;border:1px solid #2e2e2e;border-radius:7px;background:#101010}
#optionsDialog .sync-empty{color:#8b8b8b;padding:8px;font-size:12px}
`;document.head.append(style);
const stamp=t=>{if(!t)return '';const d=new Date(t),hm=d.toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit',hour12:false});return d.toDateString()===new Date().toDateString()?hm:(d.getMonth()+1)+'/'+d.getDate()+' '+hm;};
const ms=t=>{t=Number(t)||0;return t&&t<1e11?t*1000:t;};
const when=t=>{const d=new Date(t);return d.toLocaleTimeString(uiLocale(),{hour12:false})+' '+(d.getMonth()+1)+'/'+d.getDate();};
const FRESH=10*60000;

function mood(s,r){
 if(!s||!s.linked)return {cls:'off',pill:l10n("ui.a9be38fe8894"),text:l10n("ui.3b9c82bcff09")};
 const phone=((r&&r.devices)||[]).find(d=>d.kind==='mobile'&&d.status==='active'),seen=Math.max(Number(s.lastSeen)||0,ms(phone&&phone.last_seen)),sync=Number(s.lastSync)||0;
 const name=s.phoneName||l10n("menus.babfac33abc6");
 if(sync&&Date.now()-seen<FRESH)return {cls:'ok',pill:stamp(sync),text:name+l10n("menus.81137d0c9faa")+stamp(sync)};
 return {cls:'warn',pill:l10n("menus.27b0c45039c4")+stamp(sync),text:name+l10n("menus.12c823318b42")+(sync?l10n("menus.2ccc158c6ae4")+stamp(sync):l10n("menus.46c3d40ebb50"))};
}
let last={s:null,r:null};
async function pull(){
 const [a,b]=await Promise.all([bridge.lanSyncStatus(),bridge.relayState()]);
 last={s:a.ok?a.data:null,r:b.ok?b.data:null};
 const m=mood(last.s,last.r),account=!last.s?.linked&&window.pennyAccountSync?.pill?.(),p=account||m,pill=document.querySelector('#syncPill');
 if(pill){pill.className='syncpill '+p.cls;const t=pill.querySelector('#syncPillText');if(t)t.textContent=p.pill.trim();pill.title=l10n("menus.63090ac5af45")+p.text;}
 return m;
}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#syncPill'))window.pennyMobileSync?.open();});
setInterval(()=>{void pull();},5000);void pull();

function build(panel){
 panel.innerHTML=`
 <section class="op-sec" style="display:block"><h3>${l10n("ui.e7665a58ae16")}</h3>
  <div class="syncbox off" id="syncBox"><i class="sdot"></i><span id="syncText">${l10n("ui.33c1f78f448b")}</span></div>
  <div class="sync-row"><button type="button" id="syncGo">${l10n("ui.e7665a58ae16")}</button><button type="button" id="syncUnlink">${l10n("ui.eb58837ff6ec")}</button></div>
  <div class="sync-row"><span class="hint">${l10n("ui.107ba68ff8fd")}</span><input id="ownerCodeInput" type="text" inputmode="numeric" maxlength="6" placeholder="000000" aria-label="${l10n("ui.36f6375d3688")}"><button type="button" id="ownerJoin">${l10n("ui.e4e9cfc3aa76")}</button></div>
  <div class="sync-pair" id="syncPair" hidden>
   <div class="sync-qr" id="syncQr"></div>
   <div>
    <div class="hint">${l10n("ui.c9f4d9209be9")}</div>
    <div class="sync-big" id="syncCode"></div>
    <div class="hint" id="syncCount"></div>
   </div>
  </div>
  <p class="hint">${l10n("ui.f30656bcf778")}</p>
 </section>
 <section class="op-sec" style="display:block"><h3>${l10n("sync.keyqr.title")}</h3>
  <p class="hint">${l10n("sync.keyqr.hint")}</p>
  <div class="sync-row"><button type="button" id="keyQrGo">${l10n("sync.keyqr.show")}</button></div>
  <div class="sync-pair" id="keyQrBox" hidden><div class="sync-qr" id="keyQr"></div><div class="hint" id="keyQrText"></div></div>
 </section>
 <section class="op-sec" style="display:block"><h3>${l10n("ui.1d420bdd239c")}</h3>
  <p class="hint">${l10n("ui.08df72a893f2")}</p>
  <div class="sync-row"><button type="button" class="kill" id="killGo">${l10n("ui.34f107988b6e")}</button></div>
  <div class="hint" id="killResult"></div>
 </section>
 <section class="op-sec" style="display:block"><h3>${l10n("sync.dev.title")}</h3>
  <div class="sync-devs" id="syncDevs"></div>
  <p class="hint" id="syncDevHint">${l10n("sync.dev.hint")}</p>
 </section>
 <section class="op-sec" style="display:block"><details><summary>${l10n("ui.ae946cd5a46f")}</summary><div class="sync-log" id="relayLog"></div><div class="sync-row"><button type="button" id="relayTest">${l10n("ui.ebc46c2e01ac")}</button><button type="button" id="relayLogClear">${l10n("ui.87aed85504c1")}</button></div><div class="hint" id="relayMsg"></div></details></section>`;
 const $=s=>panel.querySelector(s);let expires=0,lastLog='',note='';
 const hidePair=()=>{expires=0;$('#syncPair').hidden=true;$('#syncQr').innerHTML='';$('#syncCode').textContent='';};
 async function refresh(){
  const m=await pull(),s=last.s;paintDevs();
  const box=$('#syncBox');box.className='syncbox '+m.cls;$('#syncText').textContent=(note?note+' · ':'')+m.text;
  const linked=!!(s&&s.linked);for(const id of ['#syncGo','#ownerCodeInput','#ownerJoin'])$(id).disabled=linked;$('#syncUnlink').disabled=!linked;$('#syncGo').textContent=linked?l10n("ui.ca3372f3bce7"):l10n("ui.e7665a58ae16");
  if(s&&s.linked&&expires)hidePair();
  if(expires){const left=Math.ceil((expires-Date.now())/1000);if(left<=0)hidePair();else $('#syncCount').textContent=left+l10n("menus.d8a3ec7b000b");}
 }
 // 3.2.87: one PC + one phone. One line: the linked phone (joined by itself after the LAN pairing; no group number, no approval).
 let lastDevs='';
 function paintDevs(){
  // 3.2.100: every device of the group (up to 2 phones and the other PCs); the main phone is the one that manages them
  const r=last.r,devs=((r&&r.devices)||[]).filter(d=>d.status==='active'&&d.id!==(r&&r.deviceId)).sort((a,b)=>(b.is_main?1:0)-(a.is_main?1:0)||(a.kind==='mobile'?0:1)-(b.kind==='mobile'?0:1)),sig=JSON.stringify([r&&r.registered,r&&r.status,devs.map(d=>[d.id,d.name,d.is_main])]);if(sig===lastDevs)return;lastDevs=sig;
  $('#syncDevs').innerHTML=!r||!r.registered?esc(l10n("sync.dev.none")):r.status!=='active'?esc(l10n("sync.dev.pending")):devs.length?devs.map(d=>`<div class="sync-dev"><span class="sync-dev__kind">${esc(d.kind==='mobile'?l10n("sync.dev.mobile"):'PC')}</span><b>${esc(d.name||d.id.slice(0,8))}</b><span class="hint"> · ${esc(d.is_main?l10n("sync.dev.main"):l10n("sync.dev.linked"))}</span></div>`).join(''):esc(l10n("sync.dev.none"));
 }
 async function paintLog(){
  const r=await bridge.relayLog();if(!r.ok)return;const rows=r.data,sig=rows.length+':'+(rows[0]?.t||0);if(sig===lastLog)return;lastLog=sig;
  $('#relayLog').innerHTML=rows.length?rows.map(x=>`<details class="log-row"><summary>${esc(when(x.t))} · ${esc(x.method)} ${esc(x.path)} · ${x.error?esc(String(x.error).slice(0,40)):esc(x.status)} · ${x.sentBytes||0}B</summary>${x.plain?`<p class="hint"><b>${l10n("ui.8ba13a849559")}</b> ${esc(x.plain)}</p>`:''}<p class="hint"><b>${l10n("ui.3565180c2c36")}</b></p><pre style="white-space:pre-wrap;word-break:break-all;max-height:160px;overflow:auto">${esc(x.body||l10n("ui.04917bcf89f4"))}</pre><p class="hint"><b>${l10n("ui.ffcd476eac2d")}</b> ${esc(x.status)}</p><pre style="white-space:pre-wrap;word-break:break-all;max-height:120px;overflow:auto">${esc(x.response||'')}</pre></details>`).join(''):`<div class="sync-empty">${l10n("ui.43d2cf8acef8")}</div>`;
 }
 $('#syncGo').onclick=async()=>{
  await pull();
  if(last.s&&last.s.linked)return;
  const r=await bridge.lanSyncPair();if(!r.ok){$('#syncText').textContent=r.error.message;return;}
  expires=r.data.expires;$('#syncQr').innerHTML=`<img alt="${l10n("ui.e648c687d843")}">`;$('#syncQr img').src=r.data.qr;$('#syncCode').textContent=r.data.shortCode;$('#syncPair').hidden=false;note='';await refresh();
 };
 let keyQrTimer=0;
 const hideKeyQr=()=>{clearInterval(keyQrTimer);keyQrTimer=0;$('#keyQrBox').hidden=true;$('#keyQr').innerHTML='';$('#keyQrGo').textContent=l10n("sync.keyqr.show");};
 $('#keyQrGo').onclick=async()=>{
  if(keyQrTimer){hideKeyQr();return;}
  if(!confirm(l10n("sync.keyqr.confirm")))return;
  const r=await bridge.lanSyncKeysQr();if(!r.ok){$('#keyQrText').textContent=r.error.message;$('#keyQrBox').hidden=false;$('#keyQr').innerHTML='';return;}
  $('#keyQr').innerHTML='<img alt="QR">';$('#keyQr img').src=r.data.qr;$('#keyQrBox').hidden=false;$('#keyQrGo').textContent=l10n("sync.keyqr.hide");
  const paint=()=>{const left=Math.ceil((r.data.expires-Date.now())/1000);if(left<=0||!panel.isConnected){hideKeyQr();return;}$('#keyQrText').textContent=l10n("sync.keyqr.ready",{p0:r.data.count,p1:left});};
  paint();keyQrTimer=setInterval(paint,1000);
 };
 $('#ownerCodeInput').oninput=e=>{e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,6);};
 $('#ownerJoin').onclick=async()=>{const code=$('#ownerCodeInput').value.trim();if(!/^[0-9]{6}$/.test(code)){$('#syncText').textContent=l10n("ui.915e50b89c0a");return;}$('#ownerJoin').disabled=true;$('#syncText').textContent=l10n("ui.88c50ca4b522");try{const r=await bridge.lanSyncJoinOwner({code});note=r.ok?l10n("menus.83e62bedf09e"):r.error.message;if(r.ok){$('#ownerCodeInput').value='';hidePair();}}finally{$('#ownerJoin').disabled=false;}await refresh();};
 $('#syncUnlink').onclick=async()=>{if(!confirm(l10n("ui.984937c344e6")))return;const r=await bridge.lanSyncUnlink();note=r.ok?l10n("menus.97adec60f462"):r.error.message;hidePair();await refresh();};
 $('#killGo').onclick=async()=>{
  if(!confirm(l10n("ui.671327c7af37")))return;
  $('#killGo').disabled=true;$('#killResult').textContent=l10n("ui.7478c0a9af99");
  try{const r=await bridge.lanSyncKill();if(!r.ok){$('#killResult').textContent=l10n("menus.afd4b75e3cb5")+r.error.message;return;}
   const w=r.data.wipe||{};$('#killResult').textContent=w.sent?l10n("menus.c05760d3b89f"):l10n("menus.be1393bf5498")+(w.reason||l10n("ui.5e9f6b8027f2"))+l10n("menus.29e65753095b");
   hidePair();await refresh();await paintLog();}
  finally{$('#killGo').disabled=false;}
 };
 $('#relayTest').onclick=async()=>{const r=await bridge.relayTest();$('#relayMsg').textContent=r.ok?(r.data.error?l10n("menus.8c7db7e963b9")+r.data.error:l10n("menus.957863274363")):r.error.message;await paintLog();};
 $('#relayLogClear').onclick=async()=>{await bridge.relayLogClear();lastLog='';await paintLog();};
 const tick=()=>{if(!panel.isConnected||panel.hidden||panel.closest('.options-tab-panel')?.hidden)return;void refresh();void paintLog();};
 setInterval(tick,2000);document.addEventListener('options:tab',e=>{if(e.detail==='sync')tick();});tick();
}
// The options window builds its tab panels once; mount as soon as the 동기화 panel exists.
let tries=0;const mount=()=>{const panel=document.querySelector('#options-sync');if(panel&&!panel.dataset.ready){panel.dataset.ready='1';build(panel);return;}if(!panel&&tries++<100)setTimeout(mount,200);};
mount();
window.pennyMobileSync={open:()=>window.optionsTabs?.open('sync')};
