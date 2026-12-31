import {t as l10n} from "./i18n.mjs";
// Right-click a symbol (watchlist row, screener result) → "AI로 알아보기": ready-made questions about the company, news,
// earnings, the chart … The question goes to the floating AI in 질문·지시 mode, which shares the AI tab's conversation,
// so follow-up questions in that window keep the context ("그럼 경쟁사는?", "더 자세히").
const RULES=l10n("ui.07fe84d0e4b4");
export const SYMBOL_PRESETS=[
 {id:'profile',label:l10n("ui.c4ab6caab159"),icon:'🏢',ask:s=>l10n("ui.279c65ba5031",{p0:(s)})},
 {id:'news',label:l10n("ui.787f84191683"),icon:'📰',ask:s=>l10n("ui.961524c2aee2",{p0:(s)})},
 {id:'earnings',label:l10n("ui.222234e4ccc3"),icon:'📊',ask:s=>l10n("ui.8c89beedd474",{p0:(s)})},
 {id:'chart',label:l10n("ui.83023f93242e"),icon:'📈',ask:s=>l10n("ui.6df890e42efd",{p0:(s)})},
 {id:'bullbear',label:l10n("ui.0104addb1f8e"),icon:'⚖️',ask:s=>l10n("ui.f4ec7ffde426",{p0:(s)})},
 {id:'peers',label:l10n("ui.8d1fe6d3717a"),icon:'🆚',ask:s=>l10n("ui.478db037bbfe",{p0:(s)})},
 {id:'risk',label:l10n("ui.faa65bae60f1"),icon:'⚠️',ask:s=>l10n("ui.741d1128b476",{p0:(s)})},
 {id:'catalyst',label:l10n("ui.6742ee42a5d6"),icon:'📅',ask:s=>l10n("ui.3fe3fc09f9e6",{p0:(s)})},
 {id:'summary',label:l10n("ui.1a0b21c7a8e7"),icon:'✍️',ask:s=>l10n("ui.4569d4fe850c",{p0:(s)})},
];
const nameOf=(symbol,name)=>name&&name!==symbol?`${name}(${symbol})`:symbol;
// 'tradingAgents' is not a question: it opens the TradingAgents window on this symbol (the screener window goes through the main one)
export function askAboutSymbol(symbol,name,presetId){
 if(presetId==='tradingAgents'){if(!window.aiBar){void window.tossDesk?.screenerSymbolAi?.({symbol,name,preset:presetId});return true;}void window.tossDesk?.openTradingAgents?.({symbol,name:name&&name!==symbol?name:''});return true;}
 const p=SYMBOL_PRESETS.find(x=>x.id===presetId);if(!p)return false;
 if(!window.aiBar){void window.tossDesk?.screenerSymbolAi?.({symbol,name,preset:presetId});return true;}// screener window → main window
 return window.aiBar.ask(p.ask(nameOf(symbol,name))+'\n\n'+RULES,{title:p.icon+' '+p.label+' · '+nameOf(symbol,name)});
}
// free question: opens the AI window with the symbol already written in
export function startQuestion(symbol,name){window.aiBar?.prefill?.(nameOf(symbol,name)+' ');}
let menu=null;
function close(){menu?.remove();menu=null;}
// x/y are viewport coordinates of the main window (an embedded screener passes them translated)
export function openSymbolMenu(x,y,{symbol,name,extra=[]}){
 close();menu=document.createElement('div');menu.className='symbol-ai-menu';menu.setAttribute('role','menu');
 const head=document.createElement('div');head.className='sam-head';head.textContent=l10n("ui.394048aef1c7")+nameOf(symbol,name);menu.append(head);
 for(const p of SYMBOL_PRESETS){const b=document.createElement('button');b.type='button';b.innerHTML='<i></i><span></span>';b.querySelector('i').textContent=p.icon;b.querySelector('span').textContent=p.label;b.onclick=()=>{close();askAboutSymbol(symbol,name,p.id);};menu.append(b);}
 const free=document.createElement('button');free.type='button';free.className='sam-free';free.innerHTML=`<i>💬</i><span>${l10n("ui.f6a98c2805c9")}</span>`;free.onclick=()=>{close();startQuestion(symbol,name);};menu.append(free);
 const agents=document.createElement('button');agents.type='button';agents.dataset.symbolAgents='true';agents.innerHTML='<i>👥</i><span></span>';agents.querySelector('span').textContent=l10n('symbolMenu.tradingAgents');agents.onclick=()=>{close();askAboutSymbol(symbol,name,'tradingAgents');};menu.append(agents);
 if(extra.length){const hr=document.createElement('hr');menu.append(hr);for(const it of extra){const b=document.createElement('button');b.type='button';b.innerHTML='<i></i><span></span>';b.querySelector('i').textContent=it.icon||'';b.querySelector('span').textContent=it.label;b.onclick=()=>{close();it.run();};menu.append(b);}}
 document.body.append(menu);const r=menu.getBoundingClientRect();menu.style.left=Math.max(4,Math.min(x,innerWidth-r.width-4))+'px';menu.style.top=Math.max(4,Math.min(y,innerHeight-r.height-4))+'px';
}
document.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target))close();},true);
addEventListener('keydown',e=>{if(e.key==='Escape')close();});
addEventListener('blur',close);
window.symbolAI={presets:SYMBOL_PRESETS.map(p=>({id:p.id,label:p.label,icon:p.icon})),ask:askAboutSymbol,openMenu:openSymbolMenu,startQuestion};
