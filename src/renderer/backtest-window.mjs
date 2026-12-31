import {backtestTemplate} from './backtest-template.mjs';
import {initBacktestView} from './backtest-view.mjs';
import {initWindowHeader} from './window-header.mjs';
import {initChartCapture} from './chart-capture.mjs';
window.ready=(async()=>{const context=await window.tossDesk.getWindowContext();window.desktopWindow=context.data;document.querySelector('#backtestTab').innerHTML=backtestTemplate;initChartCapture();initWindowHeader();document.querySelector('#windowUtilityHeader').prepend(Object.assign(document.createElement('span'),{textContent:'Penny Chart'}));for(const b of document.querySelectorAll('[data-attach]'))b.onclick=()=>window.tossDesk.panelAttach(b.dataset.attach||undefined);
const bridge=p=>p?window.tossDesk.panelAction({action:p.layerAction?'backtest-layer-action':p.layerQuery?'backtest-layer-state':p.apply?'backtest-apply':'backtest-source',payload:p.layerAction||p.layerQuery||(p.apply?p.payload:p)}):window.tossDesk.panelSnapshot();window.backtestPanel=initBacktestView(document.querySelector('#backtestTab'),{bridge});await window.backtestPanel.ready;return true;})();
