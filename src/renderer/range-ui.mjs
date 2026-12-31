import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
// "구간 자료 받기" in the past-data dialog: symbols + period + 1m/30m, downloaded and pinned by range-download.cjs.
const $=s=>document.querySelector(s);
const call=async(m,...a)=>{const r=await window.tossDesk[m](...a);if(!r?.ok)throw Error(r?.error?.message||l10n("ui.dc9ab089e542"));return r.data;};
const LABEL={running:l10n("ui.afe668a460fe"),stopping:l10n("ui.d096404d5413"),complete:l10n("ui.8d8680373c2b"),partial:l10n("ui.3f5175719b4a"),stopped:l10n("ui.3ff47fc6732d"),error:l10n("ui.3efa8afd60b4"),idle:''};
export function initRangeDownload(){
 if(!$('#rangeStart')||!window.tossDesk.historyRangeStart)return;
 const today=new Date().toISOString().slice(0,10);$('#rangeTo').value=today;$('#rangeFrom').value=new Date(Date.now()-365*86400000).toISOString().slice(0,10);
 let timer=null;
 const paint=s=>{const running=['running','stopping'].includes(s.status);$('#rangeStart').disabled=running;$('#rangeCancel').hidden=!running;
  if(s.status==='idle'){$('#rangeStatus').textContent='';return;}
  $('#rangeStatus').textContent=(LABEL[s.status]||s.status)+' · '+s.done+'/'+s.total+l10n("en103.lead.symbolsSuffix")+(s.symbol?' · '+s.symbol:'')+l10n("ui.b03e2250e7ba")+Number(s.rows||0).toLocaleString(uiLocale())+l10n("ui.11600c9ada77")+(s.message?' · '+s.message:'')+(s.errors?.length?l10n("ui.9db401630f8d")+s.errors.map(e=>e.symbol+' '+e.message).join(' / '):'');
  if(running&&!timer)timer=setInterval(()=>void call('historyRangeStatus').then(paint).catch(()=>{}),1500);
  if(!running&&timer){clearInterval(timer);timer=null;}};
 $('#rangeStart').onclick=async()=>{try{paint(await call('historyRangeStart',{symbols:$('#rangeSymbols').value,from:$('#rangeFrom').value,to:$('#rangeTo').value,interval:$('#rangeInterval').value}));}catch(e){$('#rangeStatus').textContent=e.message;}};
 $('#rangeCancel').onclick=async()=>{try{paint(await call('historyRangeCancel'));}catch(e){$('#rangeStatus').textContent=e.message;}};
 document.addEventListener('options:tab',e=>{if(e.detail==='data')void call('historyRangeStatus').then(paint).catch(()=>{});});
 void call('historyRangeStatus').then(paint).catch(()=>{});
}
