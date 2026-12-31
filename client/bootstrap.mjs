// Authentication is resolved before the renderer sees storage. On network error, use a separate guest view.
import * as account from './account-api.mjs';
import {initWorkspace} from './workspace.mjs';
const boot=async()=>{
  let info=null,verified=true;
  try {info=await Promise.race([account.sessionInfo(),new Promise((_,no)=>setTimeout(()=>no(Error('session timeout')),5000))]);}
  catch {verified=false;}
  await initWorkspace(info,verified);
  const s=document.createElement('script');s.src='./web/host.js';
  await new Promise((yes,no)=>{s.onload=yes;s.onerror=()=>no(Error('web host failed'));document.head.append(s);});
  window.pennyWeb.stocks.member(!!window.pennyWorkspace.identity); // resolve the initial stock gate before renderer boot
  await import('../index-app-boot.mjs');
  await import('./account.mjs');
  await import('./commands.mjs');
  void import('./member-sync.mjs').catch(e=>console.warn('member sync',e)); // after account.mjs has settled which saved view is open
};
boot().catch(e=>{
  console.error('workspace startup',e);
  const p=document.createElement('p');p.setAttribute('role','alert');
  p.textContent=/^ko/i.test(navigator.language)?'작업 화면을 안전하게 불러오지 못했습니다. 기존 저장 자료는 지우지 않았습니다. 다른 탭을 닫고 다시 시도해 주세요.':'Your workspace could not be opened safely. Previous data was not erased. Close other tabs and reload to retry.';
  Object.assign(p.style,{position:'fixed',inset:'0',margin:'0',padding:'40px',zIndex:'99999',background:'#161616',color:'#fff'});document.body.append(p);
});
