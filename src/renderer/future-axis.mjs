// 4.0.14 (user): future dates under the empty right margin of the chart, like TradingView. One persisted switch
// (차트 표시 옵션 › 차트 › 미래 날짜); the chart draws the labels from its own future-time plan (market-session calendar).
const KEY='desktop.chart.futureAxis.v1';
export const futureAxisOn=()=>{try{return localStorage.getItem(KEY)!=='0';}catch{return true;}};
export function saveFutureAxis(on){try{localStorage.setItem(KEY,on?'1':'0');}catch{}dispatchEvent(new CustomEvent('penny:futureAxis',{detail:!!on}));}
export function applyFutureAxis(widget,calendar){const c=widget?.chart;if(!c)return;if(calendar!==undefined)c.setSessionCalendar?.(calendar);c.setFutureTimeAxis?.(futureAxisOn());}
