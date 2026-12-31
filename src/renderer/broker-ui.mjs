import {t as l10n} from "./i18n.mjs";
import {call} from './toss-feed.mjs';
const $=id=>document.querySelector(id);
let state,selectChart;
export async function initBrokers({mount,openTossSettings}){
 selectChart=mount;
 const load=async()=>{
  state=await call('getBrokers');const select=$('#brokerProvider'),current=select.value||'kis';select.replaceChildren();
  for(const p of state.providers){const o=document.createElement('option');o.value=p.id;o.textContent=p.name+(p.configured?l10n("ui.3794c2beba40"):'');select.append(o);}select.value=current;renderProfile();
  $('#brokerOthers').replaceChildren();
  for(const p of state.others){const article=document.createElement('article'),h=document.createElement('strong'),status=document.createElement('p'),note=document.createElement('p'),button=document.createElement('button');h.textContent=p.name;status.textContent=p.status;note.textContent=p.note;note.className='hint';button.textContent=l10n("ui.2be7552dc5ad");button.onclick=()=>call('openBrokerPortal',{provider:p.id}).catch(e=>$('#brokerResult').textContent=e.message);article.append(h,status,note,button);$('#brokerOthers').append(article);}
 };
 function renderProfile(){const p=state.providers.find(p=>p.id===$('#brokerProvider').value);$('#brokerAppKey').value='';$('#brokerAppSecret').value='';$('#brokerDemo').checked=p.demo;$('#brokerDemo').disabled=['kb','meritz','daishin'].includes(p.id);$('#brokerVenue').value=['ls','kb','meritz','daishin'].includes(p.id)?'krx':p.venue;$('#brokerVenue').disabled=['ls','kb','meritz','daishin'].includes(p.id);$('#brokerInfo').textContent=p.note+'\n'+p.stream+' · '+(p.configured?l10n("ui.651d0ff360e9"):l10n("ui.61dd29ef526c"))+l10n("ui.a95e49ffcf77");const local=p.id==='daishin';$('#brokerAppKey').closest('label').hidden=local;$('#brokerAppSecret').closest('label').hidden=local;$('#brokerPythonLabel').hidden=!local;$('#brokerPython').value=p.bridgePython||'';$('#brokerResult').textContent='';}
 $('#openBrokers').onclick=async()=>{try{await load();$('#optionsDialog').close();$('#brokerDialog').showModal();}catch(e){$('#status').textContent=e.message;}};
 $('#closeBrokers').onclick=()=>$('#brokerDialog').close();$('#brokerProvider').onchange=renderProfile;
 $('#brokerPortal').onclick=()=>call('openBrokerPortal',{provider:$('#brokerProvider').value});
 $('#tossSettingsLink').onclick=()=>{$('#brokerDialog').close();openTossSettings();};
 $('#brokerForm').onsubmit=async e=>{
  e.preventDefault();const button=$('#brokerConnect');button.disabled=true;
  try{const provider=$('#brokerProvider').value;await call('saveBroker',{provider,appKey:$('#brokerAppKey').value.trim(),appSecret:$('#brokerAppSecret').value.trim(),demo:$('#brokerDemo').checked,venue:$('#brokerVenue').value,...(provider==='daishin'?{bridgePython:$('#brokerPython').value.trim()}:{})});$('#brokerAppKey').value='';$('#brokerAppSecret').value='';$('#brokerResult').textContent=l10n("ui.bb6beb531cef");const result=await call('testBroker',{provider});if(!result.authenticated)throw Error(l10n("ui.526b7a2c42be"));await call('saveBroker',{activeProvider:provider});$('#brokerDialog').close();window.ready=selectChart(provider);await window.ready;}catch(error){$('#brokerResult').textContent=error.message;}finally{button.disabled=false;}
 };
 await load();return state;
}
