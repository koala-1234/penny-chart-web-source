import {language} from './i18n.mjs';
// 판정 (technical verdict) in plain words: what the setup-engine result means for someone who does not read "20선 235381.67".
// Pure: takes the evaluate() result and returns sentences; the 판정 tab and the floating summary both render from it.
const TEXT={
 ko:{
  state:{
   breakout:'가격이 박스 위로 올라서는 중입니다. 거래량이 함께 늘면 매수 후보입니다.',
   pullback:'오르던 주가가 잠시 쉬며 평균선 근처로 내려온 자리입니다. 추세가 살아 있으면 눌림 매수 후보입니다.',
   trend:'상승 추세가 이어지고 있습니다. 새로 사기보다 보유한 물량을 들고 가는 구간입니다.',
   overheated:'짧은 기간에 많이 올랐습니다. 지금 새로 사기에는 부담스러운 자리입니다.',
   weakening:'오르던 힘이 약해지고 있습니다. 새 매수는 미루고 지켜볼 때입니다.',
   range:'위아래로 오가며 방향을 정하지 못했습니다. 박스를 벗어날 때까지 기다리는 편이 낫습니다.',
   downtrend:'내려가는 추세입니다. 추세가 돌아선 것을 확인한 뒤에 보는 편이 안전합니다.',
   breakdown:'버팀목이던 평균선 아래로 무너졌습니다. 매수보다 관망이 맞는 자리입니다.',
   insufficient:'봉이 부족해 판정하지 못했습니다.',
  },
  grade:{S:'매우 유리한 자리',A:'유리한 자리',B:'보통',C:'약한 자리',D:'불리한 자리'},
  score:(s,g,word)=>`100점 만점에 ${s}점, ${g}등급(${word})입니다. 아래 6가지 항목 점수를 비중대로 합친 값이며 높을수록 상승 쪽에 유리합니다.`,
  level:v=>v==null?'자료 없음':v>=70?'좋음':v>=40?'보통':'약함',
  parts:{
   trend:['추세','주가가 평균선들 위에 있고, 평균선이 위로 향하는지 봅니다.'],
   mtf:['여러 기간','짧은 흐름과 긴 흐름이 같은 방향인지 봅니다.'],
   momentum:['오르는 힘','최근 상승·하락의 세기를 봅니다.'],
   volume:['거래량','오른 날에 거래가 몰리는지, 평소보다 거래가 많은지 봅니다.'],
   structure:['고점·저점','고점과 저점이 차례로 높아지는지 봅니다.'],
   volatility:['변동성','가격이 움직이는 폭(변동성)이 줄어드는지 봅니다. 줄어들수록 큰 움직임을 앞둔 경우가 많습니다.'],
   stage:['스테이지 점수','와인스타인 단계 체크리스트(이평·기울기·상대강도·모멘텀·거래량)로 매긴 점수입니다.'],
  },
  rsi:v=>`RSI ${v} (70 이상이면 과열, 30 이하면 많이 빠진 상태)`,
  multi:v=>{const m=/(\d+)\/(\d+)/.exec(v);return m?`살펴본 ${m[2]}개 기간 중 ${m[1]}개가 상승 흐름입니다`:v;},
  vol:(r,u)=>`최근 거래량은 평소의 ${r}배${u==null?'':`, 오른 날 거래 비중 ${Math.round(u*100)}%`}`,
  swing:(hh,hl)=>hh&&hl?'고점과 저점이 모두 높아지고 있습니다':hh?'고점은 높아졌지만 저점은 아닙니다':hl?'저점은 높아졌지만 고점은 아닙니다':'고점과 저점이 높아지지 않고 있습니다',
  atr:v=>`하루 평균 ${v}% 움직입니다`,
  levels:'가격 기준',
  resistance:['저항','오를 때 막히기 쉬운 가격'],
  support:['지지','내려올 때 버팀목이 되는 가격입니다. 종가가 이 아래로 내려가면 이 판정은 무효입니다.'],
  ema20:['20일 평균선','단기 흐름의 기준선'],
  ema50:['50일 평균선','중기 흐름의 기준선. 이 위에 있어야 추세가 살아 있다고 봅니다.'],
  dist:p=>p===0?'현재가와 같음':p>0?`현재가보다 ${p}% 위`:`현재가보다 ${-p}% 아래`,
  profile:(poc,lo,hi,where,bars)=>`최근 ${bars}봉 동안 거래가 가장 많이 몰린 가격은 ${poc}이고, 주로 ${lo} ~ ${hi} 사이에서 거래됐습니다. `+(where==='below'?'현재가가 이 범위보다 아래라서 오를 때 그 가격대에서 팔려는 물량이 나올 수 있습니다.':where==='above'?'현재가가 이 범위보다 위라서 내려올 때 그 가격대가 받쳐 줄 수 있습니다.':'현재가가 이 범위 안에 있습니다.'),
  sepa:'SEPA 추세 조건 (미너비니)',
  sepaCount:(p,t)=>`${t}개 중 ${p}개 충족`,
  sepaNote:'상승 2단계 종목이 갖추는 조건입니다. 모두 충족할수록 강한 추세입니다.',
  daily:'일봉 기준',
 },
 en:{
  state:{
   breakout:'Price is pushing above its range. With rising volume it is a buy candidate.',
   pullback:'A rising stock is resting near its average line. While the trend holds, it is a pullback candidate.',
   trend:'The uptrend continues. A stretch to hold what you own rather than buy new.',
   overheated:'It rose a lot in a short time. A stretched spot to buy now.',
   weakening:'The upward push is fading. Hold off new buys and watch.',
   range:'Price moves sideways without direction. Better to wait until it leaves the range.',
   downtrend:'The trend points down. Safer to wait until it turns.',
   breakdown:'It broke below the average line that held it. A spot to stand aside, not to buy.',
   insufficient:'Not enough bars for a verdict.',
  },
  grade:{S:'very favourable',A:'favourable',B:'neutral',C:'weak',D:'unfavourable'},
  score:(s,g,word)=>`${s} out of 100, grade ${g} (${word}). It weighs the six parts below; higher favours the upside.`,
  level:v=>v==null?'no data':v>=70?'good':v>=40?'neutral':'weak',
  parts:{
   trend:['Trend','Is price above its averages, and are they rising?'],
   mtf:['Timeframes','Do short and long swings point the same way?'],
   momentum:['Momentum','How strong recent moves are.'],
   volume:['Volume','Does volume gather on up days, above normal?'],
   structure:['Highs & lows','Are highs and lows stepping up?'],
   volatility:['Volatility','Is the swing narrowing? Narrow swings often come before big moves.'],
   stage:['Stage score','Weinstein stage checklist (averages, slope, relative strength, momentum, volume).'],
  },
  rsi:v=>`RSI ${v} (70+ stretched, 30- oversold)`,
  multi:v=>{const m=/(\d+)\/(\d+)/.exec(v);return m?`${m[1]} of ${m[2]} timeframes rising`:v;},
  vol:(r,u)=>`Recent volume ${r}× normal${u==null?'':`, ${Math.round(u*100)}% on up days`}`,
  swing:(hh,hl)=>hh&&hl?'Highs and lows are both rising':hh?'Highs rose, lows did not':hl?'Lows rose, highs did not':'Highs and lows are not rising',
  atr:v=>`Moves ${v}% a day on average`,
  levels:'Price levels',
  resistance:['Resistance','Where a rise tends to stall'],
  support:['Support','Where a fall tends to hold. A close below it voids this verdict.'],
  ema20:['20-day average','Short-term baseline'],
  ema50:['50-day average','Mid-term baseline; staying above it keeps the trend alive.'],
  dist:p=>p===0?'at the price':p>0?`${p}% above price`:`${-p}% below price`,
  profile:(poc,lo,hi,where,bars)=>`Over the last ${bars} bars most trading happened at ${poc}, mainly between ${lo} and ${hi}. `+(where==='below'?'Price is below that zone, so sellers may show up there on the way up.':where==='above'?'Price is above that zone, so it may hold on the way down.':'Price is inside that zone.'),
  sepa:'SEPA trend template (Minervini)',
  sepaCount:(p,t)=>`${p} of ${t} met`,
  sepaNote:'Conditions of a stage-2 uptrend. The more are met, the stronger the trend.',
  daily:'Daily',
 },
};
export const verdictText=()=>TEXT[language==='en'?'en':'ko'];
export const formatPrice=v=>Number.isFinite(v)?Number(v).toLocaleString(language==='en'?'en-US':'ko-KR',{maximumFractionDigits:Math.abs(v)>=1000?0:Math.abs(v)>=10?2:4}):'-';
const pct=(v,price)=>Number.isFinite(v)&&price?Math.round((v/price-1)*1000)/10:null;
export function gradeOf(r){return r.grade||'D';}
// -> {headline, scoreLine, parts:[{key,name,score,level,about,detail}], levels:[{name,price,dist,about}], profile, sepa:{passed,total,checks}|null}
export function explainVerdict(r){
 const T=verdictText();if(!r?.ok)return {headline:T.state.insufficient,scoreLine:'',parts:[],levels:[],profile:'',sepa:null};
 const d=r.details||{},price=r.price;
 const detail={momentum:d.rsi!=null?T.rsi(Math.round(d.rsi)):'',mtf:d.multiScale?T.multi(d.multiScale):'',volume:d.volumeVsAvg!=null?T.vol(Math.round(d.volumeVsAvg*100)/100,d.upDownVolume):'',structure:d.swing?T.swing(d.swing.higherHighs,d.swing.higherLows):'',volatility:d.atrPercent!=null?T.atr(Math.round(d.atrPercent*10)/10):''};
 const parts=Object.entries(r.components||{}).filter(([key,c])=>!(key==='stage'&&(c.score==null||!c.weight))).map(([key,c])=>{const [name,about]=T.parts[key]||[c.name||key,''];return {key,name:c.name||name,score:c.score,weight:c.weight,level:T.level(c.score),about,detail:detail[key]||''};});
 const L=r.levels||{},levels=[];
 for(const key of ['resistance','support','ema20','ema50'])if(Number.isFinite(L[key])){const p=pct(L[key],price);levels.push({key,name:T[key][0],price:formatPrice(L[key]),dist:p==null?'':T.dist(p),about:T[key][1]});}
 const vp=r.volumeProfile;let profile='';
 if(vp&&Number.isFinite(vp.poc)){const where=price<vp.valueAreaLow?'below':price>vp.valueAreaHigh?'above':'inside';profile=T.profile(formatPrice(vp.poc),formatPrice(vp.valueAreaLow),formatPrice(vp.valueAreaHigh),where,vp.lookbackBars||120);}
 const tt=r.trendTemplate,sepa=tt?.available?{passed:tt.passed,total:tt.total,checks:tt.checks||[]}:null;
 return {headline:T.state[r.stateCode]||String(r.state||''),scoreLine:T.score(r.score,gradeOf(r),T.grade[gradeOf(r)]||''),parts,levels,profile,sepa};
}
// engine reasons say "50선": spell the average out
export const plainReason=s=>language==='en'?s:String(s).replace(/(\d+)선/g,'$1일 평균선');
// plain text of the same explanation (what goes into the AI box)
export function verdictPlain(r){
 const e=explainVerdict(r),T=verdictText(),out=[e.headline,e.scoreLine];
 for(const p of e.parts)out.push(`${p.name}: ${p.score??'-'}${language==='en'?'':'점'} (${p.level})${p.detail?' · '+p.detail:''}`);
 for(const l of e.levels)out.push(`${l.name} ${l.price} (${l.dist})`);
 if(e.profile)out.push(e.profile);
 if(e.sepa)out.push(T.sepa+': '+T.sepaCount(e.sepa.passed,e.sepa.total)+' — '+e.sepa.checks.map(c=>(c.ok?'O ':'X ')+c.name).join(', '));
 return out.filter(Boolean);
}
