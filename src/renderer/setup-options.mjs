import {t as l10n} from "./i18n.mjs";
// Options > 자리 판정: every number behind the score / grade / state is visible here and can be changed.
//   1) score weights (100-point budget per preset: + / - buttons, the rest is "남음")  2) rule thresholds  3) grade cut-offs  4) the full written method
import {PRESETS,DEFAULT_THRESHOLDS,DEFAULT_GRADES,MAX_EXTRAS} from './setup-engine.mjs';
import {load,save,defaults,COMPONENTS,THRESHOLD_FIELDS,weightsOf,sanitize,EXTRA_CATALOG,newExtraId} from './setup-config.mjs';
import {validate as validateFormula,describe as describeFormula} from './formula.mjs';
const say=f=>{try{return describeFormula(f);}catch{return l10n("menus.db618328bfd5");}};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const sum=w=>Object.values(w).reduce((a,b)=>a+b,0);
export function methodText(cfg){
 const T=cfg.thresholds,[S,A,B,C]=cfg.grades;
 return [
  l10n("ui.3e98eeb1ec62"),
  l10n("ui.ee4d935c91ce"),
  l10n("ui.141877d2ae05"),
  l10n("ui.44694ee0d7a5"),
  l10n("ui.219dc1b15e7c"),
  l10n("ui.0bc193b3cdbf"),
  l10n("ui.4a5e71af2c3b"),
  ...(cfg.extras||[]).map(x=>l10n("ui.a8bcab45407c")+x.name+': '+say(x.formula)+(x.lookback>1?l10n("ui.e0b37e9be74e")+x.lookback+l10n("ui.d1ab88622a96"):l10n("ui.9d33a856672f"))),
  l10n("ui.b44070269503"),
  l10n("ui.a1b7a7882126")+S+l10n("ui.9f9a09591c49")+A+' · B '+B+' · C '+C+l10n("ui.3e6a44632549"),
  l10n("ui.26fb5f42f421"),
  l10n("ui.aed01e34e38c")+T.breakdownBars+l10n("ui.2d1a37739851"),
  l10n("ui.1ebdf438887f")+T.lookback+l10n("ui.4286af90fd26")+T.volBreak+l10n("ui.18c164a60f2f"),
  l10n("ui.fa23df1a4300")+T.rsiHot+l10n("ui.333fbb7a6eaf")+T.stretchHot+l10n("ui.4bd73b507d12"),
  l10n("ui.f2d0db82defa")+T.pullbackTouch+l10n("ui.4cd6bbed44c2")+T.pullbackRsiLow+'~'+T.pullbackRsiHigh,
  l10n("ui.ffffc7412d9b")+T.nearHigh+l10n("ui.c41f6637134c")+T.contraction+l10n("ui.c2467f65b75b")+T.vcpContraction+l10n("ui.31fbb44d1178"),
  l10n("ui.d9a50fbc4b02"),
  l10n("ui.b852a78523de")+T.lookback+l10n("ui.22d7abed1f2f"),
  l10n("ui.daceb709a7e5"),
  l10n("ui.5dcfceec9a39"),
  l10n("ui.5e855c9b8f80")
 ].join('\n');
}
export function initSetupOptions(panel){
 let cfg=load();
 const status=el('p','hint');status.setAttribute('role','status');
 const commit=()=>{cfg=save(cfg);preview();};
 // live line: what the current chart gives with these settings
 const previewLine=el('p','setup-preview');
 function preview(){setTimeout(()=>{window.setupBadge?.refresh?.();const r=window.setupBadge?.last;previewLine.textContent=r?.ok?l10n("menus.17f762d33d21")+(r.grade||'-')+' · '+r.score+l10n("menus.13b99d486a74")+r.state:r?r.reason||'':l10n("menus.9eb52d8d2ddb");},350);}
 const sec1=el('section','op-sec setup-score-card'),h1=el('h3',null,l10n("ui.80d2a7bc8f8e"));
 const intro=el('p','hint',l10n("ui.2e6c6315a3c3"));
 const sel=el('select');sel.setAttribute('aria-label',l10n("ui.f4d25d281a4a"));for(const [k,v] of Object.entries(PRESETS))sel.add(new Option(v.name,k));sel.value=cfg.preset;
 const budget=el('div','setup-budget'),rows=el('div','setup-weights'),tools=el('div','row setup-tools');
 function paintWeights(){
  const w=weightsOf(cfg),used=sum(w);budget.setAttribute('role','status');budget.setAttribute('aria-live','polite');budget.innerHTML=`<div class="budget-stat"><span>${l10n("ui.7f3ba385e9db")}</span><strong>`+used+`</strong><small>${l10n("ui.fc00bee2dad4")}</small></div><div class="budget-stat budget-left"><span>${l10n("ui.734b3a3ab912")}</span><strong>`+(100-used)+`</strong><small>${l10n("ui.d3ce2d28427e")}</small></div><progress max="100" value="`+used+`" aria-label="${l10n("ui.19bf2462cab2")}"></progress>`;budget.dataset.over=String(used>100);rows.replaceChildren();
  const items=[...COMPONENTS.map(([key,label,desc])=>({key,label,desc})),...(cfg.extras||[]).map(x=>({key:x.id,label:x.name,desc:l10n("menus.7187b911f995")+say(x.formula)+(x.lookback>1?l10n("menus.395a1145400d")+x.lookback+l10n("menus.a31d9cbed693"):''),custom:x}))];
  for(const {key,label,desc,custom} of items){
   const row=el('div','setup-weight-row'+(custom?' has-del':'')),name=el('div','sw-name');name.append(el('b',null,label),el('small',null,desc));
   const minus=el('button',null,'−');minus.type='button';minus.setAttribute('aria-label',label+l10n("menus.964515ab87dc"));minus.disabled=w[key]<=0;
   const val=el('input');val.type='number';val.min=0;val.max=100;val.value=w[key];val.setAttribute('aria-label',label+l10n("menus.398b740d2a12"));
   const plus=el('button',null,'+');plus.type='button';plus.setAttribute('aria-label',label+l10n("menus.b7c1fb7d2b21"));plus.disabled=used>=100||w[key]>=100;
   const set=n=>{const cur=weightsOf(cfg),room=100-(sum(cur)-cur[key]);cur[key]=Math.max(0,Math.min(room,Math.round(n)));cfg.weights[cfg.preset]=cur;commit();paintWeights();};
   minus.onclick=e=>set(w[key]-(e.shiftKey?1:5));plus.onclick=e=>set(w[key]+(e.shiftKey?1:5));val.onchange=()=>set(Number(val.value)||0);
   row.append(name,minus,val,plus);
   if(custom){const del=el('button','sw-del','×');del.type='button';del.title=l10n("ui.5c0b501a8252");del.setAttribute('aria-label',label+l10n("menus.221e6b710677"));del.onclick=()=>{cfg.extras=cfg.extras.filter(x=>x.id!==key);commit();paintWeights();paintMethod();};row.append(del);}
   rows.append(row);}
 }
 sel.onchange=()=>{cfg.preset=sel.value;commit();paintWeights();};
 const btn=(text,fn,title)=>{const b=el('button',null,text);b.type='button';if(title)b.title=title;b.onclick=fn;return b;};
 tools.append(
  btn(l10n("ui.b0b376e11edd"),()=>{const keys=COMPONENTS.map(c=>c[0]),base=Math.floor(100/keys.length),extra=100-base*keys.length;cfg.weights[cfg.preset]=Object.fromEntries(keys.map((k,i)=>[k,base+(i<extra?1:0)]));commit();paintWeights();},l10n("menus.d28b2d3f2658")),
  btn(l10n("ui.d2023cf4d7d2"),()=>{const w=weightsOf(cfg),total=sum(w)||1,keys=COMPONENTS.map(c=>c[0]),out=Object.fromEntries(keys.map(k=>[k,Math.floor(w[k]*100/total)]));let left=100-sum(out);for(const k of keys.sort((a,b)=>w[b]-w[a])){if(left<=0)break;out[k]+=1;left-=1;}cfg.weights[cfg.preset]=out;commit();paintWeights();},l10n("menus.d66accd8bddc")),
  btn(l10n("ui.c129df7973b7"),()=>{delete cfg.weights[cfg.preset];commit();paintWeights();})
 );
 const selRow=el('label','op-row',l10n("ui.f4d25d281a4a"));selRow.append(sel);
 const addBox=el('div','setup-add');addBox.hidden=true;
 const addBtn=el('button',null,l10n("ui.5563a0b8e9a0"));addBtn.type='button';addBtn.onclick=()=>{addBox.hidden=!addBox.hidden;if(!addBox.hidden)paintAdd();};
 sec1.append(h1,intro,selRow,budget,rows,tools,addBtn,addBox,previewLine);
 // add items: ready-made catalog or your own Penny-formula condition
 function addItem(name,formula,lookback){if((cfg.extras||[]).length>=MAX_EXTRAS){status.textContent=l10n("menus.39b7882aeb08")+MAX_EXTRAS+l10n("menus.802ed6718f0c");return false;}cfg.extras=[...(cfg.extras||[]),{id:newExtraId(cfg),name,lookback,formula}];cfg=save(cfg);paintWeights();paintMethod();preview();return true;}
 function paintAdd(){
  addBox.replaceChildren();addBox.append(el('p','hint',l10n("menus.910d96bb39ef")+MAX_EXTRAS+l10n("ui.3c593db6dee0")));
  const cat=el('div','setup-catalog');for(const c of EXTRA_CATALOG){const row=el('div','setup-cat-row'),txt=el('div');txt.append(el('b',null,c.name),el('small',null,c.desc));const b=el('button',null,l10n("ui.579429953675"));b.type='button';const have=(cfg.extras||[]).some(x=>x.name===c.name);b.disabled=have;if(have)b.textContent=l10n("ui.75c960b438c6");b.onclick=()=>{if(addItem(c.name,c.formula,c.lookback))paintAdd();};row.append(txt,b);cat.append(row);}addBox.append(cat);
  const mk=el('details','setup-custom'),sum2=el('summary',null,l10n("menus.19cb40f2462a"));mk.append(sum2);
  const nm=el('input');nm.placeholder=l10n("ui.19169dddf063");nm.maxLength=24;nm.setAttribute('aria-label',l10n("menus.178782beacb3"));
  const lb=el('input');lb.type='number';lb.min=1;lb.max=20;lb.value=1;lb.setAttribute('aria-label',l10n("menus.6307758b7d11"));
  const ta=el('textarea');ta.rows=6;ta.spellcheck=false;ta.placeholder='{"op":">","left":{"field":"close"},"right":{"ind":"ema","period":20}}';ta.setAttribute('aria-label',l10n("ui.e389b7b7880c"));
  const msg=el('p','hint');msg.setAttribute('role','status');const go=el('button',null,l10n("menus.449684ed9086"));go.type='button';
  const check=()=>{let f;try{f=JSON.parse(ta.value);}catch{msg.textContent=ta.value.trim()?l10n("ui.b9375aa349dd"):l10n("menus.e4a608b5434d");go.disabled=true;return null;}const errs=validateFormula(f,'bool');if(errs.length){msg.textContent='✗ '+errs[0].path+' '+errs[0].message+(errs[0].allowed?l10n("menus.3169da86ac1d")+errs[0].allowed.join(', ')+')':'');go.disabled=true;return null;}msg.textContent='✓ '+say(f);go.disabled=false;return f;};
  ta.oninput=check;go.disabled=true;
  go.onclick=()=>{const f=check();if(!f)return;if(!nm.value.trim()){msg.textContent=l10n("ui.f1e7766a0ad0");return;}if(addItem(nm.value.trim(),f,Math.max(1,Math.min(20,Math.round(Number(lb.value)||1))))){nm.value='';ta.value='';check();paintAdd();}};
  const r1=el('label','op-row',l10n("ui.9aa18e507125")),r2=el('label','op-row',l10n("menus.0f6e647bba1e"));r1.append(nm);r2.append(lb);
  mk.append(r1,r2,ta,msg,go,el('p','hint',l10n("ui.1ef18e35d81e")));addBox.append(mk);
 }
 // thresholds
 const sec2=el('section','op-sec setup-threshold-card'),h2=el('h3',null,l10n("ui.287500b190e0"));
 sec2.append(h2,el('p','hint',l10n("ui.a153fc9cb713")));
 const grid=el('div','setup-thresholds');
 function paintThresholds(){grid.replaceChildren();for(const [key,label,unit,lo,hi,step,desc] of THRESHOLD_FIELDS){const row=el('label','setup-threshold');const name=el('span',null,label);name.title=desc;const inp=el('input');inp.type='number';inp.min=lo;inp.max=hi;inp.step=step;inp.value=cfg.thresholds[key];inp.setAttribute('aria-label',label);inp.onchange=()=>{cfg.thresholds[key]=Number(inp.value);cfg=sanitize(cfg);commit();paintThresholds();};row.append(name,inp,el('em',null,unit),el('small',null,desc));grid.append(row);}}
 const resetT=btn(l10n("ui.a300352282f3"),()=>{cfg.thresholds={...DEFAULT_THRESHOLDS};commit();paintThresholds();paintMethod();});
 sec2.append(grid,resetT);
 // grades
 const sec3=el('section','op-sec setup-grade-card'),h3=el('h3',null,l10n("ui.9074b6f174ce"));
 const gradeRow=el('div','setup-grades');
 function paintGrades(){gradeRow.replaceChildren();['S','A','B','C'].forEach((g,i)=>{const lab=el('label',null,g+l10n("ui.6bba0ad4c72f"));const inp=el('input');inp.type='number';inp.min=1;inp.max=100;inp.value=cfg.grades[i];inp.setAttribute('aria-label',g+l10n("ui.3a3a42a45798"));inp.onchange=()=>{const next=[...cfg.grades];next[i]=Number(inp.value);const clean=sanitize({...cfg,grades:next});if(clean.grades.join()!==next.map(Math.round).join()){status.textContent=l10n("ui.b5fecf271674");}else status.textContent='';cfg.grades=clean.grades;commit();paintGrades();paintMethod();};lab.append(inp);gradeRow.append(lab);});gradeRow.append(el('span','hint',l10n("ui.0768ca08153e")));}
 sec3.append(h3,gradeRow,btn(l10n("ui.30c9408931a2"),()=>{cfg.grades=[...DEFAULT_GRADES];commit();paintGrades();paintMethod();}),status);
 // full method, always generated from the current numbers
 const sec4=el('section','op-sec setup-method-card'),h4=el('h3',null,l10n("ui.ad80b4ada7d5"));
 const det=el('details'),sum4=el('summary','',l10n("ui.76c5aee36d3d"));const pre=el('pre','setup-method');det.append(sum4,pre);sec4.append(h4,det);
 const paintMethod=()=>{pre.textContent=methodText(cfg);};
 const resetAll=btn(l10n("ui.e15adaa5f34e"),()=>{if(!confirm(l10n("ui.134998504aa4")))return;cfg=defaults();commit();sel.value=cfg.preset;paintWeights();paintThresholds();paintGrades();paintMethod();});
 det.addEventListener('toggle',paintMethod);
 const left=el("div","setup-column"),right=el("div","setup-column");left.append(sec1,sec3);right.append(sec2,sec4);panel.append(left,right,resetAll);paintWeights();paintThresholds();paintGrades();paintMethod();preview();
 document.addEventListener('options:tab',e=>{if(e.detail==='setup'){cfg=load();sel.value=cfg.preset;paintWeights();paintThresholds();paintGrades();paintMethod();preview();}});
 return {get config(){return cfg;}};
}
