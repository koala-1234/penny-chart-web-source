import {uiLocale} from './i18n.mjs';
import {t as l10n} from "./i18n.mjs";
const $=s=>document.querySelector(s);
export function initAiOptions(aiPanel){
 let loading=null;const mcpOn={codex:false,claude:false};
 const note=text=>$('#aiOptionsResult').textContent=text;
 function render(data){
  const state=(id,text,tone)=>{const el=$(id);if(el){el.textContent=text;el.dataset.tone=tone;}};
  const codexReady=!!(data.codex&&data.codexAuth?.state==='authenticated'&&data.codexMcp&&data.bridgeMatches);
  state('#aiCodexSummary',codexReady?l10n("ui.ca3372f3bce7"):!data.codex?l10n("ui.c8955be12429"):data.codexAuth?.state==='signedOut'?l10n("ui.1a283db76943"):l10n("ui.c83c9937f3ca"),codexReady?'ready':'idle');
  const claudeReady=!!(data.claude&&data.claudeMcp&&data.claudeAuth?.state==='authenticated');
  state('#aiClaudeSummary',claudeReady?l10n("ui.ca3372f3bce7"):!data.claude?l10n("ui.c8955be12429"):data.claudeAuth?.state==='signedOut'?l10n("ui.1a283db76943"):l10n("ui.c83c9937f3ca"),claudeReady?'ready':'idle');
  state('#aiOpenCodeSummary',data.opencode?l10n("ui.d4bbb3d8e240"):l10n("ui.c8955be12429"),data.opencode?'ready':'idle');
  state('#aiGrokSummary',data.grok.connected?l10n("ui.ca3372f3bce7"):l10n("ui.6bf2650d3288"),data.grok.connected?'ready':'idle');
  const grokCli=data.grokCli?.state||'unknown';
  state('#aiGrokCliSummary',l10n('ai.grokCli.'+grokCli),grokCli==='ready'?'ready':'idle');
  const modelSummary=$('#aiCodexModelSummary');if(modelSummary){modelSummary.textContent=(data.configured.model||l10n("ui.4e1425c5bc5e"))+' · '+(data.configured.reasoning||l10n("ui.53e6cda363ad"));modelSummary.title=modelSummary.textContent;}
  $('#aiCodexInstall').textContent=data.codex?l10n("ui.5dc9829cf918"):l10n("ui.137a329f8895");
  $('#aiCodexLogin').textContent=data.codexAuth?.state==='authenticated'?l10n(/API/.test(data.codexAuth.label||'')?'auth.apiKey':'auth.chatgpt'):data.codexAuth?.state==='signedOut'?l10n('auth.signedOut'):data.codexAuth?.state==='missing'?l10n('auth.codexMissing'):l10n('auth.check');
  $('#aiCodexConnection').textContent=data.codexMcp?(data.bridgeMatches?l10n("ui.19717b25a7cd"):l10n("ui.c11a88d1c5b8")):l10n("ui.363c34c3c5c9");
  $('#aiClaudeConnection').textContent=data.claude?(data.claudeAuth?.state==='authenticated'?l10n('auth.signedIn'):data.claudeAuth?.state==='signedOut'?l10n('auth.signedOut'):l10n('auth.check')):l10n("ui.9bbfe1b32d6f");
  $('#aiCodexRegister').disabled=!data.codex;$('#aiClaudeRegister').disabled=!data.claude;
  // 4.0.9: a registered engine's button takes the registration out again (연결 해제)
  mcpOn.codex=!!data.codexMcp;mcpOn.claude=!!data.claudeMcp;for(const [id,on,name] of [['#aiCodexRegister',mcpOn.codex,'Codex'],['#aiClaudeRegister',mcpOn.claude,'Claude']]){const b=$(id);b.dataset.label??=b.textContent;b.textContent=on?l10n('ai.mcp.disconnect',{name}):b.dataset.label;b.title=on?l10n('ai.mcp.disconnectTitle'):'';}
  renderAccounts(data);
  $('#aiConfiguredModel').textContent=data.configured.model||l10n("ui.0f58b350bded");
  $('#aiConfiguredReasoning').textContent=data.configured.reasoning||l10n("ui.2d6dfe3941d0");
  $('#aiModelSource').textContent=data.configured.modelSource==='app'?l10n("ui.2f6aaab33256"):l10n("ui.381a9b50d950");
  $('#aiOpenCodeConnection').textContent=data.opencode?l10n("ui.03821816d54d")+data.opencodeModels+l10n("ui.11600c9ada77"):l10n("ui.f424251de172");
  $('#aiOpenCodeRegister').disabled=!data.opencode;$('#aiMuseFreeState').textContent=data.museFreeAvailable?l10n("ui.01cd09986ca8"):(!data.opencode?l10n('auth.opencodeMissing'):data.opencodeError)||l10n("ui.847671fd4378");
  $('#aiConnectionMethod').textContent=data.connectionMethod;
  $('#aiGrokState').textContent=data.grok.connected?l10n("ui.6a4bbe289e72"):l10n("ui.a4cf84f538e0");
  $('#aiGrokRemove').disabled=!data.grok.connected;
  $('#aiTradingEnabled').checked=data.settings.aiTradingEnabled;
  $('#aiMaxKRW').value=data.settings.aiMaxKRW;$('#aiMaxUSD').value=data.settings.aiMaxUSD;
 }
 // 4.0.9: up to two accounts per CLI (기본 + 계정 2): e-mail · plan, which one the AI tab runs with, sign-in and the MCP registration
 const planName=p=>p?String(p).charAt(0).toUpperCase()+String(p).slice(1):'';
 function renderAccounts(data){for(const [engine,btnId] of [['claude','#aiClaudeRegister'],['codex','#aiCodexRegister']]){
  const btn=$(btnId),card=btn?.closest('.ai-provider-card'),list=data.accounts?.[engine];if(!card||!Array.isArray(list))continue;
  const installed=engine==='claude'?!!data.claude:!!data.codex;btn.hidden=true;
  let box=card.querySelector('.ai-accounts');if(!box){box=document.createElement('div');box.className='ai-accounts';box.setAttribute('role','list');(card.querySelector('.ai-provider-heading')||card.firstChild).after(box);}
  box.replaceChildren();
  for(const a of list){const row=document.createElement('div');row.className='ai-account'+(a.active?' active':'');row.setAttribute('role','listitem');
   const name=document.createElement('div');name.className='ai-account-name';const title=document.createElement('strong');title.textContent=l10n(a.id==='extra'?'ai.account.second':'ai.account.default');
   const info=document.createElement('span');info.textContent=a.state==='authenticated'?([a.email,planName(a.plan)].filter(Boolean).join(' · ')||l10n('auth.signedIn')):a.state==='signedOut'?l10n('ai.account.signedOut'):a.state==='missing'?l10n('ai.account.missing'):l10n('auth.check');
   if(a.mcp){const tag=document.createElement('em');tag.textContent='MCP';tag.title=l10n('ai.account.mcpOnTag');name.append(title,info,tag);}else name.append(title,info);
   const actions=document.createElement('div');actions.className='ai-account-actions';
   const button=(label,fn,o={})=>{const x=document.createElement('button');x.type='button';x.textContent=label;if(o.title)x.title=o.title;x.disabled=!!o.disabled;if(o.pressed!==undefined)x.setAttribute('aria-pressed',String(o.pressed));x.onclick=async()=>{x.disabled=true;try{await fn();}catch(e){note(e.message);}finally{x.disabled=!!o.disabled;}};actions.append(x);};
   if(list.length>1)button(a.active?l10n('ai.account.inUse'):l10n('ai.account.use'),()=>accountOp({op:'use',engine,account:a.id},l10n('ai.account.used')),{pressed:a.active,disabled:a.active,title:l10n('ai.account.useTitle')});
   if(a.state!=='authenticated')button(l10n('ai.account.login'),()=>accountOp({op:'login',engine,account:a.id},l10n('ai.account.loginOpened')),{disabled:!installed});
   button(a.mcp?l10n('ai.account.mcpOff'):l10n('ai.account.mcpOn'),()=>accountMcp(engine,a),{title:l10n(a.mcp?'ai.mcp.disconnectTitle':'ai.account.mcpOnTitle'),disabled:!installed});
   if(a.id==='extra')button(l10n('ai.account.remove'),async()=>{if(!confirm(l10n('ai.account.removeConfirm')))return;await accountOp({op:'remove',engine,account:'extra'},l10n('ai.account.removed'));});
   row.append(name,actions);box.append(row);}
  if(list.length<2){const add=document.createElement('button');add.type='button';add.className='ai-account-add';add.textContent=l10n('ai.account.add');add.title=l10n('ai.account.addTitle');add.disabled=!installed;
   add.onclick=async()=>{add.disabled=true;try{await accountOp({op:'add',engine},l10n('ai.account.added'));}catch(e){note(e.message);}finally{add.disabled=false;}};box.append(add);}
 }}
 async function accountOp(p,done){const r=await window.tossDesk.aiAccount(p);if(!r.ok)throw Error(r.error.message);await refresh(true);await aiPanel.refreshStatus();note(done);}
 async function accountMcp(engine,a){const name=engine==='codex'?'Codex':'Claude Code';
  if(a.mcp){const r=await window.tossDesk.aiUnregister({engine,account:a.id});if(!r.ok)throw Error(r.error.message);await refresh(true);note(l10n('ai.mcp.disconnected',{name}));return;}
  note(l10n("ui.cce373c29636"));const r=await window.tossDesk.aiRegister({engine,account:a.id});if(!r.ok)throw Error(r.error.message);await refresh(true);await aiPanel.refreshStatus();note(r.data?.login?r.data.output:name+l10n("ui.d7030fc295f9"));}
 async function refresh(force=false){
  if(loading)return loading;
  loading=(async()=>{try{const [r,s]=await Promise.all([window.tossDesk.aiStatus({refresh:force}),window.tossDesk.getSettings()]);if(!r.ok)throw Error(r.error.message);render(r.data);if(s.ok){$('#aiLiveOrders').checked=s.data.liveOrdersEnabled;$('#aiLiveOrders').disabled=s.data.mockMode;$('#aiTradingMode').textContent=s.data.mockMode?l10n("ui.2693ac49214e"):s.data.liveOrdersEnabled?l10n("ui.b03fa0edfe0c"):l10n("ui.3294d4c959cd");}return r.data;}catch(e){note(e.message);}finally{loading=null;}})();return loading;
 }
 const action=(id,fn)=>{$(id).onclick=async()=>{const b=$(id);b.disabled=true;try{await fn();}catch(e){note(e.message);}finally{b.disabled=false;}};};
 for(const engine of ['codex','claude'])action(engine==='codex'?'#aiCodexRegister':'#aiClaudeRegister',async()=>{
  if(mcpOn[engine]){const r=await window.tossDesk.aiUnregister({engine});if(!r.ok)throw Error(r.error.message);await refresh(true);await aiPanel.refreshStatus();note(l10n('ai.mcp.disconnected',{name:engine==='codex'?'Codex':'Claude Code'}));return;}
  note(l10n("ui.cce373c29636"));const r=await window.tossDesk.aiRegister({engine});if(!r.ok)throw Error(r.error.message);
  // 3.3.14: the CLI sign-in window is open; wait for it (up to 5 min), then the card turns "connected" by itself
  if(r.data?.login){note(r.data.output);for(let i=0;i<100;i++){await new Promise(z=>setTimeout(z,3000));const s=await window.tossDesk.aiStatus({refresh:true}).catch(()=>null);if(s?.ok&&s.data?.claudeAuth?.state==='authenticated')break;if(i===99)return;}}
  await refresh(true);await aiPanel.refreshStatus();note((engine==='codex'?'Codex':'Claude Code')+l10n("ui.d7030fc295f9"));
 });
 action('#aiOptionsRefresh',async()=>{await refresh(true);await aiPanel.refreshStatus();});
 action('#aiConnectionProbe',async()=>{note(l10n("ui.1f2c7ce5ac8b"));const r=await window.tossDesk.aiProbe();if(!r.ok)throw Error(r.error.message);$('#aiAppProbe').textContent=l10n("ui.b69f00c8dc83")+r.data.symbol+' '+r.data.interval+' · '+new Date(r.data.at).toLocaleTimeString(uiLocale());note(l10n("ui.6e84fd62ef66"));});
 for(const [id,key] of [['#aiGrokSave',null],['#aiGrokRemove','']])action(id,async()=>{const r=await window.tossDesk.aiGrokSave({key:key??$('#aiGrokKey').value});if(!r.ok)throw Error(r.error.message);$('#aiGrokKey').value='';await refresh();await aiPanel.refreshStatus();note(r.data.connected?l10n("ui.70aa3fb04900"):l10n("ui.2cc95fc1e5b5"));});
 $('#aiTradingEnabled').onchange=async()=>{const b=$('#aiTradingEnabled');b.disabled=true;try{const r=await window.tossDesk.aiSaveSettings({aiTradingEnabled:b.checked});if(!r.ok)throw Error(r.error.message);note(r.data.aiTradingEnabled?l10n("ui.236a77b00a9c"):l10n("ui.1c8079bf6c43"));}catch(e){b.checked=!b.checked;note(e.message);}finally{b.disabled=false;}};
 $('#aiLiveOrders').onchange=async()=>{const b=$('#aiLiveOrders');b.disabled=true;try{const r=await window.tossDesk.saveSettings({liveOrdersEnabled:b.checked});if(!r.ok)throw Error(r.error.message);await refresh();note(r.data.liveOrdersEnabled?l10n("ui.acbf4d118b26"):l10n("ui.624e05a7e3bf"));}catch(e){b.checked=!b.checked;note(e.message);}finally{b.disabled=false;}};
 action('#aiSaveLimits',async()=>{const r=await window.tossDesk.aiSaveSettings({aiMaxKRW:Number($('#aiMaxKRW').value),aiMaxUSD:Number($('#aiMaxUSD').value)});if(!r.ok)throw Error(r.error.message);note(l10n("ui.7a9590d546f5"));});
 window.tossDesk.onAiSettings(s=>{$('#aiTradingEnabled').checked=s.aiTradingEnabled;});
 action('#aiOpenCodeRegister',async()=>{const r=await window.tossDesk.aiRegister({engine:'opencode'});if(!r.ok)throw Error(r.error.message);await refresh(true);note(l10n("ui.a2167e9ba214"));});
 $('#aiOpenAnalysis').onclick=async()=>{$('#optionsDialog').close();await window.desk.selectTab('ai');await aiPanel.refreshStatus();$('#aiInput').focus();};
 $('#aiSetupGuide').onclick=()=>window.tossDesk.aiGuide();
 // 3.2.70: same 키 발급 button as the other key boxes, next to the xAI key field
 {const get=document.createElement('button');get.type='button';get.className='cx-link';get.textContent=l10n('keyOffer.get')+' ↗';get.onclick=()=>void window.tossDesk.openLink({id:'xaiKey'}).then(r=>{if(!r.ok)note(r.error.message);});$('#aiGrokRemove')?.after(get);}
 $('#aiOpenOptions').onclick=()=>void aiPanel.picker.open();
 window.addEventListener('ai:status',e=>render(e.detail));
 new MutationObserver(()=>{if($('#optionsDialog').open)void refresh();}).observe($('#optionsDialog'),{attributes:true,attributeFilter:['open']});
 for(const [id,symbol,exchange] of [['#openUpbitCrypto','KRW-BTC','UPBIT'],['#openBinanceCrypto','BTCUSDT','BINANCE']])$(id).onclick=async()=>{$('#optionsDialog').close();await window.openChartSymbol({symbol,exchange,market:'CRYPTO'});};
 return {refresh};
}
