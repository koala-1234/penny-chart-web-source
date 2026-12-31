import {t as l10n} from "../i18n.mjs";
// Pine Script v5 parser: tokens -> AST (recursive descent + precedence climbing).
// Statements: Decl{kind,name,init,typ} TupleDecl{names,init} Assign{name,op,value} ExprStmt{expr} If{cond,then,else}
//   For{name,from,to,by,body} ForIn{names,iter,body} While{cond,body} Switch{subject,cases[{test,body}],default} Break Continue
//   FuncDef{name,params[{name,def}],body[]}   bodies are arrays of statements
// Expressions: Num Str Bool Color Ident Unary Binary Ternary Index Member Call{callee,args[{name,value}]} Tuple + (If|Switch|For|While as values)
import {PineError} from './lexer.mjs';
const BIN_PREC={'or':1,'and':2,'==':3,'!=':3,'<':4,'>':4,'<=':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6};
const ASSIGN_OPS=new Set(['=',':=','+=','-=','*=','/=','%=']);
const UNSUPPORTED_STMT={
 import:l10n("ui.9d1d1ddbdbcc"),export:l10n("ui.7917b9eac58c"),
 type:l10n("ui.eb0facb0c7d8"),method:l10n("ui.4aebf738e6ae"),
 library:l10n("ui.01a6c9222902"),enum:l10n("ui.1578b757ebfb")
};
export function parse(tokens){
 let pos=0;
 const peek=(k=0)=>tokens[Math.min(pos+k,tokens.length-1)];
 const next=()=>tokens[pos++];
 const isOp=(v,k=0)=>{const t=peek(k);return t.t==='op'&&t.v===v;};
 const isKw=(v,k=0)=>{const t=peek(k);return t.t==='kw'&&t.v===v;};
 const err=(msg,t=peek())=>{throw new PineError(t.line,msg);};
 const expectOp=v=>{const t=peek();if(t.t==='op'&&t.v===v)return next();err(l10n("ui.aad05c0bd681",{p0:(v),p1:(desc(t))}));};
 const desc=t=>t.t==='eof'?l10n("ui.bf652a2fee36"):t.t==='nl'?l10n("ui.285d7f1eb620"):t.t==='indent'?l10n("ui.cbbf98b66bd0"):t.t==='dedent'?l10n("ui.dd84c1389cb7"):String(t.v);
 function endStmt(){
  const t=peek();
  if(t.t==='nl'){next();return;}
  if(t.t==='op'&&t.v===','){next();return;}   // `a = 1, b = 2` : several statements on one line
  const prev=tokens[pos-1];
  if(t.t==='eof'||t.t==='dedent'||(prev&&prev.t==='dedent'))return;
  err(l10n("ui.70c6598ebe0f",{p0:(desc(t))}));
 }
 function parseBlock(){
  if(peek().t!=='nl')err(l10n("ui.1be74392a706"));
  next();
  if(peek().t!=='indent')err(l10n("ui.623b06eb8ff1"));
  next();
  const body=[];
  while(peek().t!=='dedent'&&peek().t!=='eof')body.push(parseStatement());
  if(peek().t==='dedent')next();
  return body;
 }
 // body of `=>` / switch case: inline expression or indented block
 function parseBodyAfterArrow(){
  if(peek().t==='nl'&&peek(1).t==='indent')return parseBlock();
  const body=[];
  for(;;){body.push(parseStatement());const p=tokens[pos-1];if(!(p&&p.t==='op'&&p.v===','))break;}   // statements separated by commas stay on this line
  return body;
 }
 function matchParen(i){ // index of the ')' matching '(' at i
  let d=0;
  for(let j=i;j<tokens.length;j++){
   const t=tokens[j];
   if(t.t==='op'&&(t.v==='('||t.v==='['))d++;
   else if(t.t==='op'&&(t.v===')'||t.v===']')){d--;if(d===0)return j;}
   else if(t.t==='nl'||t.t==='eof')return -1;
  }
  return -1;
 }
 // typed declaration lookahead: [Type] name '=' ; returns index offset after type or -1
 function typeLen(k=0){
  let i=k;const t=peek(i);
  if(t.t!=='id')return -1;
  i++;
  if(isOp('.',i)&&peek(i+1).t==='id')i+=2;
  if(isOp('<',i)){
   let d=0;
   for(;;){const u=peek(i);if(u.t==='op'&&u.v==='<')d++;else if(u.t==='op'&&u.v==='>'){d--;if(d===0){i++;break;}}else if(!(u.t==='id'||(u.t==='op'&&(u.v==='.'||u.v===','))))return -1;i++;}
  }
  if(isOp('[',i)&&isOp(']',i+1))i+=2;
  return i-k;
 }
 function parseStatement(){
  const t=peek(),line=t.line;
  if(t.t==='kw'){
   switch(t.v){
    case 'if':return parseIf();
    case 'for':return parseFor();
    case 'while':return parseWhile();
    case 'switch':return parseSwitch();
    case 'break':next();endStmt();return {type:'Break',line};
    case 'continue':next();endStmt();return {type:'Continue',line};
    case 'import':{
     // Resolution and exact-version validation belong to the library linker.
     next();let path='';
     while(peek().t!=='nl'&&peek().t!=='eof'&&!(peek().t==='id'&&peek().v==='as'))path+=String(next().v);
     let alias=null;
     if(peek().t==='id'&&peek().v==='as'){next();const a=next();alias=a.v;}
     if(!/^[A-Za-z0-9_]+\/[A-Za-z0-9_]+\/[1-9][0-9]*$/.test(path))err(l10n("ui.d2835a8b24e1")+path,t);
     endStmt();
     return {type:'Import',lib:path,alias,line};
    }
    case 'export':next();return {...parseStatement(),exported:true};
    case 'var':case 'varip':{
     next();
     while(peek().t==='id'&&['series','simple','const','input'].includes(peek().v)&&peek(1).t==='id')next();
     let typ=null;const n=typeLen(0);
     if(n>0&&peek(n).t==='id'&&isOp('=',n+1)){typ=readType(n);}
     const nm=peek();
     if(nm.t!=='id')err(l10n("ui.10b263da3fbe"));
     next();expectOp('=');
     const init=parseExpr();endStmt();
     return {type:'Decl',kind:t.v,name:nm.v,init,typ,line};
    }
   }
  }
  if(t.t==='id'){
   if(['const','simple','series','input'].includes(t.v)&&peek(1).t==='id'){const tl=typeLen(1);if(tl>0&&peek(1+tl).t==='id'&&isOp('=',2+tl)){next();return parseStatement();}}
   if(t.v==='type'&&peek(1).t==='id'&&peek(2).t==='nl')return parseTypeDef();
   if(t.v==='enum'&&peek(1).t==='id'&&peek(2).t==='nl')return parseEnumDef();
   if(t.v==='method'&&peek(1).t==='id'&&isOp('(',2)){next();const f=parseFuncDef();f.isMethod=true;return f;}
   if(UNSUPPORTED_STMT[t.v]&&(peek(1).t==='id'||t.v==='library')&&!isOp('=',1)&&!isOp('(',1)&&t.v!=='type'&&t.v!=='enum'&&t.v!=='method')err(UNSUPPORTED_STMT[t.v]);
   // function definition: name(params) =>
   if(isOp('(',1)){
    const m=matchParen(pos+1);
    if(m>0&&tokens[m+1].t==='op'&&tokens[m+1].v==='=>')return parseFuncDef();
   }
   // typed declaration: Type name =
   const n=typeLen(0);
   if(n>0&&peek(n).t==='id'&&isOp('=',n+1)){
    const typ=readType(n);const nm=next();next();
    const init=parseExpr();endStmt();
    return {type:'Decl',kind:null,name:nm.v,init,typ,line};
   }
   if(peek(1).t==='op'&&ASSIGN_OPS.has(peek(1).v)){
    const nm=next(),op=next().v;
    const val=parseExpr();endStmt();
    if(op==='=')return {type:'Decl',kind:null,name:nm.v,init:val,typ:null,line};
    return {type:'Assign',name:nm.v,op,value:val,line};
   }
  }
  // tuple declaration [a, b] = expr
  if(t.t==='op'&&t.v==='['){
   const m=matchParen(pos);
   if(m>0&&tokens[m+1].t==='op'&&tokens[m+1].v==='='){
    next();const names=[];
    while(!isOp(']')){const x=next();if(x.t!=='id')err(l10n("ui.fd36b8c3e40e"),x);names.push(x.v);if(isOp(','))next();}
    next();next();
    const init=parseExpr();endStmt();
    return {type:'TupleDecl',names,init,line};
   }
  }
  const e=parseExpr();
  if(peek().t==='op'&&ASSIGN_OPS.has(peek().v)){
   if(e.type==='Member'&&peek().v!=='='){const op=next().v,val=parseExpr();endStmt();return {type:'FieldAssign',target:e,op,value:val,line};}
   if(e.type==='Member'){const op=next().v,val=parseExpr();endStmt();return {type:'FieldAssign',target:e,op:':=',value:val,line};}
   err(l10n("ui.3558f7c1feb5"));
  }
  endStmt();
  return {type:'ExprStmt',expr:e,line};
 }
 function readType(n){let s='';for(let i=0;i<n;i++)s+=String(next().v);return s;}
function parseTypeDef(){
  const line=next().line,name=next().v;next();
  if(peek().t!=='indent')err(l10n("ui.18358e9ed340"));next();
  const fields=[];
  while(peek().t!=='dedent'&&peek().t!=='eof'){
   if(peek().t==='nl'){next();continue;}
   while(peek().t==='id'&&['series','simple','const','input','varip','var'].includes(peek().v)&&peek(1).t==='id')next();
   if(isKw('var')||isKw('varip'))next();
   const tl=typeLen(0);
   if(!(tl>0&&peek(tl).t==='id'))err(l10n("ui.a7f77c924a58"));
   const typ=readType(tl),fn=next().v;let def=null;
   if(isOp('=')){next();def=parseExpr();}
   endStmt();fields.push({name:fn,typ,def});
  }
  if(peek().t==='dedent')next();
  return {type:'TypeDef',name,fields,line};
 }
 function parseEnumDef(){
  const line=next().line,name=next().v;next();
  if(peek().t!=='indent')err(l10n("ui.d7223da1a419"));next();
  const fields=[];
  while(peek().t!=='dedent'&&peek().t!=='eof'){
   if(peek().t==='nl'){next();continue;}
   const f=next();if(f.t!=='id')err(l10n("ui.fabe28fd8361"),f);
   let title=f.v;if(isOp('=')){next();const v=next();if(v.t!=='str')err(l10n("ui.ae7ad075abd0"),v);title=v.v;}
   endStmt();fields.push({name:f.v,title});
  }
  if(peek().t==='dedent')next();
  return {type:'EnumDef',name,fields,line};
 }
 function parseFuncDef(){
  const line=peek().line,name=next().v;next();
  const params=[];
  while(!isOp(')')){
   // optional qualifier and type before the name
   while(peek().t==='id'&&['series','simple','const','input'].includes(peek().v)&&peek(1).t==='id')next();
   let a=peek(),typ=null;
   const tl=typeLen(0);
   if(tl>0&&peek(tl).t==='id'){typ=readType(tl);a=peek();}
   if(a.t!=='id')err(l10n("ui.290e1a2ad6e3"));
   next();
   let def=null;if(isOp('=')){next();def=parseExpr();}
   params.push({name:a.v,def,typ});
   if(isOp(','))next();else if(!isOp(')'))err(l10n("ui.cd531eaa83d1"));
  }
  next();expectOp('=>');
  const body=parseBodyAfterArrow();
  return {type:'FuncDef',name,params,body,line};
 }
 function parseIf(){
  const line=next().line;
  const cond=parseExpr();const then=parseBlock();let els=null;
  if(isKw('else')){
   next();
   if(isKw('if'))els=[parseIf()];else els=parseBlock();
  }
  return {type:'If',cond,then,else:els,line};
 }
 function parseFor(){
  const line=next().line;
  if(isOp('[')){
   next();const names=[];
   while(!isOp(']')){const x=next();if(x.t!=='id')err(l10n("ui.12204a83d3d8"),x);names.push(x.v);if(isOp(','))next();}
   next();
   if(!isKw('in'))err(l10n("ui.7160a3bc5c1e"));next();
   const iter=parseExpr();return {type:'ForIn',names,iter,body:parseBlock(),line};
  }
  const nm=next();if(nm.t!=='id')err(l10n("ui.12204a83d3d8"),nm);
  if(isKw('in')){next();const iter=parseExpr();return {type:'ForIn',names:[nm.v],iter,body:parseBlock(),line};}
  expectOp('=');
  const from=parseExpr();
  if(!isKw('to'))err(l10n("ui.775fd706d643"));next();
  const to=parseExpr();let by=null;
  if(isKw('by')){next();by=parseExpr();}
  return {type:'For',name:nm.v,from,to,by,body:parseBlock(),line};
 }
 function parseWhile(){
  const line=next().line;const cond=parseExpr();
  return {type:'While',cond,body:parseBlock(),line};
 }
 function parseSwitch(){
  const line=next().line;
  let subject=null;
  if(peek().t!=='nl')subject=parseExpr();
  if(peek().t!=='nl')err(l10n("ui.4297c3417888"));next();
  if(peek().t!=='indent')err(l10n("ui.1f51ea4e0aef"));next();
  const cases=[];let def=null;
  while(peek().t!=='dedent'&&peek().t!=='eof'){
   if(isOp('=>')){next();def=parseBodyAfterArrow();continue;}
   const test=parseExpr();expectOp('=>');
   cases.push({test,body:parseBodyAfterArrow()});
  }
  if(peek().t==='dedent')next();
  return {type:'Switch',subject,cases,default:def,line};
 }
 // ---- expressions ----
 function parseExpr(){return parseTernary();}
 function parseTernary(){
  const c=parseBin(1);
  if(isOp('?')){
   const line=next().line;const a=parseTernary();expectOp(':');const b=parseTernary();
   return {type:'Ternary',cond:c,a,b,line};
  }
  return c;
 }
 function parseBin(minPrec){
  let l=parseUnary();
  for(;;){
   const t=peek();
   if(!(t.t==='op'||t.t==='kw'))break;
   const pr=BIN_PREC[t.v];
   if(!pr||pr<minPrec)break;
   next();
   const r=parseBin(pr+1);
   l={type:'Binary',op:t.v,l,r,line:t.line};
  }
  return l;
 }
 function parseUnary(){
  const t=peek();
  if((t.t==='op'&&(t.v==='-'||t.v==='+'))||(t.t==='kw'&&t.v==='not')){
   next();const a=parseUnary();return {type:'Unary',op:t.v,arg:a,line:t.line};
  }
  return parsePostfix();
 }
 function isGenericCall(){ // current token '<' after identifier chain, pattern < type, ... > (
  let i=0,d=0;
  for(;;){
   const u=peek(i);
   if(u.t==='op'&&u.v==='<')d++;
   else if(u.t==='op'&&u.v==='>'){d--;if(d===0)return isOp('(',i+1);}
   else if(!(u.t==='id'||(u.t==='op'&&(u.v==='.'||u.v===','||u.v==='['||u.v===']'))))return false;
   i++;if(i>40)return false;
  }
 }
 function parsePostfix(){
  let e=parsePrimary();
  if(e.blockExpr)return e;
  for(;;){
   const t=peek();
   if(t.t!=='op')break;
   if(t.v==='.'){
    next();const n=next();if(n.t!=='id'&&n.t!=='kw')err(l10n("ui.00f7976e171b"),n);
    e={type:'Member',obj:e,prop:n.v,line:t.line};
   }else if(t.v==='['){
    next();const idx=parseExpr();expectOp(']');
    e={type:'Index',obj:e,idx,line:t.line};
   }else if(t.v==='('){
    next();e={type:'Call',callee:e,args:parseArgs(),line:t.line};
   }else if(t.v==='<'&&(e.type==='Member'||e.type==='Ident')&&isGenericCall()){
    let d=0;do{const u=next();if(u.v==='<')d++;else if(u.v==='>')d--;}while(d>0);
   }else break;
  }
  return e;
 }
 function parseArgs(){
  const args=[];
  while(!isOp(')')){
   if(peek().t==='eof')err(l10n("ui.213ff7bc94d6"));
   if((peek().t==='id'||peek().t==='kw')&&isOp('=',1)){
    const n=next();next();args.push({name:n.v,value:parseExpr()});
   }else args.push({name:null,value:parseExpr()});
   if(isOp(','))next();else if(!isOp(')'))err(l10n("ui.da64ca25e6de",{p0:(desc(peek()))}));
  }
  next();return args;
 }
 function parsePrimary(){
  const t=peek();
  switch(t.t){
   case 'num':next();return {type:'Num',v:t.v,line:t.line};
   case 'str':next();return {type:'Str',v:t.v,line:t.line};
   case 'color':next();return {type:'Color',v:t.v,line:t.line};
   case 'id':next();return {type:'Ident',name:t.v,line:t.line};
   case 'kw':
    if(t.v==='true'||t.v==='false'){next();return {type:'Bool',v:t.v==='true',line:t.line};}
    if(t.v==='if'||t.v==='for'||t.v==='while'||t.v==='switch'){const n=t.v==='if'?parseIf():t.v==='for'?parseFor():t.v==='while'?parseWhile():parseSwitch();n.blockExpr=true;return n;}   // a block value ends the statement: no postfix ([ . ( ) after the dedent
    break;
   case 'op':
    if(t.v==='('){next();const e=parseExpr();expectOp(')');return e;}
    if(t.v==='['){
     next();const items=[];
     while(!isOp(']')){items.push(parseExpr());if(isOp(','))next();else if(!isOp(']'))err(l10n("ui.7f52a6758fe5"));}
     next();return {type:'Tuple',items,line:t.line};
    }
    break;
  }
  err(l10n("ui.64c4113ddcd1",{p0:(desc(t))}));
 }
 const body=[];
 while(peek().t!=='eof'){
  if(peek().t==='nl'){next();continue;}
  if(peek().t==='indent'||peek().t==='dedent')err(l10n("ui.e651b1194377"));
  body.push(parseStatement());
 }
 return {type:'Program',body};
}
