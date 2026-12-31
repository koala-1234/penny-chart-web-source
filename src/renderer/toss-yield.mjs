// 4.0.11 (user): Toss keeps one token per key, shared by this PC and the phone. When the phone takes it, the host yields
// (stream state 'yielded': no new token, realtime stopped) instead of taking it straight back. The next real click, key or
// wheel in this window takes it back (stream:reclaim); moving the mouse alone does not.
import {bridge} from './toss-feed.mjs';
import {t as l10n} from './i18n.mjs';
let yielded=false,last=0,el=null;
const show=on=>{
 if(on&&!el){el=document.createElement('div');el.className='toss-yield';el.setAttribute('role','status');document.body.append(el);}
 if(el){el.hidden=!on;el.textContent=l10n('toss.yieldedBanner');el.title=l10n('toss.yieldedHint');}
};
export function tossYieldState(state){yielded=state==='yielded';show(yielded);}
const take=e=>{
 if(!yielded||!e.isTrusted)return;const now=Date.now();if(now-last<3000)return;last=now;
 if(el)el.textContent=l10n('toss.reclaiming');
 Promise.resolve(bridge?.reclaimToss?.()).catch(()=>{});
};
for(const type of ['pointerdown','keydown','wheel'])addEventListener(type,take,{capture:true,passive:true});
Promise.resolve(bridge?.getStreamState?.()).then(s=>tossYieldState(s?.state)).catch(()=>{});
