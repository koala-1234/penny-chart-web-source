// One persisted preference for toolbar, chart options and the execution journal.
const KEY='desktop.chart.tradeMarks.v1',LEGACY='desktop.tradeMarkers',STYLE='desktop.chart.tradeMarks.style.v1';
const read=k=>{try{return localStorage.getItem(k);}catch{return null;}};
export const tradeMarksOn=()=>read(KEY)!==null?read(KEY)!=='0':read(LEGACY)!=='off';
export const TRADE_MARK_STYLES=['letters','small','line','arrows'];   // B·S big · B·S small · price line only · arrows
export const tradeMarkStyle=()=>{const v=read(STYLE);return TRADE_MARK_STYLES.includes(v)?v:'letters';};
export function saveTradeMarks(on){try{localStorage.setItem(KEY,on?'1':'0');localStorage.setItem(LEGACY,on?'on':'off');}catch{}dispatchEvent(new CustomEvent('penny:tradeMarks',{detail:!!on}));}
// 4.0.14 (user): paper-account fills (모의투자) have their own switch in 차트 표시 옵션 and their own colours. Default on.
const PAPER='desktop.chart.paperMarks.v1';
export const paperMarksOn=()=>read(PAPER)!=='0';
export function savePaperMarks(on){try{localStorage.setItem(PAPER,on?'1':'0');}catch{}dispatchEvent(new CustomEvent('penny:paperMarks',{detail:!!on}));}
export function setTradeMarkStyle(style){try{localStorage.setItem(STYLE,TRADE_MARK_STYLES.includes(style)?style:'letters');}catch{}dispatchEvent(new CustomEvent('penny:tradeMarksStyle',{detail:tradeMarkStyle()}));}
