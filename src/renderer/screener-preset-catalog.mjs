import {t as l10n} from "./i18n.mjs";
import {TREND_PRESETS} from './minervini-model.mjs';
import {normalizeGroups} from './screener-filter-model.mjs';
const g=(id,name,conditions,logic='and')=>({id,name,logic,conditions:conditions.map(([field,op,value])=>({field,op,value}))});
const config=(name,groups,extra={})=>({mode:'minervini',screenName:name,scope:'US',interval:'1d',conditions:[],formulaText:'',groupJoin:'and',filterGroups:normalizeGroups(groups),...extra});
const preset=(id,name,group,description,groups,extra={})=>({id,name,group,description,config:config(name,groups),...extra});
export const PRESET_CATEGORIES=[['growth','CAN SLIM'],['fundamental',l10n("ui.222234e4ccc3")],['company',l10n("ui.36311f8dfaad")],['relative',l10n("ui.ac81f95094b1")],['technical',l10n("ui.df1aa8f8cee8")],['saved',l10n("ui.72f5bef6b41c")],['reference',l10n("ui.9d416f4d0794")]];
export const SCREEN_PRESETS=[
 preset('canslim',l10n("ui.5d56c85b9724"),'growth',l10n("ui.d28fe6f9aaac"),[
  g('current',l10n("ui.0a0f8178fcf0"),[['epsQGrowth1','>=',25],['salesQGrowth1','>=',25],['epsQ1','>',0]]),
  g('annual',l10n("ui.409ecec4ea62"),[['epsYGrowth1','>=',25],['epsYGrowth2','>=',25],['epsYGrowth3','>=',25],['epsY1','>',0]]),
  g('new',l10n("ui.c1a9bb058791"),[['below52High','>=',-15]]),
  g('supply',l10n("ui.7b33a7ab423b"),[['volumeRatio50','>=',1.4]]),
  g('leader',l10n("ui.62a0c8a9c60e"),[['localRS252','>=',80]])
 ],{note:l10n("ui.24533fba52c4")}),
 preset('earnings-growth',l10n("ui.4af2fcdc5a44"),'fundamental',l10n("ui.16b317bd7d30"),[
  g('growth',l10n("ui.267e933ccb98"),[['epsQGrowth1','>=',25],['salesQGrowth1','>=',25],['epsQ1','>',0]])]),
 preset('eps-sales-30',l10n("ui.3b9153110eb3"),'fundamental',l10n("ui.e7f8b59a6aa4"),[
  g('growth',l10n("ui.3f892a52754e"),[['epsQGrowth1','>',30],['salesQGrowth1','>',30]])]),
 preset('annual-quality',l10n("ui.ed4a254f419f"),'fundamental',l10n("ui.54ce1d33119b"),[
  g('quality',l10n("ui.474b8af05658"),[['epsY3CAGR','>=',25],['returnOnEquity','>=',17],['epsY1','>',0]])]),
 preset('acceleration',l10n("ui.d46570bc7e31"),'fundamental',l10n("ui.d85411d3df0e"),[
  g('acceleration',l10n("ui.7469f0029edf"),[['epsQAcceleration3','=',true],['salesQAcceleration3','=',true],['epsQ1','>',0]])]),
 preset('company-profile',l10n("ui.5d776d3b8fd7"),'company',l10n("ui.55897f55032d"),[
  g('company',l10n("ui.8359dc1b8693"),[['profileMarketCap','>=',1e9],['employees','>=',100],['ipoDate','exists',''],['ceo','exists','']])],{note:l10n("ui.93eb321aabb2")}),
 preset('rs-leaders',l10n("ui.d8a590e3103d"),'relative',l10n("ui.e0a695ea495a"),[
  g('rs',l10n("ui.ac81f95094b1"),[['localRS21','>=',80],['localRS63','>=',80],['localRS252','>=',80]])],{note:l10n("ui.6bcec824ceaf")}),
 preset('rs-benchmark',l10n("ui.b4df05cf6c4a"),'relative',l10n("ui.eb5cf7c46131"),[
  g('benchmark',l10n("ui.988c894a682f"),[['rsVsBenchmark63','>=',10],['rsLineHigh63','=',true]])],{note:l10n("ui.aba124a4efdb")}),
 preset('volume-leaders',l10n("ui.053463a6e385"),'technical',l10n("ui.c3fae077ec62"),[
  g('volume',l10n("ui.345f3c901064"),[['volumeRatio50','>=',1.5],['avgTurnover20','>=',2e7]])]),
 ...TREND_PRESETS.map(p=>({id:p.id,name:p.name,group:'technical',description:p.description,config:{mode:'minervini',screenName:p.name,interval:'1d',conditions:[],formulaText:'',trend:p.trend}})),
 {id:'classic-trend',group:'technical',name:l10n("ui.74f79272c83d"),description:l10n("ui.afbb914412cf"),config:{mode:'classic',screenName:l10n("ui.9629004e479b"),formulaText:'',conditions:[{field:'ema20',op:'>',other:'ema50'},{field:'price',op:'>',other:'ema20'}]}}
];
