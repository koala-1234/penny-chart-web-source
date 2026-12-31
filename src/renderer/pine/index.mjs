import {selectPartStatements} from './parts.mjs';
import {t as l10n} from "../i18n.mjs";
// Public API: compilePine(source, {maxBars}) -> {ok:true, js, meta} | {ok:false, diagnostics:[{line,message}]}
import {tokenize,PineError} from './lexer.mjs';
import {parse} from './parser.mjs';
import {generate} from './codegen.mjs';
import {v6Differences} from './warnings.mjs';
import {linkLibraries} from './linker.mjs';
import {PINE_LIBRARIES} from './libraries.mjs';
export function compilePine(source,{maxBars=0,libraries=PINE_LIBRARIES,partIds}={}){
 try{
  const {tokens,version}=tokenize(source);
  const ast=selectPartStatements(linkLibraries(parse(tokens),libraries),partIds);
  const r=generate(ast,{maxBars,version});
  if(r.diagnostics)return {ok:false,diagnostics:r.diagnostics.sort((a,b)=>a.line-b.line)};
  // v6: the warning is only attached when the source uses constructs whose v6 meaning differs (see warnings.mjs); otherwise it is an info note (meta.notes, hidden in the UI)
  const notes=[];
  if(version===6){
   const diff=v6Differences(source);
   if(diff.length)r.meta.warnings.unshift(l10n("ui.af2ab0863638")+diff.join(' / '));
   else notes.push(l10n("ui.6c7147220b8c"));
  }else if(version!==5)r.meta.warnings.unshift(version==null?l10n("ui.543ee0d12a0e"):l10n("ui.84b34d8f0a5b",{p0:(version)}));
  const {inputs,warnings,name,shortName,overlay,kind,forceOverlay,scaleNone}=r.meta;
  return {ok:true,js:r.js,meta:{name,shortName,overlay,inputs,warnings,notes,kind:kind||'indicator',forceOverlay:!!forceOverlay,scaleNone:!!scaleNone,volumeIndependent:!tokens.some((t,i)=>t.v==='volume'||t.v==='import'||t.v==='request'||(t.v==='source'&&tokens[i-1]?.v==='.')||(t.v==='ta'&&tokens[i+1]?.v==='.'&&!new Set(['atr','tr','ema','wma','sma','rma','cross','crossover','crossunder','highest','lowest','change','stdev','rsi','barssince','valuewhen']).has(tokens[i+2]?.v)))}};
 }catch(e){
  if(e instanceof PineError)return {ok:false,diagnostics:[{line:e.line,message:e.message}]};
  return {ok:false,diagnostics:[{line:0,message:l10n("ui.744af32e5729")+(e&&e.message||e)}]};
 }
}
