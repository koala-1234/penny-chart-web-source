import {t as l10n} from "./i18n.mjs";
// Quick presets in the 간편 조건 style (price / volume / moving averages; the last few also read SEC/FMP filings, US stocks only).
// They are stored as classic chips and converted to a builder group when applied (screener-builder-model.mjs migrateConfig).
const c=(field,op,v)=>typeof v==='string'?{field,op,other:v}:{field,op,value:v};
const liquid=c('avgVolume','>=',100000);
const quick=(id,name,description,conditions)=>({id,name,group:'quick',description,config:{mode:'classic',screenName:name,interval:'1d',logic:'and',formulaText:'',conditions:[...conditions,liquid]}});
const QUICK_CATEGORY={'q-uptrend':l10n("ui.15a7742a7a6a"),'q-pullback':l10n("ui.1dd3f00ef705"),'q-volume':l10n("ui.bb90bb9c9ccd"),'q-bb-break':l10n("ui.e88570470e7b"),'q-momentum':l10n("ui.e88570470e7b"),'q-oversold':l10n("ui.25741b420f15"),'q-growth':l10n("ui.0585c3852e6e"),'q-canslim':l10n("ui.0585c3852e6e"),'q-quality':l10n("ui.0585c3852e6e")};
const quickIn=(cat,id,name,description,conditions)=>({...quick(id,name,description,conditions),cat});
const BASE_PRESETS=[
 quick('q-uptrend',l10n("ui.9629004e479b"),l10n("menus.a44322811abb"),[c('price','>','ema20'),c('ema20','>','ema50')]),
 quick('q-pullback',l10n("menus.0bba2194c24e"),l10n("menus.8206950b0915"),[c('ema20','>','ema50'),c('price','<','ema10'),c('price','>','ema50')]),
 quick('q-volume',l10n("menus.95f2f22537e0"),l10n("menus.65bd5962ac9d"),[c('relativeVolume','>=',2),c('change','>',0)]),
 quick('q-bb-break',l10n("menus.7a7008993f23"),l10n("menus.d22f9032ba4d"),[c('price','>','bbUpper'),c('relativeVolume','>=',1.5)]),
 quick('q-momentum',l10n("menus.dfd4984ca4bc"),l10n("menus.d5eb7f7507e3"),[c('perf20','>=',15),c('rsi','<=',75)]),
 quick('q-oversold',l10n("menus.d3cacd88bf62"),l10n("menus.467b7b883012"),[c('rsi','<=',35),c('change','>',0)]),
 quick('q-growth',l10n("menus.41ec29426f21"),l10n("menus.0b4c8ea05400"),[c('epsQGrowth1','>=',25),c('salesQGrowth1','>=',25),c('price','>','ema50')]),
 quick('q-canslim',l10n("menus.4f0acddffb43"),l10n("menus.312def870e0a"),[c('epsQGrowth1','>=',25),c('epsY3CAGR','>=',25),c('returnOnEquity','>=',17),c('below52High','>=',-15),c('localRS126','>=',80)]),
 quick('q-quality',l10n("menus.b24584abb406"),l10n("menus.ce495f8a4313"),[c('marketCapB','>=',10),c('returnOnEquity','>=',15),c('salesQGrowth1','>=',15),c('price','>','ema20'),c('ema20','>','ema50')])
];
// Added in 2.6.11: names follow the reference list kept in Notion, but the conditions are Penny's own (the list has names only). Each uses fields the classic screener already computes.
const MORE_PRESETS=[
 quickIn(l10n("ui.15a7742a7a6a"),'q-power-trend',l10n("menus.332cdd777882"),l10n("menus.240b75ef81c8"),[c('price','>','ema10'),c('ema10','>','ema20'),c('ema20','>','ema50')]),
 quickIn(l10n("ui.15a7742a7a6a"),'q-stage2',l10n('scr.stage2Preset'),l10n('scr.stage2PresetDesc'),[c('weinsteinStage','=',2)]),
 quickIn(l10n("ui.15a7742a7a6a"),'q-down-trend',l10n("menus.5204ec06129e"),l10n("ui.dea2937914f3"),[c('price','<','ema20'),c('ema20','<','ema50'),c('perf20','<=',-10)]),
 quickIn(l10n("ui.1dd3f00ef705"),'q-pullback50',l10n("menus.0d49dc7ab337"),l10n("menus.600d42f3925a"),[c('ema20','>','ema50'),c('price','<','ema20'),c('price','>=','ema50')]),
 quickIn(l10n("ui.1dd3f00ef705"),'q-tight',l10n("menus.b4f79d5093ec"),l10n("menus.d0ce9e3332c2"),[c('adr','<=',2.5),c('price','>','ema20'),c('ema20','>','ema50'),c('relativeVolume','<=',0.9)]),
 quickIn(l10n("ui.1dd3f00ef705"),'q-dryup',l10n("menus.642ca27f8cad"),l10n("menus.429109c7872a"),[c('relativeVolume','<=',0.6),c('price','>','ema50'),c('ema20','>','ema50')]),
 quickIn(l10n("ui.bb90bb9c9ccd"),'q-hirv',l10n("menus.1797c3a2b61c"),l10n("menus.c784b2e53659"),[c('relativeVolume','>=',2.5),c('avgVolume','>=',200000)]),
 quickIn(l10n("ui.bb90bb9c9ccd"),'q-gap',l10n("menus.5edca3c7fb78"),l10n("menus.6be3e53ebafb"),[c('change','>=',4),c('relativeVolume','>=',2),c('price','>','ema50')]),
 quickIn(l10n("ui.bb90bb9c9ccd"),'q-down-vol',l10n("menus.35d5daef2c00"),l10n("menus.fe6140a88672"),[c('change','<=',-3),c('relativeVolume','>=',2)]),
 quickIn(l10n("ui.e88570470e7b"),'q-pure',l10n("menus.abdf1052d1c2"),l10n("menus.34c813a7fc02"),[c('perf20','>=',20),c('rsi','>=',60),c('price','>','ema20'),c('ema20','>','ema50')]),
 quickIn(l10n("ui.e88570470e7b"),'q-weekly',l10n("menus.7cc6adcedb8a"),l10n("menus.09d5f19e40f2"),[c('perf5','>=',8),c('price','>','ema20')]),
 quickIn(l10n("ui.e88570470e7b"),'q-liquid-leader',l10n("menus.433d426b475e"),l10n("menus.cf51c97154be"),[c('turnover','>=',20000000),c('perf20','>=',10),c('price','>','ema50')]),
 quickIn(l10n("ui.e88570470e7b"),'q-hot',l10n("menus.af10c78f08dc"),l10n("menus.519fd0ecae08"),[c('rsi','>=',80),c('price','>','bbUpper')]),
 quickIn(l10n("ui.dd3bbdd8cfc0"),'q-high-beta',l10n("menus.366e3abf0c83"),l10n("menus.897de2145554"),[c('adr','>=',5),c('turnover','>=',10000000),c('avgVolume','>=',300000)]),
 quickIn(l10n("ui.25741b420f15"),'q-bb-low',l10n("menus.382fbfb01075"),l10n("menus.400162a643a3"),[c('price','<','bbLower'),c('change','>',0)]),
];
// The lists of Home. No liquidity condition on top, and they search the stocks of those lists
const HOME_PRESETS=[['q-setup','Setup','sigSetup'],['q-news','News','sigNews'],['q-news-setup','Both','sigNewsSetup'],['q-short','Short','sigShort'],['q-risk','Risk','sigRisk'],['q-risk-short','RiskBoth','sigRiskShort']].map(([id,key,field])=>{const name=l10n('scr.sig.p'+key);return {id,name,group:'quick',cat:l10n('scr.sig.cat'),description:l10n('scr.sig.p'+key+'Is'),config:{mode:'classic',screenName:name,scope:'signals',interval:'1d',logic:'and',formulaText:'',conditions:[c(field,'=',true)].map(x=>({...x,value:true}))}};});
export const QUICK_PRESETS=[...HOME_PRESETS,...BASE_PRESETS.map(p=>({...p,cat:QUICK_CATEGORY[p.id]||l10n("ui.7f1d8c413d3d")})),...MORE_PRESETS];

