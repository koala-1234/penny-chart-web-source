import {t as l10n} from "./i18n.mjs";
export const COMBINATIONS=[
 {id:'toss',name:l10n("ui.fda93a8d0d08"),provider:'toss',note:l10n("ui.bb706e8790f2")},
 {id:'toss-alpaca',name:l10n("ui.0a7b0e58b301"),provider:'toss',alpaca:true,note:l10n("ui.dd70cd2739a3")},
 ...[['kis',l10n("menus.e0d5b0d362bd")],['kiwoom',l10n("menus.44ede0465026")],['ls',l10n("menus.d7b8ca5b1613")],['daishin',l10n("menus.2fa5cc10ab64")],['meritz',l10n("menus.31e3c8ac23f9")]].flatMap(([provider,name])=>[
  {id:provider,name:name+l10n("ui.b07d1b5c5ad0"),provider,note:l10n("ui.72f5d3f0676e")+(provider==='daishin'?l10n("ui.1dfc2159f4c6"):provider==='meritz'?l10n("ui.dfeae57bc57f"):'')},
  {id:provider+'-alpaca',name:name+l10n("ui.10160104ed97"),provider,alpaca:true,note:l10n("ui.432cc50fc56b")+name+l10n("ui.86467edcfa1b")}
 ])
];
// 2.7.9 시세 조합: the dropdowns list only providers that have a saved key. A market with no keyed provider
// falls back to 페니 기본 (Yahoo, delayed) automatically; that fallback is shown as a label, never as a choice.
// 국내 토스 → chart mode "toss" (토스 answers both markets; with an Alpaca key, Alpaca fills US history).
// 국내 other broker / no key → chart mode "free": 국내 from that broker (or Yahoo), 미국 from Alpaca (IEX) or Yahoo.
import {call} from './toss-feed.mjs';
const KR_NAMES={toss:l10n("ui.ec627f968e6d"),kis:l10n("menus.1c96eb6d592c"),kiwoom:l10n("menus.def4ac54ac76"),ls:'LS',meritz:l10n("menus.c9bc1e372272"),daishin:l10n("menus.de4e0eb20f57"),kb:'KB'};
const NONE=l10n("ui.cbc7855a906c"),STORE='penny.quoteMix.v2';
export function keyedChoices({tossOn,brokers,alpacaOn}){
 const kr=[...(tossOn?['toss']:[]),...(brokers?.providers||[]).filter(p=>p.configured&&KR_NAMES[p.id]&&p.id!=='toss').map(p=>p.id)];
 const us=krSel=>[...(alpacaOn?['alpaca']:[]),...(krSel==='toss'?['toss']:[])];
 return {kr,us};
}
export function resolveMix(status,saved={}){
 const c=keyedChoices(status),kr=c.kr.includes(saved.kr)?saved.kr:(c.kr[0]||'penny'),us=c.us(kr).includes(saved.us)?saved.us:(c.us(kr)[0]||'penny');
 return {kr,us,mode:kr==='toss'?'toss':'free',free:{kr:kr==='toss'?'penny':kr,us:us==='alpaca'?'alpaca':'penny'}};
}
const readSaved=()=>{try{return JSON.parse(localStorage.getItem(STORE)||'{}')||{};}catch{return {};}};
export function initCombinations(){
 const bridge=window.tossDesk,anchor=document.querySelector('#cxBroker').closest('section')||document.querySelector('#cxBroker').parentElement;
 // The old "차트 시세" row duplicated this card (it is the same chart-mode switch); keep #mode as the internal state, hide the row.
 document.querySelector('#mode')?.closest('.op-row')?.setAttribute('hidden','');
 const section=document.createElement('section');section.className='cx-card';
 section.innerHTML=`<h3>${l10n("ui.c9a968f8a264")}</h3><div class="row" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><label>${l10n("ui.ba9fa5a2a1b0")} <select id="mixKr"></select></label><label>${l10n("ui.8a9d64bd994a")} <select id="mixUs"></select></label><button type="button" id="mixUse">${l10n("ui.eac9755697b8")}</button><button type="button" id="mixKeys">${l10n("ui.4c9a459c6bb3")}</button></div><p class="hint" id="mixNote"></p>`;
 anchor.before(section);
 const $=s=>section.querySelector(s);let status={tossOn:false,brokers:null,alpacaOn:false},current=resolveMix(status,readSaved());
 const fill=(sel,ids,value,label)=>{sel.replaceChildren();if(!ids.length){const o=new Option(NONE,'penny');o.disabled=true;sel.append(o);sel.value='penny';sel.disabled=true;return;}sel.disabled=false;for(const id of ids)sel.append(new Option(label(id),id));sel.value=value;};
 const paint=()=>{const c=keyedChoices(status);fill($('#mixKr'),c.kr,current.kr,id=>KR_NAMES[id]||id);fill($('#mixUs'),c.us(current.kr),current.us,id=>id==='alpaca'?'Alpaca':l10n("menus.15446e04ade3"));
  const krText=current.kr==='penny'?l10n("ui.1b7117c9ce95"):current.kr==='toss'?l10n("ui.bdb662635dc0"):l10n("ui.389b36044ff3")+(KR_NAMES[current.kr]||current.kr)+' API';
  const usText=current.kr==='toss'?(current.us==='alpaca'?l10n("ui.cf8f450f47f6"):''):current.us==='alpaca'?l10n("ui.d094f5e029fc"):l10n("ui.fee2ec95eab5");
  $('#mixNote').textContent=krText+usText+((current.kr==='penny'||(current.kr!=='toss'&&current.us==='penny'))?l10n("ui.72241f7fca51"):'');};
 const apply=async({switchMode=true}={})=>{localStorage.setItem(STORE,JSON.stringify({kr:current.kr,us:current.us}));if(bridge?.freeMixSet)await bridge.freeMixSet(current.free);paint();
  const m=document.querySelector('#mode');if(!switchMode||!m)return;if(m.value!==current.mode){m.value=current.mode;m.dispatchEvent(new Event('change',{bubbles:true}));}else if(current.mode==='free')m.dispatchEvent(new Event('change',{bubbles:true}));};
 const choose=()=>{current=resolveMix(status,{kr:$('#mixKr').value,us:$('#mixUs').value});void apply();};
 $('#mixKr').onchange=choose;$('#mixUs').onchange=choose;$('#mixUse').onclick=()=>void apply();
 $('#mixKeys').onclick=()=>{const kr=$('#mixKr').value,broker=document.querySelector('#cxBroker');if(kr==='penny'||!broker)return;broker.value=kr;broker.dispatchEvent(new Event('change'));broker.scrollIntoView({block:'center'});};
 // Keyed providers win over the keyless default: when the chart is on 페니 기본/샘플 and a key exists, switch (also migrates
 // settings saved by 2.7.5–2.7.8 with 페니 기본 selected). Explicit broker / crypto chart modes are left alone.
 const auto=async()=>{const prev=current,m=document.querySelector('#mode')?.value,saved=readSaved();if(m==='toss')saved.kr='toss';
  current=resolveMix(status,saved);paint();if(window.desktopWindow?.detached||window.desktopWindow?.panelOnly)return;
  const keyless=m==='free'||m==='sample';const changed=prev.kr!==current.kr||prev.us!==current.us||m!==current.mode;
  if(keyless&&current.mode!==m||m==='free'&&changed)await apply();else if(changed)await apply({switchMode:false});};
 window.pennyMixAuto=async()=>{const [t,b,a]=await Promise.all([call('getSettings'),call('getBrokers'),call('alpacaStatus').catch(()=>null)]);status={tossOn:Boolean(t?.hasClientSecret&&!t.mockMode),brokers:b,alpacaOn:!!a?.configured};await auto();};
 paint();
 return {update(s,t,a){status={tossOn:!!t,brokers:s,alpacaOn:!!a?.configured};void auto().catch(()=>{});}};
}
