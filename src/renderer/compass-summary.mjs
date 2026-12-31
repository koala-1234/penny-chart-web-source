// Pure summary: all values originate in the existing market calculation and daily bars.
// 3.2.87 (user): written as an explanation in formal Korean (합니다체), one short paragraph per topic,
// instead of a list of numbers. Every sentence is built from values in `result`; a missing value drops its sentence.
import {t as l10n} from './i18n.mjs';
const finite=Number.isFinite;
export function dailyMove(rows=[],asOf){const a=rows.filter(p=>(!asOf||p.date<=asOf)&&finite(p.close)&&p.close>0);const last=a.at(-1),prev=a.at(-2);return last&&prev?{date:last.date,change:100*(last.close/prev.close-1),close:last.close}:null;}
const NAMES={SPY:()=>'S&P500(SPY)',QQQ:()=>l10n('cmpS.nasdaq100'),IWM:()=>l10n('cmpS.russell'),DIA:()=>l10n('cmpS.dow')};
const f1=n=>n.toFixed(1),sg=n=>(n>0?'+':'')+n.toFixed(1);
function indexSentence(x){
 if(!x?.ready||!finite(x.close)||!finite(x.ma50)||!finite(x.ma200))return null;
 const name=NAMES[x.symbol]?.()||x.symbol,a50=x.close>=x.ma50,a200=x.close>=x.ma200;
 const where=l10n(a50&&a200?'cmpS.above2':!a50&&a200?'cmpS.pullback':a50&&!a200?'cmpS.recover':'cmpS.below2');
 const dd=finite(x.drawdown)?l10n('cmpS.dd',{v:f1(x.drawdown)}):'';
 return l10n('cmpS.idx',{name,where,dd});
}
export function summarizeCompass({result={},data={},freshness={},locale='ko'}={}){
 const sections=[],m=result.metrics||{},b=result.breadth||{},rules=result.rules||{},vol=result.volume||{},vx=result.volatility||{};
 const add=(head,parts)=>{const text=parts.filter(Boolean).join(' ');if(text)sections.push({head,text});};
 // 1. conclusion
 if(result.state)add(l10n('cmpS.hOverall'),[l10n('cmpS.state',{name:result.universe?.name||l10n('cmpS.market'),state:result.state}),result.ready&&result.reason?result.reason:null]);
 // 2. index trends
 const ready=(result.indices||[]).filter(x=>indexSentence(x));
 if(ready.length){const down=ready.filter(x=>x.close<x.ma50).length;
  add(l10n('cmpS.hIndex'),[...ready.map(indexSentence),ready.length<2?null:l10n(down===ready.length?'cmpS.allDown':down===0?'cmpS.allUp':'cmpS.mixedIdx')]);}
 // 3. breadth
 if(finite(m.above50)||finite(m.advancing)){const parts=[];
  if(finite(m.above50)&&finite(m.above200))parts.push(l10n('cmpS.pct50200',{a:f1(m.above50),b:f1(m.above200)}));
  if(finite(m.breadthDelta))parts.push(m.breadthDelta>=2?l10n('cmpS.bdUp',{d:sg(m.breadthDelta)}):m.breadthDelta<=-2?l10n('cmpS.bdDown',{d:sg(m.breadthDelta)}):l10n('cmpS.bdFlat'));
  if(finite(m.advancing))parts.push(l10n('cmpS.adv',{pre:finite(b.advancing)&&finite(b.declining)?l10n('cmpS.advPre',{up:b.advancing,down:b.declining}):'',v:f1(m.advancing),tail:l10n(m.advancing>=(rules.bullAdvancing??55)?'cmpS.advBroad':m.advancing<=(rules.bearAdvancing??45)?'cmpS.advWeak':'cmpS.advMix')}));
  add(l10n('cmpS.hBreadth'),parts);}
 // 4. new highs / lows
 if(finite(b.newHigh)&&finite(b.newLow))add(l10n('cmpS.hHiLo'),[l10n('cmpS.hiLo',{h:b.newHigh,l:b.newLow}),l10n(b.newHigh>Math.max(5,b.newLow*2)?'cmpS.hiLead':b.newLow>Math.max(5,b.newHigh*2)?'cmpS.loLead':'cmpS.noLead'),finite(m.newHighDelta)&&m.newHighDelta<=-1?l10n('cmpS.hiDn',{d:sg(m.newHighDelta)}):finite(m.newHighDelta)&&m.newHighDelta>=1?l10n('cmpS.hiUp',{d:sg(m.newHighDelta)}):null]);
 // 5. volume pressure
 if(finite(m.upVolume)||finite(vol.distributionDays))add(l10n('cmpS.hVol'),[finite(m.upVolume)?l10n('cmpS.upVol',{v:f1(m.upVolume),tail:l10n(m.upVolume>=55?'cmpS.buyers':m.upVolume<=45?'cmpS.sellers':'cmpS.evenVol')}):null,finite(vol.distributionDays)?l10n('cmpS.dist',{n:vol.distributionDays,tail:l10n(vol.distributionDays>=5?'cmpS.distHigh':vol.distributionDays>=3?'cmpS.distMid':'cmpS.distLow')}):null]);
 // 6. volatility
 if(vx.available&&finite(vx.vix)){const risk=rules.vixRisk??30;add(l10n('cmpS.hVix'),[l10n('cmpS.vix',{v:vx.vix.toFixed(2)}),vx.vix>=risk?l10n('cmpS.vixHigh',{r:risk}):vx.vix>=20?l10n('cmpS.vixMid',{r:risk}):l10n('cmpS.vixLow')]);}
 // 7. what to watch: bullish rules that are not met yet
 const watch=[],spy=(result.indices||[]).find(x=>x.symbol==='SPY'&&x.ready&&finite(x.ma50));
 if(spy&&spy.close<spy.ma50)watch.push(l10n('cmpS.wSpy',{v:spy.ma50.toFixed(2)}));
 if(finite(m.advancing)&&m.advancing<(rules.bullAdvancing??55))watch.push(l10n('cmpS.wAdv',{v:rules.bullAdvancing??55}));
 if(finite(m.above50)&&m.above50<(rules.bull50??60))watch.push(l10n('cmpS.w50',{v:rules.bull50??60}));
 if(vx.available&&finite(vx.vix)&&vx.vix>=20)watch.push(l10n('cmpS.wVix'));
 if(watch.length)add(l10n('cmpS.hWatch'),[l10n('cmpS.watch',{list:watch.slice(0,3).join(l10n('cmpS.sep'))})]);
 const foot=result.asOf?l10n('cmpS.foot',{d:result.asOf,cov:finite(m.coverage)?l10n('cmpS.cov',{v:f1(m.coverage)}):'',tail:freshness.behind?l10n('cmpS.older'):freshness.saved?l10n('cmpS.savedV'):''}):'';
 // 3.2.93 (user): the side tab shows a real summary - verdict, a grid of key numbers with a tone each, and up to three things to watch.
 // The paragraphs above stay as the folded "자세히" text.
 const tiles=[],tile=(label,value,tone,hint)=>tiles.push({label,value,tone,hint:hint||''});
 for(const x of (result.indices||[]).filter(x=>x?.ready&&finite(x.close)&&finite(x.ma50)&&finite(x.ma200)).slice(0,2)){const a50=x.close>=x.ma50,a200=x.close>=x.ma200;
  tile(x.symbol==='SPY'?'S&P500':x.symbol==='QQQ'?l10n('cmpS.tNasdaq'):x.symbol,l10n(a50?'cmpS.above50':'cmpS.below50'),a50&&a200?'up':!a50&&!a200?'down':'mixed',l10n(a200?'cmpS.above200':'cmpS.below200')+(finite(x.drawdown)?l10n('cmpS.hiDist',{v:f1(x.drawdown)}):''));}
 if(finite(m.above50))tile(l10n('cmpS.tAbove50'),f1(m.above50)+'%',m.above50>=(rules.bull50??60)?'up':m.above50<(rules.weak50??50)?'down':'mixed',finite(m.breadthDelta)?l10n('cmpS.vs10',{d:sg(m.breadthDelta)}):'');
 if(finite(m.above200))tile(l10n('cmpS.tAbove200'),f1(m.above200)+'%',m.above200>=(rules.bull200??60)?'up':m.above200<(rules.weak200??50)?'down':'mixed');
 if(finite(m.advancing))tile(l10n('cmpS.tAdv'),f1(m.advancing)+'%',m.advancing>=(rules.bullAdvancing??55)?'up':m.advancing<=(rules.bearAdvancing??45)?'down':'mixed',finite(b.advancing)&&finite(b.declining)?`${b.advancing}↑ ${b.declining}↓`:'');
 if(finite(b.newHigh)&&finite(b.newLow))tile(l10n('cmpS.tHiLo'),`${b.newHigh} / ${b.newLow}`,b.newHigh>Math.max(5,b.newLow*2)?'up':b.newLow>Math.max(5,b.newHigh*2)?'down':'mixed',l10n('cmpS.basis52'));
 if(finite(vol.distributionDays))tile(l10n('cmpS.tDist'),l10n('cmpS.days',{n:vol.distributionDays}),vol.distributionDays>=5?'down':vol.distributionDays>=3?'mixed':'up',l10n('cmpS.last20'));
 if(finite(m.upVolume))tile(l10n('cmpS.tUpVol'),f1(m.upVolume)+'%',m.upVolume>=55?'up':m.upVolume<=45?'down':'mixed');
 if(vx.available&&finite(vx.vix))tile('VIX',vx.vix.toFixed(1),vx.vix>=(rules.vixRisk??30)?'down':vx.vix>=20?'mixed':'up',l10n(vx.vix>=(rules.vixRisk??30)?'cmpS.risk':vx.vix>=20?'cmpS.caution':'cmpS.calm'));
 const overview={state:result.state||'',reason:result.ready?result.reason||'':result.reason||'',tiles,watch:watch.slice(0,3)};
 return {tone:result.ready?result.trend||'mixed':'unknown',sections,foot,lines:sections.map(s=>s.text),overview};
}
