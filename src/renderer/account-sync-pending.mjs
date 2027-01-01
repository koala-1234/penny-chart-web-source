// Options another device changed. Most modules read theirs once, when they start, and save them whole: a value put under a running
// module would be overwritten by its old copy. So a received option waits here and is written before anything reads it
// (index-app-boot.mjs). An option the user changes in the meantime wins: `from` no longer matches and the waiting value is dropped.
const KEY='penny.account.pending.v1';
export const STYLE='style'; // the theme lives in app-preferences.json, not in localStorage
export const pending=()=>{try{const p=JSON.parse(localStorage.getItem(KEY)||'{}');return p&&typeof p==='object'&&!Array.isArray(p)?p:{};}catch{return {};}};
export const setPending=p=>{if(Object.keys(p).length)localStorage.setItem(KEY,JSON.stringify(p));else localStorage.removeItem(KEY);};
export async function applyPending(){
 const wait=pending();if(!Object.keys(wait).length)return;
 const w=await window.tossDesk?.getWindowContext?.().catch(()=>null);if(w?.ok&&(w.data?.detached||w.data?.panelOnly))return; // only the main window, before its modules run
 localStorage.removeItem(KEY);
 for(const [k,{from,to}] of Object.entries(wait)){
  if(k===STYLE){const p=await window.tossDesk?.getAppPreferences?.();if(p?.ok&&p.data.style===from&&['dark','light'].includes(to))await window.tossDesk.saveAppPreferences({style:to});continue;}
  if((localStorage.getItem(k)??null)!==from)continue;if(to===null)localStorage.removeItem(k);else localStorage.setItem(k,to);
 }
}
