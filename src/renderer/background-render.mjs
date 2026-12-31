import {createFrameGate} from './frame-gate.mjs';
const gate=createFrameGate({schedule:cb=>requestAnimationFrame(cb),cancel:id=>cancelAnimationFrame(id),onError:e=>console.error(e)});
let hidden=document.hidden,initialized=false;
function apply(){
 gate.setSleeping(window.lockMinimized||(hidden&&window.appPreferences?.backgroundRenderSleep!==false));
 document.documentElement.classList.toggle('background-render-sleep',gate.sleeping);document.dispatchEvent(new Event('background-render-policy'));
}
// 4.0.0: the host's answer to getRenderVisibility and its window events travel separately, so an answer taken just before the
// window was shown could arrive after the "shown" event and leave the charts asleep (blank) in a visible window. An answer older than
// the last event is dropped, and while asleep the state is asked again: every 2 s, and at once when the user touches the window.
let events=0,asking=false,wakeTimer=null,lastAsk=0;
function update(state){hidden=!state.visible||state.minimized;apply();clearTimeout(wakeTimer);wakeTimer=gate.sleeping?setTimeout(recheck,2000):null;}
async function ask(){const seen=events,r=await window.tossDesk.getRenderVisibility();if(!r.ok)throw Error(r.error.message);if(seen===events)update(r.data);}
async function recheck(){
 if(asking)return;asking=true;lastAsk=Date.now();
 try{await ask();}catch(e){console.warn('render visibility',e?.message);}finally{asking=false;if(gate.sleeping){clearTimeout(wakeTimer);wakeTimer=setTimeout(recheck,2000);}}
}
export async function initBackgroundRendering(){
 if(!initialized){initialized=true;window.tossDesk.onRenderVisibility(state=>{events++;update(state);});
  for(const type of ['pointermove','pointerdown','keydown','focus'])window.addEventListener(type,()=>{if(gate.sleeping&&Date.now()-lastAsk>200)void recheck();},{capture:true,passive:true});}
 await ask();
}
export function refreshBackgroundRendering(){apply();}
window.backgroundRendering={raf:gate.raf,get sleeping(){return gate.sleeping;},get hidden(){return hidden;},onChange:gate.onChange,diagnostics:()=>({...gate.diagnostics(),hidden,enabled:window.appPreferences?.backgroundRenderSleep!==false})};
