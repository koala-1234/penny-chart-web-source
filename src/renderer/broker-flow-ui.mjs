import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
import {call,bridge} from './toss-feed.mjs';
export function initBrokerFlow(){
 const host=document.querySelector('#symbolDetails');if(!host)return;
 const panel=document.createElement('details');panel.id='brokerFlowPanel';panel.innerHTML=`<summary>${l10n("ui.45fc6bd27d83")}</summary><div class="row"><select id="bfMode" aria-label="${l10n("ui.de8aac22eb25")}"><option value="daily">${l10n("ui.1c80f050cc79")}</option><option value="intraday">${l10n("ui.5f93421a4ce6")}</option></select><button id="bfRefresh" type="button">${l10n("ui.deb94acf38da")}</button></div><p id="bfStatus" role="status"></p><dl class="sd-grid"><dt>${l10n("ui.7a040b64bd4e")}</dt><dd id="bfIndividual">—</dd><dt>${l10n("ui.5bd804b76b11")}</dt><dd id="bfForeign">—</dd><dt>${l10n("ui.6cdebd3bd929")}</dt><dd id="bfInstitution">—</dd><dt>${l10n("ui.14bf7f79283b")}</dt><dd id="bfProgram">—</dd></dl><p id="bfNote" class="hint"></p>`;
 host.append(panel);const $=id=>panel.querySelector('#'+id);let identity='',generation=0,busy=false,lastFetch=0,currentProvider='',currentSymbol='';const programs=new Map();
 const fmt=n=>n===null||n===undefined?'—':(n>0?'+':'')+Number(n).toLocaleString(uiLocale())+l10n("ui.aab5127b4966");
 const selection=()=>({provider:document.querySelector('#mode')?.value,symbol:window.grid?.active()?.widget?.symbol()});
 const clear=()=>{for(const id of ['bfIndividual','bfForeign','bfInstitution','bfProgram'])$(id).textContent='—';$('bfNote').textContent='';};
 const paintProgram=()=>{const r=programs.get(currentProvider+'|'+currentSymbol);$('bfProgram').textContent=r?fmt(r.program)+' · '+r.venue+' '+r.time.slice(0,2)+':'+r.time.slice(2,4)+':'+r.time.slice(4):'—';};
 async function refresh(force=false){
  if(!panel.open||document.hidden)return;const {provider,symbol}=selection(),supported=['kis','kiwoom','ls','meritz','daishin'].includes(provider)&&/^\d[0-9A-Z]{5}$/.test(symbol||'');
  const key=provider+'|'+symbol+'|'+$('bfMode').value;if(key!==identity){identity=key;generation++;busy=false;lastFetch=0;currentProvider=provider;currentSymbol=symbol;clear();}
  $('bfMode').disabled=provider!=='kis';if(!supported){$('bfStatus').textContent=l10n("ui.2f9c1b46fb06");return;}paintProgram();if(busy||!force&&Date.now()-lastFetch<60000)return;
  const g=generation;busy=true;lastFetch=Date.now();$('bfRefresh').disabled=true;$('bfStatus').textContent=l10n("ui.20d8f48212e6");
  try{const r=await call('getBrokerFlow',{provider,symbol,mode:provider==='kis'?$('bfMode').value:'daily'});if(g!==generation)return;const row=r.latest;for(const [field,id]of [['individual','bfIndividual'],['foreign','bfForeign'],['institution','bfInstitution']])$(id).textContent=fmt(row?.[field]);$('bfStatus').textContent=row?symbol+' · '+row.date+' · '+r.venue+' · '+(row.estimated?l10n("ui.0fd29b598389"):l10n("ui.ddc9dcde523c")):l10n("ui.f4d473ec5981");$('bfNote').textContent=r.note+l10n("menus.cbc3e621cfd2")+new Date(r.receivedAt).toLocaleTimeString(uiLocale());}
  catch(e){if(g===generation){clear();paintProgram();$('bfStatus').textContent=e.message;}}
  finally{if(g===generation){busy=false;$('bfRefresh').disabled=false;}}
 }
 panel.addEventListener('toggle',()=>void refresh());$('bfMode').onchange=()=>void refresh(true);$('bfRefresh').onclick=()=>void refresh(true);
 bridge.onStream?.(event=>{if(event.type!=='flow')return;const r=event.data,key=event.provider+'|'+r.symbol;programs.set(key,r);while(programs.size>40)programs.delete(programs.keys().next().value);if(panel.open&&event.provider===currentProvider&&r.symbol===currentSymbol)paintProgram();});
 setInterval(()=>void refresh(),1500);
}
