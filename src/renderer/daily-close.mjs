// Daily bars whose close is final (pure): the bar still forming can still undo what it shows.
import {marketClock,regularSession} from './market-session.mjs';
const CLOSE_GRACE=600;   // seconds after the regular close before the day's bar counts as final
export const barDate=(bar,symbol)=>marketClock(bar.time,symbol).date;
export function closedBars(bars,symbol,now=Date.now()/1000){
 const today=marketClock(now,symbol).date,session=regularSession(now,symbol),open=!!session&&now<session.end+CLOSE_GRACE;
 return (bars||[]).filter(b=>{if(!b||!Number.isFinite(b.close))return false;const d=barDate(b,symbol);return d<today||d===today&&!open;});
}
