import {t as l10n} from "./i18n.mjs";
// Move existing controls without replacing their handlers or saved settings.
export function organizeAIOptions(panel){
 const root=panel.querySelector('#aiOptionsSection');if(!root||root.dataset.organized)return;
 root.dataset.organized='true';
 const make=(tag,cls,text)=>{const el=document.createElement(tag);el.className=cls;if(text)el.textContent=text;return el;};
 const nodes=new Map([...panel.querySelectorAll('[id]')].map(el=>[el.id,el]));
 const take=id=>nodes.get(id);
 const heading=make('div','ai-settings-heading');heading.append(root.querySelector('h3'));
 const actions=make('div','ai-settings-toolbar');actions.append(take('aiOpenAnalysis'),take('aiOptionsRefresh'),take('aiSetupGuide'));heading.append(actions);
 take('aiOptionsRefresh').textContent=l10n("ui.deb94acf38da");take('aiSetupGuide').textContent=l10n("ui.a7193220ac43");
 const providers=make('div','ai-provider-grid');
 const group=label=>providers.append(make('h4','ai-connection-group',label));
 function stateBadge(key){const state=make('span','ai-state',l10n("ui.69cb720e9077"));state.id='ai'+key+'Summary';state.setAttribute('role','status');return state;}
 function card(name,icon,key){
  const el=make('section','ai-connection-card ai-provider-card');el.dataset.provider=key;
  const h=make('h4',''),img=document.createElement('img');img.src='./assets/ai/'+icon+'.svg';img.alt='';h.append(img,name);
  const head=make('div','ai-provider-heading');head.append(h,stateBadge(key));el.append(head);providers.append(el);return el;
 }
 function body(card,caption,button){const row=make('div','ai-provider-main');caption.classList.add('ai-provider-caption');row.append(caption,button);card.append(row);}
 function disclosure(label,...nodes){const d=make('details','ai-provider-details');d.append(make('summary','',label),...nodes.filter(Boolean));return d;}
 // 4.0.0: default AI engine for the AI tab, the symbol-search AI rows, the screener and help chats (settings.aiEngine).
 const engineRow=make('div','ai-default-engine');const engineLabel=make('label','',l10n('ai.defaultEngine'));const engineSel=document.createElement('select');engineSel.id='aiDefaultEngine';
 for(const [id,name] of [['opencode','OpenCode'],['claude','Claude'],['codex','Codex (ChatGPT)'],['grok','Grok API'],['grok-cli','Grok CLI']])engineSel.add(new Option(name,id));
 engineLabel.htmlFor='aiDefaultEngine';engineRow.append(engineLabel,engineSel,make('span','hint',l10n('ai.defaultEngine.hint')));
 let current='';try{current=localStorage.getItem('desktop.ai.engine')||'';}catch{}engineSel.value=current||'opencode';
 void window.tossDesk?.aiStatus?.().then(r=>{const e=r?.ok?r.data?.settings?.aiEngine:'';if(e)engineSel.value=e;}).catch(()=>{});
 window.addEventListener('ai:status',e=>{const v=e.detail?.settings?.aiEngine;if(v&&document.activeElement!==engineSel)engineSel.value=v;});
 engineSel.onchange=async()=>{const value=engineSel.value;try{localStorage.setItem('desktop.ai.engine',value);localStorage.removeItem('desktop.ai.searchEngine');localStorage.removeItem('desktop.screener.aiEngine');}catch{}
  try{const r=await window.tossDesk.aiSaveSettings({aiEngine:value});if(!r?.ok)throw Error(r?.error?.message||'');}catch(e){const out=take('aiOptionsResult');if(out)out.textContent=e.message;}
  try{await window.aiPanel?.refreshStatus?.();}catch{}};
 providers.append(engineRow);
 group(l10n('ai.connectionCli'));
 const codex=card('Codex','openai','Codex');
 const model=make('span','');model.id='aiCodexModelSummary';model.textContent=l10n("ui.00ada0623a73");body(codex,model,take('aiCodexRegister'));
 const diagnostics=make('div','ai-diagnostic-actions');diagnostics.append(take('aiConnectionProbe'));
 codex.append(disclosure(l10n("ui.b777d5a62066"),root.querySelector('.ai-options-status'),take('aiModelSource'),take('aiConnectionMethod'),diagnostics));
 const claude=card('Claude Code','anthropic','Claude');body(claude,take('aiClaudeConnection'),take('aiClaudeRegister'));
 const opencode=card('OpenCode · Muse Spark','opencode','OpenCode');body(opencode,take('aiOpenCodeConnection'),take('aiOpenCodeRegister'));
 opencode.append(disclosure(l10n("ui.558a7a5dc395"),take('aiMuseFreeState')));
 const grokCli=card('Grok CLI','xai','GrokCli');
 grokCli.append(make('p','ai-provider-caption',l10n('ai.grokCli.caption')),disclosure(l10n('ai.grokCli.details'),make('p','',l10n('ai.grokCli.help'))));
 // API keys are rarely used: keep them folded below the account connections.
 const grokOriginal=root.querySelector('.grok-connection');
 const api=make('details','ai-api-connection'),apiSummary=make('summary','');
 apiSummary.append(make('span','ai-api-label',l10n('ai.connectionApi')),make('span','ai-api-name','Grok API'),stateBadge('Grok'));
 const apiBody=make('div','ai-api-body');apiBody.append(...[take('aiGrokState'),grokOriginal.querySelector('.row'),grokOriginal.querySelector('p.hint:last-child')].filter(Boolean));
 api.append(apiSummary,apiBody);
 const help=make('details','ai-connection-help');help.append(make('summary','',l10n("ui.0a8867eee4d8")));
 for(const node of [...root.children])if(node.tagName==='P'&&node.id!=='aiOptionsResult')help.append(node);
 const pay=take('aiTradingSettings'),orderSection=pay;
 const orderGrid=make('div','ai-order-grid'),permissions=make('div','ai-order-permissions'),limits=make('div','ai-order-limits');
 permissions.append(make('h5','',l10n("ui.47a006cf2cb4")),take('aiTradingEnabled').closest('label'),take('aiLiveOrders').closest('label'),take('aiTradingMode'));
 const limitFields=make('div','ai-limit-fields');limitFields.append(take('aiMaxKRW').closest('.op-row'),take('aiMaxUSD').closest('.op-row'));
 limitFields.querySelector('[for=aiMaxKRW]').textContent=l10n("ui.5383d259fca2");limitFields.querySelector('[for=aiMaxUSD]').textContent=l10n("ui.38c21dc91803");
 limits.append(make('h5','',l10n("ui.b1516c82a689")),limitFields,take('aiSaveLimits'));orderGrid.append(permissions,limits);
 const orderHelp=disclosure(l10n("ui.1e24b45196f7"),pay.querySelector('p.hint:not([id])'));
 const foot=make('div','ai-order-footer');foot.append(make('span','',l10n("ui.5200dfdda3b7")),orderHelp);
 orderSection.className='ai-order-settings';orderSection.open=true;
 orderSection.replaceChildren(make('summary','',l10n("ui.2c5bdafa541b")),orderGrid,foot);
 const result=take('aiOptionsResult');
 root.replaceChildren(heading,providers,orderSection,api,help,result);
}
