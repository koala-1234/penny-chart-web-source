import {t as l10n} from "./i18n.mjs";
// User settings of the 자리 판정 engine: score weights per preset, rule thresholds, grade cut-offs. Stored in localStorage, read by the badge and by get_setup.
import {PRESETS,DEFAULT_THRESHOLDS,DEFAULT_GRADES,MAX_EXTRAS} from './setup-engine.mjs';
import {validate as validateFormula} from './formula.mjs';
const KEY='desk.setupConfig.v1';
// Ready-made extra items (each is a Penny-formula condition; score = share of the last N bars that satisfy it). Users can also write their own.
const f=(k)=>({field:k}),ind=(ind,period,extra={})=>({ind,period,...extra});
export const EXTRA_CATALOG=[
 {key:'ma-stack',name:l10n("ui.7843200e4c7c"),lookback:1,desc:l10n("ui.db9727fea4ab"),formula:{op:'and',args:[{op:'>',left:ind('ema',20),right:ind('ema',50)},{op:'>',left:ind('ema',50),right:ind('sma',200)}]}},
 {key:'above-ema20',name:l10n("ui.5dc94481abb8"),lookback:10,desc:l10n("ui.ac5fe87b99cd"),formula:{op:'>',left:f('close'),right:ind('ema',20)}},
 {key:'near-high',name:l10n("ui.173f3d6829a2"),lookback:1,desc:l10n("ui.cb6b356a07df"),formula:{op:'>=',left:f('close'),right:{math:'*',left:ind('highest',250,{of:f('high')}),right:.95}}},
 {key:'new-high-20',name:l10n("ui.9c2b7107724d"),lookback:5,desc:l10n("ui.8cf24c0d0b6c"),formula:{op:'>',left:f('close'),right:ind('highest',20,{of:f('high'),back:1})}},
 {key:'rsi-above-50',name:l10n("ui.eae8b78cefa0"),lookback:5,desc:l10n("ui.d6401eb40e9a"),formula:{op:'>',left:ind('rsi',14),right:50}},
 {key:'vol-surge',name:l10n("ui.09c38db83b4b"),lookback:3,desc:l10n("ui.eb47e43a84aa"),formula:{op:'>',left:f('volume'),right:{math:'*',left:{fn:'avg',of:f('volume'),bars:20},right:1.5}}},
 {key:'macd-up',name:l10n("ui.bf343b795df7"),lookback:3,desc:l10n("ui.45f180902d84"),formula:{op:'>',left:ind('macd',12,{fast:12,slow:26,signal:9}),right:ind('macdSignal',9,{fast:12,slow:26,signal:9})}},
 {key:'squeeze',name:l10n("ui.7f2ab5439dcb"),lookback:1,desc:l10n("ui.ae3c65717547"),formula:{op:'<',left:ind('atr',10),right:{math:'*',left:ind('atr',50),right:.8}}},
 {key:'bb-upper',name:l10n("ui.d8865435ec86"),lookback:3,desc:l10n("ui.d4b46b46dee9"),formula:{op:'>',left:f('close'),right:ind('bbUpper',20,{mult:2})}},
 {key:'above-200',name:l10n("ui.002eeba02b87"),lookback:1,desc:l10n("ui.1c065501a808"),formula:{op:'>',left:f('close'),right:ind('sma',200)}}
];
export const COMPONENTS=[
 ['trend',l10n("ui.15a7742a7a6a"),l10n("ui.24d51c6bd7f8")],
 ['mtf',l10n("ui.84695fa49996"),l10n("ui.db9884ebef87")],
 ['momentum',l10n("ui.e88570470e7b"),l10n("ui.6877215f1e5c")],
 ['volume',l10n("ui.bb90bb9c9ccd"),l10n("ui.fd92c76c21e4")],
 ['structure',l10n("ui.090a643c3c09"),l10n("ui.b63c8da141c0")],
 ['volatility',l10n("ui.dd3bbdd8cfc0"),l10n("ui.3e7e073a11ce")],
 ['stage',l10n('setup.comp.stage'),l10n('setup.comp.stageDesc')]   // 3.2.87: Penny Stage Score (stage-score.mjs)
];
// [key, label, unit, min, max, step, description]
export const THRESHOLD_FIELDS=[
 ['lookback',l10n("ui.bd0443379aaf"),l10n("ui.a51cafec60eb"),10,120,5,l10n("ui.1ec08da6bfa0")],
 ['volBreak',l10n("ui.891514a96983"),l10n("ui.61569786dba5"),1,3,.1,l10n("ui.4863045e717d")],
 ['rsiHot',l10n("ui.59a98e2dd5d5"),'',60,95,1,l10n("ui.ea45b8d3b53a")],
 ['stretchHot',l10n("ui.d9aa7e7f2966"),l10n("ui.61569786dba5"),1.5,6,.1,l10n("ui.61867e709b98")],
 ['pullbackTouch',l10n("ui.f5602a3a64b2"),'%',.3,3,.1,l10n("ui.74712a9aad60")],
 ['pullbackRsiLow',l10n("ui.c8d64dd5ff86"),'',25,50,1,l10n("ui.9df3a449caef")],
 ['pullbackRsiHigh',l10n("ui.b2066c14c163"),'',50,75,1,l10n("ui.d77fb410d6e4")],
 ['nearHigh',l10n("ui.93b1486cc47d"),'%',1,10,.5,l10n("ui.c70db9db11d5")],
 ['contraction',l10n("ui.ed995aa33cf3"),'',.5,1,.05,l10n("ui.ee33151af503")],
 ['vcpContraction',l10n("ui.d18afbb2b1f1"),'',.3,.9,.05,l10n("ui.9fe15f77a906")],
 ['breakdownBars',l10n("ui.5f49bfb79a32"),l10n("ui.a51cafec60eb"),1,6,1,l10n("ui.408f604b67c5")]
];
const clampNum=(v,lo,hi,fallback)=>{const n=Number(v);return Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):fallback;};
export function defaults(){return {preset:'elite',weights:{},extras:[],thresholds:{...DEFAULT_THRESHOLDS},grades:[...DEFAULT_GRADES]};}
export function cleanExtras(list){
 const out=[],seen=new Set();
 for(const x of Array.isArray(list)?list:[]){if(out.length>=MAX_EXTRAS)break;
  if(!x||typeof x!=='object'||!/^x[a-z0-9]{1,12}$/.test(String(x.id))||seen.has(x.id))continue;
  const name=String(x.name||'').trim().slice(0,24);if(!name)continue;
  let ok=false;try{ok=validateFormula(x.formula,'bool').length===0;}catch{}if(!ok)continue;
  seen.add(x.id);out.push({id:x.id,name,lookback:Math.round(clampNum(x.lookback,1,20,1)),formula:JSON.parse(JSON.stringify(x.formula))});}
 return out;
}
export function sanitize(c){
 const d=defaults(),out={preset:PRESETS[c?.preset]?c.preset:d.preset,weights:{},extras:cleanExtras(c?.extras),thresholds:{...d.thresholds},grades:[...d.grades]};
 for(const [id,p] of Object.entries(PRESETS)){const w=c?.weights?.[id];if(w&&typeof w==='object'){const keys=[...Object.keys(p.weights),...out.extras.map(x=>x.id)];out.weights[id]=Object.fromEntries(keys.map(k=>[k,Math.round(clampNum(w[k],0,100,p.weights[k]??0))]));}}
 for(const [key,,,lo,hi] of THRESHOLD_FIELDS)out.thresholds[key]=clampNum(c?.thresholds?.[key],lo,hi,d.thresholds[key]);
 if(out.thresholds.pullbackRsiLow>=out.thresholds.pullbackRsiHigh){out.thresholds.pullbackRsiLow=d.thresholds.pullbackRsiLow;out.thresholds.pullbackRsiHigh=d.thresholds.pullbackRsiHigh;}
 if(Array.isArray(c?.grades)&&c.grades.length===4){const g=c.grades.map(Number);if(g.every(Number.isFinite)&&g[0]>g[1]&&g[1]>g[2]&&g[2]>g[3]&&g[3]>0&&g[0]<=100)out.grades=g.map(Math.round);}
 return out;
}
export function load(){try{return sanitize(JSON.parse(localStorage.getItem(KEY)||'null'));}catch{return defaults();}}
export function save(cfg){const c=sanitize(cfg);try{localStorage.setItem(KEY,JSON.stringify(c));}catch{}document.dispatchEvent(new CustomEvent('setup:config',{detail:c}));return c;}
export const weightsOf=(cfg,preset=cfg.preset)=>({...PRESETS[preset].weights,...Object.fromEntries((cfg.extras||[]).map(x=>[x.id,0])),...(cfg.weights[preset]||{})});
// what the engine needs
export const engineOptions=(cfg,preset=cfg.preset)=>({preset,weights:weightsOf(cfg,preset),thresholds:cfg.thresholds,grades:cfg.grades,extras:cfg.extras||[]});
export const newExtraId=cfg=>{let id;do{id='x'+Math.random().toString(36).slice(2,8);}while((cfg.extras||[]).some(x=>x.id===id));return id;};
