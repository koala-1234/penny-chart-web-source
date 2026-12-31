import {t as l10n} from "./i18n.mjs";
import {popupMenu} from "./popup-menu.mjs";
import {openPopup as openDisplayStyle} from "./display-style.mjs";
import {tradeMarkStyle,setTradeMarkStyle} from "./trade-mark-settings.mjs";
import {initChartReplay} from "./chart-replay.mjs";
import {initChartEvents} from "./chart-events.mjs";
// 3.3.2: 리플레이 (replay the selected chart from a bar you click)
const REPLAY_ICON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/><path d="M10 9l5 3-5 3z"/></svg>';
// Fixed toolbar buttons (not editable shelf icons): AI (floating AI). 스크리너·나침반are shelf icons since 3.0.19.
// plus the score badge switch right before the panel on/off button, so a closed badge can always be turned back on.
const TREND_ICON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l5-5 4 3 7-8M15 7h4v4"/></svg>';
const AI_ICON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',BADGE_ICON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 10v4M10 12h4"/></svg>';
const DRONE_ICON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="19" height="11.5" rx="5.75"/><path d="M9 15.5 7.5 20l4.5-4.5"/><path d="M7 11.5l3-3 2.2 1.8L17 7"/></svg>';
// 3.2.15: 매매 표시 (B / S boxes beside a candle)
const DISPLAY_ICON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h14v9H9l-4 3v-3H3zM17 11h2v9h-8l-3-2.5V20h9z"/></svg>';
const MARKS_ICON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="10.2" y="6" width="3.6" height="10" rx="1"/><path d="M12 3v3M12 16v5"/><rect x="2.5" y="6.5" width="5" height="5" rx="1.2"/><path d="M7.5 9h2.7"/><rect x="16.5" y="12.5" width="5" height="5" rx="1.2"/><path d="M13.8 15h2.7"/></svg>';
export function initFixedButtons(){
 const $=s=>document.querySelector(s);
 const make=(id,title,icon,run)=>{const b=document.createElement('button');b.id=id;b.type='button';b.className='fixed-btn';b.title=title;b.setAttribute('aria-label',title);b.innerHTML=icon;b.onclick=run;return b;};
 // 2.6.10: 추세판정 말풍선 on/off and the AI chat are two buttons again
 // 3.2.13: the 판정 드론 switch has its own icon (a floating badge) and says what it does
 const replay=initChartReplay(),replayBtn=make('fixedReplay',l10n('replay.button'),REPLAY_ICON,()=>replay.toggle());replay.onChange(m=>{const on=m!=='idle';replayBtn.classList.toggle('selected',on);replayBtn.setAttribute('aria-pressed',String(on));replayBtn.title=l10n(on?'replay.stop':'replay.button');});
 const marks=make('fixedTradeMarks',l10n('tradeMarks.hide'),MARKS_ICON,()=>window.tradeMarks?.toggleVisible());
 // 4.0.10: 매수·매도 표시 moved into 차트 표시 옵션. The icon stays (code, docking, right-click menu) but is not shown for now:
 // set SHOW_MARKS_BUTTON to true to bring it back.
 const SHOW_MARKS_BUTTON=false;marks.hidden=!SHOW_MARKS_BUTTON;
 // right-click: pick how the filled buys / sells look (big letters, small letters, price line only, arrows)
 marks.oncontextmenu=e=>{e.preventDefault();const cur=tradeMarkStyle(),on=!!window.tradeMarks?.visible;popupMenu(marks,[{label:l10n('tradeMarks.show'),check:on,run:()=>window.tradeMarks?.toggleVisible()},{sep:true},...[['letters','tradeMarks.styleLetters'],['small','tradeMarks.styleSmall'],['line','tradeMarks.styleLine'],['arrows','tradeMarks.styleArrows']].map(([v,k])=>({label:l10n(k),check:cur===v,run:()=>setTradeMarkStyle(v)}))],{label:l10n('tradeMarks.styleLabel'),at:{x:e.clientX,y:e.clientY}});};
 // 4.0.9: 차트 이벤트 (배당·분할·실적 marks); switched in 차트 표시 옵션
 initChartEvents();
 // 3.2.87: 차트 표시 옵션 is a fixed button right of the session switch (it used to be a top-shelf icon).
 const display=make('fixedChartDisplay',l10n('displayStyle.button'),DISPLAY_ICON,()=>openDisplayStyle(display));display.setAttribute('aria-haspopup','dialog');
 const chat=make('fixedAiChat',l10n("menus.2439cf13a092"),AI_ICON,()=>{if(window.pennyAssistant)window.pennyAssistant.open();else window.desk?.selectTab('ai');});
 // 3.2.85: session switch, script, trade marks, chat. No separate drone button.
 const dock=()=>{document.querySelector('#fixedSetup')?.remove();const toggle=$('#togglePanel'),host=toggle?.parentElement||$('#deskButtons');if(!host)return;
  if(toggle){if(chat.nextElementSibling!==toggle)host.insertBefore(chat,toggle);if(marks.nextElementSibling!==chat)host.insertBefore(marks,chat);}else if(!marks.isConnected)host.append(marks,chat);
  // 3.3.4: 리플레이 sits right before 스크립트. script-ui keeps 스크립트 right before 매매 표시 every 500 ms, so 3.3.2 putting
  // 리플레이 there too made the two swap places twice a second (the icons flickered). Nothing else aims before 스크립트.
  const scriptBtn=$('#openScript');if(scriptBtn&&scriptBtn.parentElement){if(replayBtn.nextElementSibling!==scriptBtn)scriptBtn.before(replayBtn);}else if(marks.isConnected&&!replayBtn.isConnected)marks.before(replayBtn);
  const session=$('.session-panel-control'),script=$('#openScript');if(session&&script&&session.nextElementSibling!==script&&session.nextElementSibling!==display)host.insertBefore(session,script);
  const after=session||null;if(after&&after.parentElement===host){if(after.nextElementSibling!==display)after.after(display);}else if(script&&display.nextElementSibling!==script)host.insertBefore(display,script);
 };
 const paint=()=>{dock();const m=!!window.tradeMarks?.visible;marks.classList.toggle('selected',m);marks.setAttribute('aria-pressed',String(m));marks.title=m?l10n('tradeMarks.hide'):l10n('tradeMarks.show');marks.setAttribute('aria-label',marks.title);};
 setInterval(paint,400);paint();
}
