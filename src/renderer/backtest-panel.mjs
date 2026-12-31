import {backtestTemplate} from './backtest-template.mjs';
import {initBacktestView} from './backtest-view.mjs';
export function initBacktestPanel(){
 const panel=document.createElement('section');panel.id='backtestTab';panel.className='backtest-panel';panel.hidden=true;panel.innerHTML=backtestTemplate;document.body.append(panel);
 const bridge=async p=>{try{while(!window.desktopUI)await new Promise(r=>setTimeout(r,100));return {ok:true,data:await window.backtestUI[p?.layerAction?'layerAction':p?.layerQuery?'layerState':p?.apply?'apply':'snapshot'](p?.layerAction||p?.layerQuery||(p?.apply?p.payload:p))};}catch(e){return {ok:false,error:{message:e.message}};}};
 const view=initBacktestView(panel,{bridge});window.backtestPanel=view;
}
