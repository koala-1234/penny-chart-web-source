import {t as l10n} from "./i18n.mjs";
import {pinBoxes} from './pin-boxes.mjs';
const $=id=>document.getElementById(id),api=window.tossDesk,r=await api.securityState();let setup=r.data.initialPin,first='';const en=r.data.language==='en';
const T=en?{enter:'Enter your 4-digit PIN.',set:'Choose a 4-digit PIN to open the app.',again:'Enter it once more to confirm.',title:setup?'Set a startup PIN':'Penny Chart locked',skip:'Continue without a PIN',recover:'Erase API keys and reset PIN',opening:'Unlocking…',diff:'The two PINs differ. Start again.'}:{enter:l10n("ui.767d0f2111cf"),set:l10n("ui.e2f7f41ef3b5"),again:l10n("ui.fe175d2f6974"),title:setup?l10n("ui.b39633bd7ddf"):l10n("ui.406ae68b6c09"),skip:l10n("ui.c84340ebd77b"),recover:l10n("ui.4c4012955e42"),opening:l10n("ui.7808568f119a"),diff:l10n("ui.0ae9610669cb")};
document.documentElement.lang=en?'en':'ko';$('title').textContent=T.title;$('message').textContent=setup?T.set:T.enter;$('cancelSetup').textContent=T.skip;$('recover').textContent=T.recover;
// every 4th digit goes straight through: unlock, or (first run) set + confirm
const box=pinBoxes({id:'pin',label:en?'4-digit PIN':l10n("ui.39af51a1d4d4"),onComplete:async pin=>{
 if(setup){
  if(!first){first=pin;box.clear();$('message').textContent=T.again;box.focus();return;}
  if(pin!==first){first='';$('message').textContent=T.set;$('result').textContent=T.diff;box.fail();return;}
  const res=await api.securityConfigure({pin:first,confirmPin:pin,startup:true});
  if(res.ok){box.ok();$('result').textContent=T.opening;}else{first='';$('message').textContent=T.set;$('result').textContent=res.error.message;box.fail();}
  return;}
 const res=await api.securityUnlock({pin});
 if(res.ok){box.ok();$('result').textContent=T.opening;}else{$('result').textContent=res.error.message;box.fail();}}});
$('boxes').append(box.el);box.focus();document.addEventListener('click',e=>{if(!e.target.closest('button'))box.focus();});
if(setup)$('cancelSetup').hidden=false;$('recover').hidden=setup||!r.data.wipeOnFailure;
$('cancelSetup').onclick=()=>api.securityConfigure({startup:false});
$('recover').onclick=()=>{if(confirm(en?'Erase all saved API keys and restart?':l10n("ui.c563498b9545")))api.securityRecover();};
