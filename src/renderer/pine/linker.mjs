import {t as l10n} from "../i18n.mjs";
// Link Pine source modules as ASTs, preserving the caller's original source.
import {tokenize,PineError} from './lexer.mjs';
import {parse} from './parser.mjs';

export function linkLibraries(ast,libraries={}){
 const modules=new Map(),loading=new Set(),linked=[];let nextId=0;
 function moduleFor(id,line){
  if(modules.has(id))return modules.get(id);
  if(loading.has(id))throw new PineError(line,l10n("ui.6c0f41b2d66f")+id);
  const source=libraries instanceof Map?libraries.get(id):Object.hasOwn(libraries,id)?libraries[id]:undefined;
  if(typeof source!=='string')throw new PineError(line,l10n("ui.34849003184f")+id+l10n("ui.bfc1839983dd"));
  loading.add(id);
  let tree;try{tree=parse(tokenize(source).tokens);}catch(e){throw new PineError(line,id+': '+e.message);}
  const prefix='__pine_lib_'+nextId+++'_';
  const symbols=new Map(),exports=new Map();
  for(const s of tree.body)if(['FuncDef','TypeDef','EnumDef','Decl'].includes(s.type)){
   symbols.set(s.name,prefix+s.name);if(s.exported)exports.set(s.name,prefix+s.name);
  }
  const aliases=imports(tree);
  const body=transform(tree.body.filter(s=>s.type!=='Import'&&!(s.type==='ExprStmt'&&s.expr?.callee?.name==='library')),symbols,aliases);
  const mod={symbols,exports};modules.set(id,mod);loading.delete(id);linked.push(...body);return mod;
 }
 function imports(tree){
  const aliases=new Map();
  for(const s of tree.body)if(s.type==='Import'&&!/^TradingView\/ta\//.test(s.lib)){
   const alias=s.alias||s.lib.split('/')[1];
   if(aliases.has(alias))throw new PineError(s.line,l10n("ui.84461b02bc83")+alias);
   aliases.set(alias,moduleFor(s.lib,s.line));
  }
  return aliases;
 }
 function transform(body,symbols,aliases){
  const typeName=t=>typeof t==='string'?t.replace(/[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?/g,n=>{
   const [a,b]=n.split('.');if(b&&aliases.has(a)){const v=aliases.get(a).exports.get(b);if(!v)throw new PineError(0,l10n("ui.e5bce4e66bd8")+n);return v;}
   return symbols.get(n)||n;
  }):t;
  function visit(n,locals=new Set(),top=false){
   if(!n||typeof n!=='object')return n;
   if(Array.isArray(n))return block(n,locals);
   if(n.type==='Ident')return {...n,name:!locals.has(n.name)&&symbols.has(n.name)?symbols.get(n.name):n.name};
   if(n.type==='Member'&&n.obj.type==='Ident'&&!locals.has(n.obj.name)&&aliases.has(n.obj.name)){
    const name=aliases.get(n.obj.name).exports.get(n.prop);
    if(!name)throw new PineError(n.line,l10n("ui.e151a9492306")+n.obj.name+'.'+n.prop);
    return {type:'Ident',name,line:n.line};
   }
   if(n.type==='FuncDef'){
    const scope=new Set(n.params.map(p=>p.name));
    return {...n,name:symbols.get(n.name)||n.name,methodName:n.isMethod?n.name:undefined,
     params:n.params.map(p=>({...p,typ:typeName(p.typ),def:visit(p.def,scope)})),body:block(n.body,scope)};
   }
   if(n.type==='TypeDef')return {...n,name:symbols.get(n.name)||n.name,fields:n.fields.map(f=>({...f,typ:typeName(f.typ),def:visit(f.def,locals)}))};
   if(n.type==='EnumDef')return {...n,name:symbols.get(n.name)||n.name};
   const result={...n};
   for(const [k,v]of Object.entries(n)){
    if(k==='typ')result[k]=typeName(v);
    else if(k==='name'&&top&&n.type==='Decl')result[k]=symbols.get(v)||v;
    else if(k==='name'&&n.type==='Assign'&&!locals.has(v))result[k]=symbols.get(v)||v;
    else if(v&&typeof v==='object'){
     const scoped=new Set(locals);
     if(n.type==='For')scoped.add(n.name);
     if(n.type==='ForIn')n.names.forEach(x=>scoped.add(x));
     result[k]=Array.isArray(v)&&['body','then','else','default'].includes(k)?block(v,scoped):visit(v,locals);
    }
   }
   return result;
  }
  function block(stmts,locals){
   const scope=new Set(locals),out=[];
   for(const s of stmts){out.push(visit(s,scope));if(s.type==='Decl')scope.add(s.name);if(s.type==='TupleDecl')s.names.forEach(n=>scope.add(n));}
   return out;
  }
  return body.map(s=>visit(s,new Set(),true));
 }
 const aliases=imports(ast);
 if(!aliases.size)return ast;
 return {...ast,body:[...linked,...transform(ast.body.filter(s=>s.type!=='Import'||/^TradingView\/ta\//.test(s.lib)),new Map(),aliases)]};
}
