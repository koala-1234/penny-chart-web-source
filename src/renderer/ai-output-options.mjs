import {t as l10n} from "./i18n.mjs";
// Options > AI 프리셋 > "AI 그림 출력 방식": pick one of a few ready-made looks. (The long list of numbers was removed; the numbers are
// still the ones in ai-output-config.mjs, each look just sets them together.)
import {loadAiOutput,saveAiOutput,DEFAULT_AI_OUTPUT,sanitizeAiOutput} from './ai-output-config.mjs';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
export const AI_OUTPUT_LOOKS=[
 {id:'default',name:l10n("ui.7f1d8c413d3d"),desc:l10n("ui.ef61507746d4"),cfg:{}},
 {id:'calm',name:l10n("ui.c1daaecfd3b3"),desc:l10n("ui.7ca6ee3f9e98"),cfg:{bubbleTint:.04,bubbleText:'#e5e5e5',dotRadius:2,gapX:10,gapY:12}},
 {id:'vivid',name:l10n("ui.7a8f33464187"),desc:l10n("ui.9c948e8a887c"),cfg:{bubbleTint:.38,bubbleText:'#ffffff',dotRadius:4}},
 {id:'tight',name:l10n("ui.cb13bfc8fe58"),desc:l10n("ui.612e78705caf"),cfg:{dotRadius:2,gapX:6,gapY:8,radii:[34,60,86,112,138,164,190,220,260,300]}},
 {id:'roomy',name:l10n("ui.55e9580cdeef"),desc:l10n("ui.7261aad5cdbb"),cfg:{dotRadius:4,gapX:24,gapY:28,radii:[60,100,140,180,220,260,300,340,400,460]}}
];
const full=look=>sanitizeAiOutput({...DEFAULT_AI_OUTPUT,...look.cfg});
const same=(a,b)=>['bubbleTint','bubbleText','dotRadius','gapX','gapY'].every(k=>a[k]===b[k])&&JSON.stringify(a.radii)===JSON.stringify(b.radii);
export function initAiOutputOptions(panel){
 const sec=el('section','op-sec ai-output');sec.append(el('h3',null,l10n("ui.916066ddd78f")));
 const cards=el('div','ai-look-grid');const status=el('p','hint');status.setAttribute('role','status');
 const paint=()=>{const cur=loadAiOutput();cards.replaceChildren();let any=false;
  for(const look of AI_OUTPUT_LOOKS){const c=full(look),on=same(cur,c);any=any||on;
   const b=el('button','ai-look');b.type='button';b.setAttribute('aria-pressed',String(on));if(on)b.classList.add('selected');
   const sample=el('span','ai-look-sample');sample.style.cssText=`--dot:${c.dotRadius*2+2}px;--bg:color-mix(in srgb,#ffbe55 ${Math.round(c.bubbleTint*100)}%,#222222);--fg:${c.bubbleText}`;sample.append(el('i'),el('b',null,l10n("ui.6064c1d4a87f")));
   b.append(sample,el('strong',null,look.name),el('small',null,look.desc));
   b.onclick=()=>{saveAiOutput(full(look));status.textContent='"'+look.name+l10n("ui.848acab7530a");paint();};
   cards.append(b);}
  if(!any){const custom=el('p','hint',l10n("ui.08133017cdcb"));cards.append(custom);}
 };
 paint();
 sec.append(el('p','hint',l10n("ui.6362824900f9")),cards,status);
 panel.append(sec);
}
