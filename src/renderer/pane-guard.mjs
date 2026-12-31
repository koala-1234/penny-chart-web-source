// 3.2.11 bug fix: a chart went blank. An indicator pane whose indicators are all hidden (eye off) could still be maximized from its legend
// [⛶] button; the price pane then got 0 px and the maximized pane drew nothing, with no hint of what happened (chart 2 · NQ · RS선).
//   · maximizing such a pane is refused;
//   · hiding the last visible indicator of the maximized pane gives the price pane back;
//   · charts restored in that state (saved layouts) are put back the same way.
// The engine's legend calls chart.maximizePane() and indicator.setVisible(), so both are wrapped once on their shared prototypes.
const charts=()=>(window.grid?.cells?.()||[]).map(c=>c.widget?.chart).filter(Boolean);
function blankPane(ch,i){
 if(!Number.isInteger(i)||i===ch.primaryPaneIndex?.())return false;
 const own=(ch.indicators?.()||[]).filter(x=>x.paneIndex===i);
 return own.length>0&&own.every(x=>!x.visible());
}
let chartPatched=false,indicatorPatched=false,maximize=null;
function restore(ch){const m=ch.maximizedPane?.();if(m!=null&&blankPane(ch,m))maximize.call(ch,m);}   // maximizePane(i) on the maximized pane toggles it off
function patch(){
 for(const ch of charts()){
  const proto=Object.getPrototypeOf(ch);
  if(!chartPatched&&typeof proto.maximizePane==='function'){maximize=proto.maximizePane;chartPatched=true;
   proto.maximizePane=function(i){if(this.maximizedPane?.()!==i&&blankPane(this,i))return false;return maximize.call(this,i);};}
  const ind=ch.indicators?.()[0];
  if(chartPatched&&!indicatorPatched&&ind){const ip=Object.getPrototypeOf(ind),show=ip.setVisible;indicatorPatched=true;
   ip.setVisible=function(v){const r=show.call(this,v);if(!v){const host=charts().find(c=>c.indicators?.().includes(this));if(host)restore(host);}return r;};}
  if(chartPatched)restore(ch);
 }
}
setInterval(patch,3000);
