const KEY='desktop.indicatorTemplate.v1';
export function captureTemplate(widget){
 if(!widget||widget.isDestroyed)return null;
 const state=widget.chart.getState(),template={version:state.version,indicators:state.indicators||[],panes:state.panes,primaryPane:state.primaryPane};
 try{localStorage.setItem(KEY,JSON.stringify(template));}catch{}return structuredClone(template);
}
export function savedTemplate(){try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch{return null;}}
export function applyTemplate(widget,template){
 if(!template||!Array.isArray(template.indicators))return false;
 const state=widget.chart.getState();
 const result=widget.chart.restoreState({...state,version:template.version||state.version,indicators:structuredClone(template.indicators).filter(i=>window.pennyAddons?.usable(i.indicatorId)!==false),panes:structuredClone(template.panes||state.panes),primaryPane:template.primaryPane??state.primaryPane});
 return result.applied;
}
