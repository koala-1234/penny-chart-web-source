import {t as l10n} from "./i18n.mjs";
export const modelKey=m=>m.engine+':'+m.id;
export function selectedModel(catalog,legacy='opencode'){
 if(!catalog)return null;const s=catalog.settings,engine=s.aiEngine||legacy,id=engine==='codex'?s.codexModel||catalog.configured?.model||'':engine==='claude'?s.claudeModel:s.opencodeModel;
 return catalog.models.find(m=>m.engine===engine&&m.id===id)||{engine,id,name:id||l10n("ui.4e1425c5bc5e"),variants:[],available:true};
}
export function reasoningFor(catalog,model){const s=catalog.settings,value=model?.engine==='codex'?s.codexReasoning||catalog.configured?.reasoning||'':model?.engine==='opencode'?s.opencodeVariant:'';return model?.variants?.includes(value)?value:'';}
export function selectionPatch(catalog,model){const s=catalog.settings,current=selectedModel(catalog,model.engine),same=current&&modelKey(current)===modelKey(model);const value=same?reasoningFor(catalog,model):'';
 return model.engine==='codex'?{aiEngine:'codex',codexModel:model.id,codexReasoning:value}:model.engine==='claude'?{aiEngine:'claude',claudeModel:model.id}:{aiEngine:'opencode',opencodeModel:model.id,opencodeVariant:value,opencodeFreeOnly:!!model.free};
}
