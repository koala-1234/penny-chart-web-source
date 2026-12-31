// Bookmarks, memos, tags, drawings ... of a member kept in step with the apps (user, 2027-01-01). The rules are the app's own
// account-sync.mjs, unchanged; here it gets the page's session instead of the main process, and a place for its record.
// The record of the last round (`base`) is part of the workspace on purpose: the saved view and what it was agreed on travel
// together, so opening an older saved view never looks like the member had deleted what came later. API keys are never part of it.
import * as api from './account-api.mjs';
import {SYNC} from './snapshot.mjs';
const id=window.pennyWorkspace.identity,uid=id?.uid;
const COINS=new Set(['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','BNBUSDT']);
let on=!!uid,written='';
const answer=fn=>async p=>{try{return {ok:true,data:await fn(p)};}catch(e){if(['not_signed_in','workspace_mismatch'].includes(e?.code)){on=false;return {ok:false,error:{message:'not_signed_in'}};}return {ok:false,error:{message:e?.code||'server'}};}};
const load=()=>{try{const s=JSON.parse(localStorage.getItem(SYNC)||'null');return s?.uid===uid?s:null;}catch{return null;}};
// times alone are not worth another save of the whole view on the server
const core=s=>JSON.stringify(s,(k,v)=>k==='at'||k==='checked'?undefined:v);
const own=window.tossDesk;
// a list nobody has touched yet (the five coins every new view starts with) is not the member's: it is not added to the PC's list
const untouched=w=>!load()?.base?.watch&&w.items.every(i=>COINS.has(i.symbol)&&i.color==='red')&&['북마크','Bookmarks'].includes(w.names?.red);
window.pennySyncBridge={...own,
  getWatchlist:async()=>{const r=await own.getWatchlist();if(!r.ok||!untouched(r.data))return r;const {groupOrder,removedGroups,...w}=r.data;return {ok:true,data:{...w,items:[],names:{}}};},
  accountStatus:answer(()=>({signedIn:on,id:id?.id,uid:on?uid:undefined})),
  accountPull:answer(since=>api.syncPull(uid,since)),accountPush:answer(items=>api.syncPush(uid,items)),
  accountBase:answer(load),
  accountSaveBase:answer(s=>{if(!s||s.uid!==uid)return false;const c=core(s);if(c===written)return true;localStorage.setItem(SYNC,JSON.stringify(s));written=c;return true;}),
  accountLogin:answer(()=>{throw Error();}),accountLogout:answer(()=>({signedIn:false}))};
if(uid){const s=load();if(s)written=core(s);await import('../account-sync.mjs');document.dispatchEvent(new Event('penny:member-sync'));}
