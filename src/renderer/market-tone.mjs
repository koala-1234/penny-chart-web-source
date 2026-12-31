// 시장 지표 값에 상태 색을 입힌다. 판정(강세장 등)과는 별개로, 값 하나하나가 좋은 쪽인지 나쁜 쪽인지만 보여 준다.
// good = 시장에 우호적, warn = 주의·중립, bad = 시장에 불리.
const num=text=>{const m=String(text).replace(/,/g,'').match(/-?\d+(?:\.\d+)?/);return m?Number(m[0]):null;};
const band=(v,good,bad)=>v===null?null:v>=good?'good':v<=bad?'bad':'warn';
const sign=v=>v===null?null:v>0?'good':v<0?'bad':'warn';
export function toneOf(label,value){
 label=String(label);value=String(value);const v=num(value);
 if(/(상승 추세)|Uptrend|trending up/i.test(label))return 'good';if(/(하락 추세)|Downtrend|trending down/i.test(label))return 'bad';if(/혼재|Mixed/i.test(label))return 'warn';
 if(/공포·탐욕|Fear & greed/i.test(label)){if(v===null)return null;return v>=60?'good':v<40?'bad':'warn';}
 if(/50일 이동평균 위|200일 이동평균 위|200일선 위|50일선 위|moving average|Above MA/i.test(label))return band(v,60,40);
 if(/상승 종목|Advancing/i.test(label))return band(v,60,40);
 if(/시장 폭 변화|신고가 비율 변화|신고가 − 신저가|breadth change|new-high share|highs minus/i.test(label))return sign(v);
 if(/신고가 \/ 신저가|new highs \/ lows/i.test(label)){const p=value.match(/(\d+)\s*\/\s*(\d+)/);return p?(Number(p[1])>Number(p[2])?'good':Number(p[1])<Number(p[2])?'bad':'warn'):null;}
 if(/상승 거래량 비중|Up-volume share/i.test(label))return band(v,55,45);
 if(/하락·거래량 증가일|distribution|down.*volume/i.test(label))return v===null?null:v<=2?'good':v<=4?'warn':'bad';
 if(/^VIX$/.test(label.trim())){if(v===null)return null;return v<15?'good':v<30?'warn':'bad';}
 return null;
}
const paint=root=>{for(const row of root.querySelectorAll('.market-stat')){const label=row.querySelector(':scope>span')?.textContent||'',strong=row.querySelector(':scope>strong');if(!strong)continue;const tone=toneOf(label,strong.textContent);if(tone){if(strong.dataset.tone!==tone)strong.dataset.tone=tone;}else if(strong.dataset.tone)delete strong.dataset.tone;}};
export function observeTones(...roots){
 for(const root of roots){if(!root)continue;let queued=false;const run=()=>{queued=false;paint(root);};const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(run);}};
  new MutationObserver(schedule).observe(root,{childList:true,subtree:true,characterData:true});paint(root);}
}
