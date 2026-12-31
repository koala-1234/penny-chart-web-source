import {t as l10n} from "./i18n.mjs";
// One-shot AI tasks behind the symbol search box and the floating AI button:
//   search - "반도체 대형주" → the AI checks candidates and sends them with show_symbols → listed as "AI가 찾은 종목"
//   screen - "거래량 터진 나스닥100" → the AI writes a formula, checks it and calls run_screener → the screener runs it
// Each task is its own run on the AI tab's engine (or desktop.ai.searchEngine when set), so the AI tab conversation
// is not touched. Results arrive as window events 'ai:symbols' / 'ai:screener' from the tool handlers.
const ENGINE_KEY='desktop.ai.engine',SEARCH_ENGINE_KEY='desktop.ai.searchEngine';
const ENGINE_NAMES={codex:'Codex',claude:'Claude',opencode:l10n("ui.792f29b079ee"),grok:'Grok'};
const PROMPTS={
 search:q=>[l10n("ui.c396a4078c09"),
  l10n("ui.263af947be1c"),
  l10n("ui.a6de126b8bdb"),
  l10n("ui.15b15291c060")+q].join('\n\n'),
 screen:q=>[l10n("ui.08d9b6b48787"),
  l10n("ui.548fb5eb15f1"),
  l10n("ui.a6b1d69c98dd"),
  l10n("ui.72e747d275c1"),
 l10n("ui.f2d2a6fea6c5"),
  l10n("ui.55e67fffd62e")+q].join('\n\n')
};
// 4.0.0: the default engine is the one set in Options · AI (also the AI tab's); Grok CLI has no tools, so tasks use OpenCode then.
export const taskEngine=()=>{let e='';try{e=localStorage.getItem(SEARCH_ENGINE_KEY)||localStorage.getItem(ENGINE_KEY)||'';}catch{}return ['codex','claude','opencode','grok'].includes(e)?e:'opencode';};
export const engineName=id=>ENGINE_NAMES[id]||id;
// onEvent({type:'status'|'text'|'error'|'done'|..., text, raw}) for this run only. Returns {runId, engine, cancel}.
// also used by the screener sub-tab (an iframe) through window.aiTasks
export function runAiTask(kind,text,onEvent,{engine:engineOverride,model,context}={}){
 if(!PROMPTS[kind])throw Error(l10n("ui.a8da6da17383"));
 const runId=crypto.randomUUID(),engine=['codex','claude','opencode','grok'].includes(engineOverride)?engineOverride:taskEngine();let raw='',finished=false;
 const finish=()=>{if(finished)return;finished=true;off?.();};
 const off=window.tossDesk.onAiEvent(ev=>{if(ev.runId!==runId)return;if(ev.type==='text')raw+=ev.text;onEvent({...ev,raw});if(ev.type==='done')finish();});
 window.tossDesk.aiRun({engine,runId,prompt:(context?l10n("ui.9308a0715f71")+String(context).slice(0,6000)+'\n\n':'')+PROMPTS[kind](text),...(model?{model}:{})}).then(r=>{if(!r.ok){onEvent({type:'error',text:r.error.message,raw});onEvent({type:'done',text:'',raw});finish();}});
 return {runId,engine,cancel:()=>{void window.tossDesk.aiCancel({runId});}};
}

window.aiTasks={run:runAiTask,engine:taskEngine};
// AI 스크리닝 typed in the screener window: run here, forward the progress to that window
let screenRun=null;
window.screenerAiRun=(text,opts={})=>{screenRun?.cancel();screenRun=runAiTask('screen',text,ev=>window.tossDesk.screenerAiForward?.({type:ev.type,text:ev.text,raw:String(ev.raw||'').slice(-4000)}),opts);return true;};
// 중지 in the screener chat
window.screenerAiStop=()=>{const run=screenRun;screenRun=null;run?.cancel();return !!run;};
