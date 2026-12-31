// Seasonality panel: 12 bars (Jan..Dec), bar height = % of years the month closed up (50% guide), colour = sign of the
// average monthly return, the average return above each bar, the current calendar month marked, and a footer with the
// years covered. Data comes from seasonality-data.cjs (market:seasonality). Strings live here, not in the locale files.
const TEXT={
 ko:{title:'월별 계절성',months:['1','2','3','4','5','6','7','8','9','10','11','12'],monthUnit:'월',years:n=>n+'년',
  up:'상승 확률',avg:'평균',med:'중앙값',of:(u,n)=>`${n}년 중 ${u}년 상승`,short:n=>`데이터가 ${n}년뿐이라 참고만 하세요 (10년 미만).`,
  none:'월간 데이터가 없습니다.',unsupported:'이 종목은 계절성을 볼 수 없습니다.',stale:'인터넷 연결 문제로 저장된 값을 보여 줍니다.',
  legend:'막대: 상승한 해 비율 · 숫자: 평균 월 수익률',loading:'계절성 불러오는 중…'},
 en:{title:'Seasonality',months:['J','F','M','A','M','J','J','A','S','O','N','D'],monthNames:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],years:n=>n+(n===1?' year':' years'),
  up:'Up',avg:'Avg',med:'Median',of:(u,n)=>`up in ${u} of ${n} years`,short:n=>`Only ${n} years of data: treat as a rough guide (under 10).`,
  none:'No monthly data.',unsupported:'Seasonality is not available for this symbol.',stale:'Offline: showing the saved numbers.',
  legend:'Bar: share of years up · number: average monthly return',loading:'Loading seasonality…'},
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=(v,d=1)=>v==null||!Number.isFinite(v)?'–':(v>0?'+':'')+v.toFixed(d);
const STYLE=`<style>.ssn{font:11px/1.35 inherit;color:var(--text,#e6e6e6);min-width:0}.ssn-h{display:flex;justify-content:space-between;align-items:baseline;gap:6px;margin:0 0 4px}
.ssn-h b{font-size:12px}.ssn-h span,.ssn-f,.ssn-l{color:var(--muted,#8c8c8c);font-size:10px}.ssn svg{display:block;width:100%;height:auto;overflow:visible}
.ssn-w{margin-top:4px;padding:3px 6px;border-radius:4px;border:1px solid var(--line,#333);color:var(--muted,#8c8c8c);font-size:10px}
.ssn-f{display:flex;justify-content:space-between;gap:6px;margin-top:3px}.ssn-msg{color:var(--muted,#8c8c8c);padding:8px 0}</style>`;

const monthName=(L,lang,m)=>lang==='en'?L.monthNames[m-1]:m+L.monthUnit;

// Pure: the panel's HTML for data (the market:seasonality reply), or a message when data is missing / an error object.
export function seasonalityMarkup(data,{lang='ko',now=Date.now()}={}){
 lang=lang==='en'?'en':'ko';const L=TEXT[lang];
 if(data?.error||data?.code==='unsupported'){const unsupported=data?.code==='unsupported'||data?.error?.code==='unsupported'||/^Seasonality is not available/.test(data?.error?.message||'');return STYLE+`<div class="ssn"><div class="ssn-msg">${esc(unsupported?L.unsupported:(data?.error?.message||L.none))}</div></div>`;}
 if(data==null)return STYLE+`<div class="ssn"><div class="ssn-msg">${esc(L.loading)}</div></div>`;
 const months=Array.isArray(data.months)?data.months:[];
 if(!data.years||!months.some(m=>m.years))return STYLE+`<div class="ssn"><div class="ssn-msg">${esc(L.none)}</div></div>`;
 const current=new Date(now).getMonth()+1;
 const W=336,top=16,H=96,base=top+H,slot=W/12,bw=Math.round(slot*.62);
 let svg=`<svg viewBox="0 -2 ${W} ${base+18}" role="img" aria-label="${esc(L.title)}">`;
 svg+=`<line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="var(--line,#333)"/>`;
 svg+=`<line class="ssn-mid" x1="0" x2="${W}" y1="${top+H/2}" y2="${top+H/2}" stroke="var(--muted,#8c8c8c)" stroke-dasharray="3 3" stroke-opacity=".55"/>`;
 svg+=`<text x="${W}" y="${top+H/2-2}" text-anchor="end" font-size="8" fill="var(--muted,#8c8c8c)">50%</text>`;
 for(const m of months){
  const i=m.month-1,cx=slot*i+slot/2,x=cx-bw/2,has=m.years>0,h=has?Math.max(1,m.upPct/100*H):0,y=base-h,cur=m.month===current;
  const color=!has?'var(--muted,#8c8c8c)':m.avgReturn>0?'var(--up,#26a69a)':m.avgReturn<0?'var(--down,#f23645)':'var(--muted,#8c8c8c)';
  const tip=has?`${monthName(L,lang,m.month)} · ${L.up} ${m.upPct.toFixed(0)}% (${L.of(m.upYears,m.years)}) · ${L.avg} ${pct(m.avgReturn)}% · ${L.med} ${pct(m.medianReturn)}%`:monthName(L,lang,m.month);
  svg+=`<g class="ssn-bar${cur?' ssn-cur':''}" data-month="${m.month}"><title>${esc(tip)}</title>`;
  if(cur)svg+=`<rect x="${(slot*i+1).toFixed(1)}" y="0" width="${(slot-2).toFixed(1)}" height="${base+16}" rx="3" fill="var(--text,#e6e6e6)" fill-opacity=".08"/>`;
  if(has)svg+=`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="1.5" fill="${color}" fill-opacity="${cur?1:.8}"/>`;
  svg+=`<text x="${cx.toFixed(1)}" y="${(Math.min(y,base)-3).toFixed(1)}" text-anchor="middle" font-size="8.5" fill="${color}">${esc(has?pct(m.avgReturn):'–')}</text>`;
  svg+=`<text x="${cx.toFixed(1)}" y="${base+11}" text-anchor="middle" font-size="9" fill="var(${cur?'--text,#e6e6e6':'--muted,#8c8c8c'})"${cur?' font-weight="700"':''}>${esc(L.months[i])}</text></g>`;
 }
 svg+='</svg>';
 const range=data.firstYear&&data.lastYear?`${data.firstYear}–${data.lastYear} · `:'';
 const cm=months.find(m=>m.month===current);
 const now1=cm?.years?`${monthName(L,lang,current)}: ${L.up} ${cm.upPct.toFixed(0)}% · ${L.avg} ${pct(cm.avgReturn)}%`:'';
 let html=STYLE+`<div class="ssn" data-years="${data.years}"><div class="ssn-h"><b>${esc(L.title)}</b><span>${esc(now1)}</span></div>${svg}`;
 html+=`<div class="ssn-f"><span class="ssn-years">${esc(range+L.years(data.years))}</span><span>${esc(data.symbol||'')}</span></div>`;
 html+=`<div class="ssn-l">${esc(L.legend)}</div>`;
 if(data.years<10)html+=`<div class="ssn-w ssn-short">${esc(L.short(data.years))}</div>`;
 if(data.stale)html+=`<div class="ssn-w ssn-stale">${esc(L.stale)}</div>`;
 return html+'</div>';
}

// container: an element; data: the reply data, null (loading) or {error:{message,code}}.
export function renderSeasonality(container,data,{lang='ko',now=Date.now()}={}){
 if(!container)return;container.innerHTML=seasonalityMarkup(data,{lang,now});
}
