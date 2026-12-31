import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
import {paintConn} from './conn-state.mjs';
// One place for every API key: brokers (Toss first) in a single dropdown, Alpaca below.
// Saved keys are never shown; each entry only says whether a key is stored and working.
import {initCombinations} from './provider-combinations.mjs';
import {call} from './toss-feed.mjs';
const $=s=>document.querySelector(s);
const DONE_KEY='desktop.setup.v1';
export function initConnect(){
 const dialog=$('#connectDialog');const portal=document.createElement('button');portal.id='cxBrokerPortal';portal.type='button';portal.textContent=l10n("ui.336bc8b69db1");portal.hidden=true;$('#cxBrokerGuide').after(portal);const combinations=initCombinations();let brokers=null,toss=null,alpaca=null;
 const badge=(el,on,text)=>{el.textContent=text;el.className='cx-badge '+(on?'on':'off');};
 const note=(id,text,ok)=>{const el=$(id);el.textContent=text||'';el.className='cx-note'+(ok?' ok':text?' err':'');};
 async function load(){
  [toss,brokers,alpaca]=await Promise.all([call('getSettings'),call('getBrokers'),call('alpacaStatus')]);
  const sel=$('#cxBroker'),keep=sel.value||'toss';sel.replaceChildren();
  const opt=(value,label)=>{const o=document.createElement('option');o.value=value;o.textContent=label;sel.append(o);};
  opt('toss',l10n("ui.2652bbefafe8")+(tossOn()?l10n("ui.88d01ef51293"):''));
  for(const p of brokers.providers)opt(p.id,p.name+(p.configured?l10n("ui.839ccdd521b5"):'')+l10n("ui.d2a30eb14856"));
  sel.value=[...sel.options].some(o=>o.value===keep)?keep:'toss';
  renderBroker();renderAlpaca();combinations.update(brokers,tossOn(),alpaca);
 }
 const tossOn=()=>Boolean(toss?.hasClientSecret&&!toss.mockMode);
 function renderBroker(){
  const id=$('#cxBroker').value,isToss=id==='toss',p=brokers?.providers.find(x=>x.id===id),stored=isToss?tossOn():!!p?.configured,active=(brokers?.activeProvider||'toss')===id;
  paintConn($('#cxBrokerBadge'),!stored?'off':active?'active':'idle');
  $('#cxKeyLabel').textContent=isToss?'Client ID':'App Key';$('#cxSecretLabel').textContent=isToss?'Client Secret':'App Secret';
  for(const k of ['#cxKey','#cxSecret']){$(k).value='';$(k).placeholder=stored?l10n("ui.70a324f5d571"):'';}
  $('#cxBrokerExtra').hidden=isToss;const local=id==='daishin';$('#cxKey').closest('label').hidden=local;$('#cxSecret').closest('label').hidden=local;$('#cxPythonLabel').hidden=!local;$('#cxPython').value=p?.bridgePython||'';$('#cxAccountLabel').hidden=id!=='kis';$('#cxAccount').value='';$('#cxAccount').placeholder=p?.hasAccountNumber?l10n("ui.70a324f5d571"):l10n("ui.9548aa66820c");
  if(p){$('#cxDemo').checked=p.demo;$('#cxDemo').disabled=['kb','meritz','daishin'].includes(id);$('#cxVenue').value=['ls','kb','meritz','daishin'].includes(id)?'krx':p.venue;$('#cxVenue').disabled=['ls','kb','meritz','daishin'].includes(id);}
  $('#cxBrokerInfo').textContent=isToss?l10n("ui.df18435782af"):(p?.note||'');
  $('#cxBrokerGuide').textContent=id==='meritz'?l10n("ui.c25da5d601dd"):l10n("menus.fe66ec842e40");portal.hidden=id!=='meritz';if(id==='meritz')$('#cxBrokerInfo').textContent+=l10n("ui.8d1130be3335");
  $('#cxBrokerSave').textContent=stored&&!active?l10n("ui.a6f0bd5602c5"):l10n("ui.0523754d93ba");note('#cxBrokerResult','');
 }
 function renderAlpaca(){
  // 4.0.10: 연결됨 only once bars came in; errors with nothing received = 연결 오류; the key id stays in the badge
  {const a=alpaca,rows=Number(a?.rows)||0,errs=Array.isArray(a?.errors)?a.errors:[];paintConn($('#cxAlpacaBadge'),!a?.configured?'off':rows>0?'on':errs.length?'err':'wait',{extra:a?.configured&&a.keyId?String(a.keyId):'',title:errs.length?String(errs[errs.length-1]?.message||errs[errs.length-1]||''):''});}
  for(const k of ['#cxAlpacaKey','#cxAlpacaSecret']){$(k).value='';$(k).placeholder=alpaca?.configured?l10n("ui.70a324f5d571"):'';}
  /* 3.3.15: the depth follows Settings > Data > chart history retention (2, 5 or 10 years) */
  {const y=alpaca?.depthYears||2,o=$('#cxAlpacaDepth').options[0];if(o){o.value=String(y);o.textContent=y===2?l10n("ui.b4d62e852672"):l10n('hr.alpacaDepth',{y});}}
  $('#cxAlpacaDepth').value=String(alpaca?.depthYears||2);$('#cxAlpacaRemove').hidden=!alpaca?.configured;
  $('#cxAlpacaProgress').textContent=alpaca?.configured&&alpaca.total?l10n("ui.1582641a4cea",{p0:(alpaca.started.toLocaleString(uiLocale())),p1:(alpaca.total.toLocaleString(uiLocale())),p2:(alpaca.rows.toLocaleString(uiLocale())),p3:(l10n("ui.a51cafec60eb"))}):'';note('#cxAlpacaResult','');
 }
 async function saveBroker(){
  const id=$('#cxBroker').value,key=$('#cxKey').value.trim(),secret=$('#cxSecret').value.trim();
  if(id==='toss'){
   if(!key&&!secret&&!tossOn())throw Error(l10n("ui.1f278a2ff4a5"));
   if((key||secret)&&!(key||toss.hasClientId)||(key||secret)&&!(secret||toss.hasClientSecret))throw Error(l10n("ui.d6c0478825d6"));
   note('#cxBrokerResult',l10n("ui.7dd480d5dc23"));const patch={mockMode:false};if(key)patch.clientId=key;if(secret)patch.clientSecret=secret;
   if(key||secret)await call('saveSettings',patch);await call('testConnection',{});
  }else{
   note('#cxBrokerResult',l10n("ui.343fc6f4a281"));
   await call('saveBroker',{provider:id,appKey:key,appSecret:secret,demo:$('#cxDemo').checked,venue:$('#cxVenue').value,...($('#cxAccount').value.trim()&&id==='kis'?{accountNumber:$('#cxAccount').value.trim()}:{}),...(id==='daishin'?{bridgePython:$('#cxPython').value.trim()}:{})});
   const r=await call('testBroker',{provider:id});if(!r.authenticated)throw Error(l10n("ui.526b7a2c42be"));
  }
  $('#cxKey').value='';$('#cxSecret').value='';await call('saveBroker',{activeProvider:id});window.ready=window.selectMode(id);await window.ready;
  await load();$('#cxBroker').value=id;renderBroker();note('#cxBrokerResult',l10n("ui.fe2c27d57706"),true);
 }
 async function saveAlpaca(){
  const keyId=$('#cxAlpacaKey').value.trim(),secret=$('#cxAlpacaSecret').value.trim(),depthYears=Number($('#cxAlpacaDepth').value);
  if(!keyId&&!secret&&!alpaca?.configured)throw Error(l10n("ui.c9aaaf1ef089"));
  note('#cxAlpacaResult',l10n("ui.f5aa260e257e"));await call('alpacaSave',{keyId,secret,depthYears});
  alpaca=await call('alpacaStatus');renderAlpaca();note('#cxAlpacaResult',l10n("ui.77a57587a6b6"),true);
 }
 const busy=(btn,fn,resultId)=>async()=>{btn.disabled=true;try{await fn();}catch(e){note(resultId,e.message);}finally{for(const id of ['#cxKey','#cxSecret','#cxAccount','#cxAlpacaKey','#cxAlpacaSecret'])$(id).value='';btn.disabled=false;}};
 $('#cxBroker').onchange=renderBroker;
 $('#cxBrokerSave').onclick=busy($('#cxBrokerSave'),saveBroker,'#cxBrokerResult');
 $('#cxAlpacaSave').onclick=busy($('#cxAlpacaSave'),saveAlpaca,'#cxAlpacaResult');
 $('#cxAlpacaRemove').onclick=busy($('#cxAlpacaRemove'),async()=>{await call('alpacaRemove');alpaca=await call('alpacaStatus');renderAlpaca();note('#cxAlpacaResult',l10n("ui.e1e709f31f13"),true);},'#cxAlpacaResult');
 $('#cxBrokerGuide').onclick=()=>{const id=$('#cxBroker').value;void(id==='toss'?call('openLink',{id:'toss'}):call('openBrokerPortal',{provider:id,target:'guide'})).catch(e=>note('#cxBrokerResult',e.message));};
 portal.onclick=()=>void call('openBrokerPortal',{provider:$('#cxBroker').value,target:'portal'}).then(()=>note('#cxBrokerResult',l10n("ui.7e04172df978"),true)).catch(e=>note('#cxBrokerResult',e.message));
 $('#cxAlpacaGuide').onclick=()=>void call('openLink',{id:'alpacaSignup'}).catch(e=>note('#cxAlpacaResult',e.message));
 $('#cxClose').onclick=()=>{try{localStorage.setItem(DONE_KEY,'done');}catch{}dialog.close();};
 const open=async()=>{window.optionsTabs.open('connections');try{await load();}catch(e){note('#cxBrokerResult',e.message);}};
 $('#openConnect').onclick=()=>void open();
 // Chart-first startup. Stock keys are entered from Options; public coin data
 // and the offline sample do not need a connection dialog on first launch.
 document.addEventListener('options:tab',e=>{if(e.detail==='connections')void load().catch(e=>note('#cxBrokerResult',e.message));});return {open};
}
