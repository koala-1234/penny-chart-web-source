import {attachCanvasSleep} from './canvas-sleep.mjs';
export function attachBackgroundAlerts(widget,{provider,paneId}){
 attachCanvasSleep(widget);const controller=widget.dataController;
 if(controller){const original=controller.setVisible.bind(controller);controller.setVisible=visible=>original(visible||window.appPreferences?.backgroundOnClose===true);if(window.appPreferences?.backgroundOnClose)controller.setVisible(true);}
 // Indicator-authored alerts normally compute on a visual frame. Flush the
 // model on source updates while drawing is asleep; no canvas work runs here.
 widget.chart.on('data:update',()=>{if(window.backgroundRendering?.sleeping&&!widget.isDestroyed)widget.chart.indicators();});
 widget.chart.on('alert:triggered',event=>{const alert=event.alert;void window.tossDesk.notifyAlert({provider,paneId,symbol:widget.symbol(),interval:widget.interval(),alertId:event.alertId,time:event.time,price:event.price,title:event.title,message:event.message,fingerprint:JSON.stringify([alert?.source,alert?.condition,alert?.scope])}).catch(()=>{});});
}
