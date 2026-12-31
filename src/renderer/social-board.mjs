// Social 0.0.2: the 소셜 sub-tab. One feed of the followed X and Threads accounts (and X lists), newest first, like X's own
// timeline (idea from TheySay; own code). Talks to social-feed.cjs through window.tossDesk.social*.
// Accounts are added and removed in the 옵션 window (its own OS window through popout.mjs), with sign-in, text size and the
// translation language; each post has a 번역 button (Google web translation, only on a click); posts can be bookmarked; a post opens on X / Threads only
// from its small platform badge. Strings live here so the module stands alone.
const KEY='desk.social.v1',SEEN='desk.social.seen.v2',FEED='desk.social.feed.v1',MARKS='desk.social.bookmarks.v1';
const EN=(document.documentElement.lang||'').startsWith('en');
const S=EN?{title:'Social',add:'Add',ph:'@handle · profile, post or list link · several at once',login:'Sign in',in:'signed in',logout:'Sign out',refresh:'Refresh',feed:'Feed',marks:'Bookmarks',manage:'Options',close:'Close',empty:'No accounts yet. Open Options and add X or Threads accounts: a @handle, a profile link, a link to one of their posts, or an X list link.',remove:'Remove',notify:'Notify on new posts',loading:'Loading…',none:'No posts yet.',noneShown:'Every account is hidden.',noMarks:'No bookmarks yet. Press ☆ on a post to keep it here.',mute:'Hide posts with these words (comma separated)',every:'Refresh every',min:'min',pinned:'Pinned',repost:'reposted',video:'Video',openOn:p=>'Open on '+p,settings:'Settings',clear:'Mark all read',newN:n=>n+' new',list:'List',added:n=>n+' added.',dup:'Already added.',more:'Show more',accounts:'Accounts',show:'Show',only:'Only this',showAll:'Show all',hideAll:'Hide all',sec:{add:'Add',acc:'Accounts',login:'Sign-in',view:'Display'},hint:'X needs a sign-in; Threads shows public posts without one. Only X and Threads are accepted.',mark:'Bookmark',unmark:'Remove bookmark',err:'error',updated:'updated',fs:'Text size',tr:'Translate',orig:'Original',trBusy:'Translating…',trTitle:'Translate this post (Google)',trBy:'Translated by Google · click Original to go back',trTo:'Translate into',trHint:'Only the post you press Translate on is sent to Google Translate. Nothing is translated by itself.',secTr:'Translation',secLogin:'Sign-in',signedOut:'not signed in',reset:'Default'}
 :{title:'소셜',add:'추가',ph:'@계정 · 프로필·게시물·리스트 주소 · 여러 개 한 번에',login:'로그인',in:'로그인됨',logout:'로그아웃',refresh:'새로고침',feed:'피드',marks:'북마크',manage:'옵션',close:'닫기',empty:'아직 계정이 없습니다. 옵션에서 X나 스레드 계정을 추가하세요. @계정, 프로필 주소, 그 사람 게시물 주소, X 리스트 주소 모두 됩니다.',remove:'삭제',notify:'새 글 알림',loading:'불러오는 중…',none:'아직 게시물이 없습니다.',noneShown:'모든 계정이 꺼져 있습니다.',noMarks:'북마크가 없습니다. 글의 ☆을 누르면 여기에 모입니다.',mute:'이 단어가 든 글 숨기기 (쉼표로 구분)',every:'자동 새로고침',min:'분',pinned:'고정',repost:'재게시',video:'동영상',openOn:p=>p+'에서 열기',settings:'설정',clear:'모두 읽음',newN:n=>'새 글 '+n,list:'리스트',added:n=>n+'개 추가했습니다.',dup:'이미 추가한 계정입니다.',more:'더 보기',accounts:'계정',show:'보기',only:'이것만',showAll:'모두 보기',hideAll:'모두 끄기',sec:{add:'계정 추가',acc:'계정 목록',login:'로그인',view:'표시'},hint:'X는 로그인이 필요하고, 스레드는 로그인 없이도 공개 게시물이 보입니다. X와 스레드만 받습니다.',mark:'북마크',unmark:'북마크 해제',err:'오류',updated:'갱신',fs:'글씨 크기',tr:'번역',orig:'원문',trBusy:'번역 중…',trTitle:'이 글 번역 (구글)',trBy:'구글 번역 · 원문을 누르면 되돌립니다',trTo:'번역 언어',trHint:'번역 버튼을 누른 글만 구글 번역으로 보냅니다. 저절로 번역되는 글은 없습니다.',secTr:'번역',secLogin:'로그인',signedOut:'로그인 안 됨',reset:'기본값'};
const NAME={x:'X',threads:EN?'Threads':'스레드'};
const STYLE=`
#socialTab{--so-fs:12px;padding:4px 4px 12px;color:#d4d4d8;font-size:12px}
.so-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px}
.so-head h3{margin:0;font-size:13px;font-weight:600;color:#ededed}
.so-new{padding:1px 8px;border-radius:999px;background:#c8463c;color:#fff;font-size:10.5px;line-height:16px;border:0;cursor:pointer}
.so-new:empty{display:none}
.so-sp{flex:1}
.so-seg{display:inline-flex;border:1px solid #2e2e2e;border-radius:6px;overflow:hidden}
.so-seg button{border:0;background:transparent;color:#a1a1a6;font-size:11px;padding:4px 10px;cursor:pointer}
.so-seg button[aria-pressed=true]{background:#2a2a2a;color:#f0f0f0}
.so-btn{border:1px solid #2e2e2e;border-radius:6px;background:transparent;color:#a1a1a6;font-size:11px;padding:4px 8px;cursor:pointer}
.so-btn:hover{color:#ededed}.so-btn[aria-pressed=true]{background:#2a2a2a;color:#f0f0f0}
.so-btn.on{border-color:#2d4a3a;color:#8fd3c0}
.so-btn.warn:hover{color:#ff8a80;border-color:#5a2e2e}
.so-msg{margin:0 0 8px;color:#e3a37a;line-height:1.5}.so-msg:empty{display:none}
.so-msg .so-btn{margin-left:6px}
dialog.so-opt{width:540px;max-width:96vw;max-height:88vh;border:1px solid #2a2a2e;border-radius:10px;background:#141416;color:#d4d4d8;font-size:12px;padding:0;box-sizing:border-box}
dialog.so-opt[data-popout]{border:0;border-radius:0}
dialog.so-opt .so-dhead{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #232325}
dialog.so-opt .so-dhead h3{margin:0;flex:1;font-size:13px;font-weight:600;color:#ededed}
dialog.so-opt .so-dbody{padding:4px 16px 16px}
dialog.so-opt .so-val{min-width:36px;color:#ededed;text-align:right}
dialog.so-opt input[type=range]{flex:1;accent-color:#8fd3c0}
dialog.so-opt .so-acc span.st{color:#85858b;flex:1}
.so-opt h4{margin:12px 0 6px;font-size:11px;font-weight:600;color:#85858b}
.so-opt h4:first-child{margin-top:4px}
.so-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.so-opt input[type=text],.so-opt input:not([type]){box-sizing:border-box;flex:1;min-width:120px;background:#1d1d1f;color:#e4e4e7;border:1px solid rgba(237,237,237,.12);border-radius:6px;padding:4px 8px;font-size:12px}
.so-opt select{background:#1d1d1f;color:#e4e4e7;border:1px solid rgba(237,237,237,.12);border-radius:6px;font-size:12px}
.so-opt label{display:flex;align-items:center;gap:8px;color:#a1a1a6;margin:0}
.so-opt label>span:first-child{min-width:110px}
.so-hint{margin:4px 0 0;color:#6b6b70;font-size:11px;line-height:1.5}
.so-accs{display:flex;flex-direction:column;border:1px solid #232325;border-radius:6px;overflow:hidden}
.so-acc{display:flex;align-items:center;gap:8px;padding:4px 8px;border-bottom:1px solid #1f1f22}
.so-acc:last-child{border-bottom:0}
.so-acc.off{opacity:.5}
.so-acc img{width:22px;height:22px;border-radius:50%;object-fit:cover;background:#222;flex:none}
.so-acc .nm{min-width:0;flex:1 1 auto;line-height:1.25;overflow:hidden}
.so-acc>.so-btn{flex:none}
.so-acc .nm b{display:block;color:#ededed;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.so-acc .nm small{color:#85858b;font-size:10.5px}
.so-acc .nm small.err{color:#e3a37a}
.so-acc input[type=checkbox]{accent-color:#8fd3c0}
.so-ico{border:0;background:transparent;color:#85858b;cursor:pointer;padding:2px 4px;font-size:12px;line-height:1}
.so-ico:hover{color:#ededed}.so-ico[aria-pressed=true]{color:#e3c27a}
.so-feed{display:flex;flex-direction:column;border:1px solid #232325;border-radius:8px;overflow:hidden;background:#121213}
.so-empty{padding:24px 12px;color:#6b6b70;text-align:center;line-height:1.6}
.so-post{display:flex;gap:8px;padding:8px 12px;border-bottom:1px solid #1f1f22;line-height:1.5}
.so-post:last-child{border-bottom:0}
.so-post:hover{background:#161618}.so-post.new{box-shadow:inset 3px 0 0 #8fd3c0;background:#141a18}
.so-av{width:32px;height:32px;border-radius:50%;object-fit:cover;background:#222;flex:none;margin-top:2px}
.so-body{min-width:0;flex:1}
.so-ctx{font-size:calc(var(--so-fs) - 1.5px);color:#85858b;margin:0 0 2px}
.so-hd{display:flex;gap:4px;align-items:center;min-width:0;font-size:calc(var(--so-fs) - 1px);color:#85858b}
.so-hd b{color:#ededed;font-weight:600;font-size:var(--so-fs);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:45%}
.so-hd .h{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.so-hd .pf{font-size:9.5px;padding:0 6px;border-radius:999px;border:1px solid #3a3a3f;background:transparent;color:#c8c8cc;flex:none;cursor:pointer;line-height:15px}
.so-hd .pf:hover{background:#2a2a2e;color:#fff;border-color:#55555a}
.so-hd span.pf{cursor:default}
.so-post[data-platform=threads] .so-hd .pf{color:#c9b8f0;border-color:#3b3350}
.so-hd em{font-style:normal;color:#e3c27a}
.so-hd .t{flex:none}
.so-hd .bm{margin-left:auto;font-size:14px}
.so-body p{margin:2px 0 0;white-space:pre-wrap;word-break:break-word;color:#e4e4e7;font-size:var(--so-fs)}
.so-hd .tr{font-size:10px;padding:0 6px;border-radius:999px;border:1px solid #2f3a4a;background:transparent;color:#9cc0ee;flex:none;cursor:pointer;line-height:15px}
.so-hd .tr:hover{background:#1d2633;color:#cfe0f7}.so-hd .tr[aria-pressed=true]{background:#1d2633;border-color:#3d5470}.so-hd .tr:disabled{opacity:.6;cursor:progress}
.so-body p.trd{color:#d6e2f2}
.so-trnote{margin:2px 0 0;font-size:10px;color:#6b7c93}
.so-quote .so-hd b{font-size:calc(var(--so-fs) - .5px)}
.so-media{display:grid;gap:4px;margin-top:6px;max-width:560px;align-items:start}
.so-media.n2,.so-media.n3,.so-media.n4{grid-template-columns:1fr 1fr}
.so-tile{position:relative;border-radius:10px;overflow:hidden;background:#1e1e21;cursor:zoom-in}
.so-media img{display:block;width:100%;height:auto;max-height:640px;object-fit:contain;background:#0c0c0d}
.so-tile.vid{cursor:default}
.so-tile.vid::after{content:'▶';position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:36px;height:36px;border-radius:50%;background:rgba(0,0,0,.6);color:#fff;font-size:15px;line-height:36px;text-align:center;pointer-events:none}
.so-tile.vid.bare{min-height:120px;display:flex;align-items:flex-end;padding:6px 8px;color:#85858b;font-size:11px}
.so-card{display:flex;gap:8px;align-items:center;margin-top:6px;border:1px solid #2a2a2e;border-radius:10px;overflow:hidden;max-width:560px;color:#a1a1a6;font-size:11px;cursor:pointer}
.so-card img{width:72px;height:56px;object-fit:cover;flex:none;background:#1e1e21}
.so-card span{padding:4px 8px 4px 0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}
.so-quote{margin-top:6px;padding:6px 8px;border:1px solid #2a2a2e;border-radius:10px;max-width:560px}
.so-quote p{color:#c8c8cc}
.so-quote .so-media{max-width:100%}
.so-tk{border:0;padding:0 3px;border-radius:4px;background:rgba(122,167,224,.16);color:#9cc0ee;font:inherit;cursor:pointer}
.so-tk:hover{background:rgba(122,167,224,.3)}
.so-body a{color:#7aa7e0;text-decoration:none}
.so-foot{padding:6px 12px;color:#6b6b70;font-size:10.5px;text-align:center}
.so-lb{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center;cursor:zoom-out}
.so-lb img{max-width:94vw;max-height:92vh;object-fit:contain;box-shadow:0 8px 40px rgba(0,0,0,.6)}
.so-lb button{position:absolute;top:50%;transform:translateY(-50%);border:0;border-radius:50%;width:40px;height:40px;background:rgba(255,255,255,.12);color:#fff;font-size:20px;cursor:pointer}
.so-lb button:hover{background:rgba(255,255,255,.25)}
.so-lb .p{left:16px}.so-lb .n{right:16px}
.so-lb .c{top:16px;right:16px;transform:none;font-size:16px}
:root[data-style=light] dialog.so-opt{background:#fff;color:#1a1c20;border-color:#e2e5ea}
:root[data-style=light] dialog.so-opt .so-dhead h3,:root[data-style=light] dialog.so-opt .so-val,:root[data-style=light] .so-acc .nm b{color:#1a1c20}
:root[data-style=light] dialog.so-opt input,:root[data-style=light] dialog.so-opt select{background:#f6f7f9;color:#1a1c20;border-color:#d5d9e0}
.so-lb small{position:absolute;bottom:12px;left:50%;transform:translateX(-50%);color:#a1a1a6}
`;
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const bridge=()=>window.tossDesk;
const call=async(name,p)=>{const r=await bridge()[name](p);if(!r?.ok)throw Error(r?.error?.message||(EN?'Error':'오류'));return r.data;};
const ago=t=>{const s=(Date.now()-new Date(t))/1e3;if(!Number.isFinite(s))return '';if(s<60)return EN?'now':'방금';if(s<3600)return Math.floor(s/60)+(EN?'m':'분');if(s<86400)return Math.floor(s/3600)+(EN?'h':'시간');if(s<86400*7)return Math.floor(s/86400)+(EN?'d':'일');return new Date(t).toLocaleDateString(EN?'en-US':undefined);};
const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:Array.isArray(d)?(Array.isArray(v)?v:d):{...d,...v};}catch{return d;}};
const srcKey=s=>s.platform+':'+(s.kind==='list'?'list:'+s.id:s.handle);
const srcLabel=s=>s.name||(s.kind==='list'?S.list+' '+s.id:'@'+s.handle);
const srcTarget=s=>s.kind==='list'?{platform:'x',kind:'list',id:s.id}:{platform:s.platform,kind:'user',handle:s.handle};
// X serves each photo in several sizes: the feed asks for a medium one, the full view for the large one
const sized=(src,size)=>/pbs\.twimg\.com\/media\//.test(src||'')?(/[?&]name=/.test(src)?src.replace(/([?&]name=)[^&]+/,'$1'+size):src+(src.includes('?')?'&':'?')+'name='+size):src;
// $NVDA, $BTC, $005930 → buttons; links → open in the browser
const TOKEN=/(\$[A-Za-z][A-Za-z0-9.]{0,9}\b|\$\d{6}\b|https?:\/\/[^\s]+)/g;
function richText(text,onTicker,openUrl){const p=el('p');let at=0;for(const m of text.matchAll(TOKEN)){p.append(text.slice(at,m.index));const t=m[0];
  if(t[0]==='$'){const b=el('button','so-tk',t);b.type='button';b.title=t.slice(1).toUpperCase();b.onclick=e=>{e.stopPropagation();onTicker(t.slice(1).toUpperCase());};p.append(b);}
  else{const a=el('a',null,t.replace(/^https?:\/\//,'').slice(0,40)+(t.length>48?'…':''));a.href='#';a.title=t;a.onclick=e=>{e.preventDefault();e.stopPropagation();openUrl(t);};p.append(a);}
  at=m.index+t.length;}p.append(text.slice(at));return p;}
// an image the page cannot load directly (blocked, expired signature, size not served) comes through the main process once;
// a resized X photo that fails falls back to the size the page itself used
function pic(src,cls,orig){const i=el('img',cls);i.alt='';i.loading='lazy';i.decoding='async';i.referrerPolicy='no-referrer';
 const tries=[...new Set([src,orig].filter(Boolean))];let n=0;
 i.onerror=()=>{if(n<tries.length-1){i.src=tries[++n];return;}if(i.dataset.proxy||!tries.length)return;i.dataset.proxy='1';call('socialImage',{url:tries.at(-1)}).then(d=>{i.src=d;}).catch(()=>{i.style.visibility='hidden';});};
 if(tries[0])i.src=tries[0];return i;}
// full-size view: ← → between the post's photos, Esc or a click closes
function lightbox(list,start){let at=start;const box=el('div','so-lb'),img=el('img'),prev=el('button','p','‹'),next=el('button','n','›'),close=el('button','c','✕'),count=el('small');
 img.referrerPolicy='no-referrer';const show=()=>{const s=list[at];img.onerror=()=>{if(img.src!==s){img.onerror=null;img.src=s;}};img.src=sized(s,'large');count.textContent=list.length>1?(at+1)+' / '+list.length:'';prev.hidden=next.hidden=list.length<2;};
 const go=d=>e=>{e.stopPropagation();at=(at+d+list.length)%list.length;show();};prev.onclick=go(-1);next.onclick=go(1);
 const done=()=>{box.remove();document.removeEventListener('keydown',key,true);};const key=e=>{if(e.key==='Escape'){e.stopPropagation();done();}else if(e.key==='ArrowLeft')go(-1)(e);else if(e.key==='ArrowRight')go(1)(e);};
 close.onclick=e=>{e.stopPropagation();done();};img.onclick=e=>e.stopPropagation();box.onclick=done;document.addEventListener('keydown',key,true);
 box.append(img,prev,next,close,count);document.body.append(box);show();}
function mediaBlock(p){const tiles=[],imgs=p.images||[];imgs.forEach((src,k)=>{const t=el('div','so-tile');t.append(pic(sized(src,imgs.length>1?'small':'medium'),null,src));t.onclick=e=>{e.stopPropagation();lightbox(imgs,k);};tiles.push(t);});
 if(p.hasVideo||p.video){const t=el('div','so-tile vid');if(p.video)t.append(pic(p.video));else{t.classList.add('bare');t.textContent=S.video;}tiles.push(t);}
 if(!tiles.length)return null;const g=el('div','so-media n'+Math.min(4,tiles.length));g.append(...tiles.slice(0,4));return g;}

export function createSocialPanel(parking,{onTicker}={}){
 const style=el('style');style.textContent=STYLE;document.head.append(style);
 const section=el('section','dock-tool-view');section.id='socialTab';section.hidden=true;section.setAttribute('aria-label',S.title);parking.append(section);
 const state=load(KEY,{sources:[],minutes:5,mute:'',view:'feed',fontSize:12,trTo:EN?'en':'ko'});
 // 0.0.0 / 0.0.1 kept one card per account in state.accounts
 if(Array.isArray(state.accounts)){for(const a of state.accounts)if(!(state.sources||[]).some(s=>srcKey(s)===srcKey({...a,kind:'user'})))(state.sources||=[]).push({platform:a.platform,kind:'user',handle:a.handle,notify:!!a.notify});delete state.accounts;delete state.cols;}
 state.sources||=[];delete state.filter;for(const s of state.sources)delete s.show;if(state.view!=='marks')state.view='feed';
 const seen=new Set(load(SEEN,[]));let feed=load(FEED,[]),marks=load(MARKS,[]);
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));localStorage.setItem(SEEN,JSON.stringify([...seen].slice(-2000)));localStorage.setItem(FEED,JSON.stringify(feed.slice(0,250)));localStorage.setItem(MARKS,JSON.stringify(marks));}catch{}};
 // $NVDA → US, $005930 → KRX, $BTC → BTCUSDT on Binance (same rule as leverage-catalog exchangeFor)
 const COIN=/^(BTC|ETH|SOL|XRP|DOGE|BNB|ADA|AVAX|LINK|SUI|TRX|TON|DOT|LTC|BCH|PEPE|SHIB|HYPE)$/;
 const ticker=onTicker||(sym=>{const w=window.grid?.active?.()?.widget;if(!w?.setSymbol)return;if(/^\d{6}$/.test(sym))w.setSymbol(sym,'KRX');else if(COIN.test(sym))w.setSymbol(sym+'USDT','BINANCE');else w.setSymbol(sym,'US');});
 const openUrl=(url,post=false)=>void call('socialOpen',{url,post}).catch(e=>say(e.message));
 // header: 피드 / 북마크, 새로고침, 관리
 const head=el('div','so-head'),title=el('h3',null,S.title),newBtn=el('button','so-new'),seg=el('div','so-seg'),feedBtn=el('button',null,S.feed),marksBtn=el('button'),sp=el('span','so-sp'),refreshAll=el('button','so-btn',S.refresh),optBtn=el('button','so-btn',S.manage);
 for(const b of [newBtn,feedBtn,marksBtn,refreshAll,optBtn])b.type='button';optBtn.setAttribute('aria-haspopup','dialog');seg.append(feedBtn,marksBtn);head.append(title,newBtn,seg,sp,refreshAll,optBtn);
 const msg=el('div','so-msg');msg.setAttribute('role','status');
 const list=el('div','so-feed'),foot=el('div','so-foot');
 // 옵션: a <dialog> in the main page; showModal() pops it out into its own OS window (popout.mjs moves the node, listeners stay).
 // Add / remove accounts, sign-in, display (text size, refresh, muted words), translation language.
 const opt=el('dialog','so-opt');opt.setAttribute('aria-label',S.title+' '+S.manage);
 const dhead=el('header','hd-head so-dhead'),closeBtn=el('button','so-btn hd-x','×');closeBtn.type='button';closeBtn.setAttribute('aria-label',S.close);dhead.append(el('h3',null,S.title+' · '+S.manage),closeBtn);
 const dbody=el('div','so-dbody');opt.append(dhead,dbody);
 const input=el('input'),addBtn=el('button','so-btn',S.add),addMsg=el('div','so-msg');input.placeholder=S.ph;input.setAttribute('aria-label',S.ph);addBtn.type='button';
 const addRow=el('div','so-row');addRow.append(input,addBtn);
 const accs=el('div','so-accs'),logins=el('div','so-accs');
 const every=el('select'),mute=el('input'),clearAll=el('button','so-btn',S.clear);clearAll.type='button';
 every.append(...[2,3,5,10,15,30].map(n=>new Option(n+S.min,String(n))));
 const fs=el('input'),fsVal=el('span','so-val'),fsReset=el('button','so-btn',S.reset);fs.type='range';fs.min='11';fs.max='18';fs.step='1';fs.setAttribute('aria-label',S.fs);fsReset.type='button';
 const fsBox=el('span','so-row');fsBox.style.flex='1';fsBox.append(fs,fsVal,fsReset);
 const trTo=el('select');trTo.append(...[['ko','한국어'],['en','English'],['ja','日本語'],['zh-CN','中文(简体)'],['zh-TW','中文(繁體)']].map(([v,t])=>new Option(t,v)));
 const lab=(label,ctrl)=>{const l=el('label');l.append(el('span',null,label),ctrl);return l;};
 const viewRows=el('div');viewRows.style.cssText='display:grid;gap:8px';viewRows.append(lab(S.fs,fsBox),lab(S.every,every),lab(S.mute,mute),clearAll);clearAll.style.justifySelf='start';
 dbody.append(el('h4',null,S.sec.add),addRow,addMsg,el('p','so-hint',S.hint),el('h4',null,S.sec.acc),accs,el('h4',null,S.secLogin),logins,el('h4',null,S.sec.view),viewRows,el('h4',null,S.secTr),lab(S.trTo,trTo),el('p','so-hint',S.trHint));
 section.append(head,msg,list,foot);document.body.append(opt);
 const say=t=>{msg.textContent=t||'';delete msg.dataset.kind;};
 const openOpt=()=>{paintAccounts(true);paintLogin(true);opt.showModal();input.focus();};
 optBtn.onclick=openOpt;closeBtn.onclick=()=>opt.close();
 const applyFont=()=>{const v=Math.min(18,Math.max(11,Math.round(+state.fontSize||12)));state.fontSize=v;section.style.setProperty('--so-fs',v+'px');fs.value=String(v);fsVal.textContent=v+'px';};
 fs.oninput=()=>{state.fontSize=+fs.value;applyFont();};fs.onchange=()=>{state.fontSize=+fs.value;applyFont();save();};
 fsReset.onclick=()=>{state.fontSize=12;applyFont();save();};
 trTo.onchange=()=>{state.trTo=trTo.value;save();paint();};
 let logged={x:false,threads:false};
 // sign-in: also offered in the feed when an account needs it
 const paintLogin=(force=false)=>{if(!force&&!opt.open)return;logins.replaceChildren();
  for(const k of ['x','threads']){const r=el('div','so-acc'),st=el('span','st',NAME[k]+' · '+(logged[k]?S.in:S.signedOut));
   const b=el('button','so-btn'+(logged[k]?' warn':' on'),logged[k]?S.logout:S.login);b.type='button';b.onclick=()=>void(logged[k]?doLogout(k):doLogin(k));r.append(st,b);logins.append(r);}};
 const doLogout=async k=>{try{logged=await call('socialLogout',{platform:k});paintLogin();}catch(e){say(e.message);}};
 const doLogin=async k=>{try{logged=await call('socialLogin',{platform:k});paintLogin();if(logged[k])for(const s of state.sources)if(s.platform===k)void refresh(s,true);}catch(e){say(e.message);}};
 every.onchange=()=>{state.minutes=+every.value;save();};
 mute.onchange=()=>{state.mute=mute.value;save();paint();};
 const markAll=()=>{for(const p of feed)seen.add(p.key);save();paint();};
 clearAll.onclick=markAll;newBtn.onclick=()=>{state.view='feed';list.firstElementChild?.scrollIntoView({block:'start'});markAll();};
 feedBtn.onclick=()=>{state.view='feed';save();paint();};marksBtn.onclick=()=>{state.view='marks';save();paint();};
 // account list in 옵션
 const live=new Map();   // source key -> {busy,error,code,at}
 const info=s=>{const k=srcKey(s);if(!live.has(k))live.set(k,{busy:false,error:'',code:'',at:0});return live.get(k);};
 const shownSrc=s=>s.show!==false;
 function paintAccounts(force=false){if(!force&&!opt.open)return;accs.replaceChildren();
  if(!state.sources.length){accs.append(el('div','so-empty',EN?'No accounts.':'추가한 계정이 없습니다.'));return;}
  for(const s of state.sources){const k=srcKey(s),i=info(s),r=el('div','so-acc');
   const nm=el('div','nm');nm.append(el('b',null,srcLabel(s)));
   const sub=el('small',i.error?'err':null,(s.kind==='list'?S.list+' '+s.id:'@'+s.handle)+' · '+NAME[s.platform]+(i.busy?' · '+S.loading:i.error?' · '+i.error:i.at?' · '+S.updated+' '+new Date(i.at).toLocaleTimeString(EN?'en-US':[],{hour:'2-digit',minute:'2-digit'}):''));nm.append(sub);
   const rm=el('button','so-btn warn',S.remove);rm.type='button';
   rm.onclick=()=>{state.sources=state.sources.filter(x=>srcKey(x)!==k);feed=feed.map(p=>({...p,src:(p.src||[]).filter(x=>x!==k)})).filter(p=>p.src.length);live.delete(k);save();paintAccounts();paint();};
   r.append(pic(s.avatar),nm,rm);accs.append(r);}}
 function paintErrors(){if(msg.dataset.kind!=='src'&&msg.textContent)return;const bad=state.sources.filter(s=>shownSrc(s)&&info(s).error);msg.replaceChildren();delete msg.dataset.kind;if(!bad.length)return;
  msg.dataset.kind='src';const need=new Set();
  for(const s of bad){const i=info(s);if(i.code==='login')need.add(s.platform);else msg.append(el('div',null,srcLabel(s)+': '+i.error));}
  for(const k of need){const d=el('div',null,NAME[k]+(EN?': sign in to see these posts.':'에 로그인해야 이 계정들 글이 보입니다.'));const b=el('button','so-btn',NAME[k]+' '+S.login);b.type='button';b.onclick=()=>doLogin(k);d.append(b);msg.append(d);}}
 // feed
 const muted=p=>{const words=String(state.mute||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);if(!words.length)return false;const t=(p.text+' '+(p.quote?.text||'')).toLowerCase();return words.some(w=>t.includes(w));};
 const visibleKeys=()=>new Set(state.sources.filter(shownSrc).map(srcKey));
 const marked=key=>marks.some(m=>m.key===key);
 // the account sync (account-sync.mjs) wrote the list
 addEventListener('storage',e=>{if(e.key===MARKS){marks=load(MARKS,[]);paint();}});
 // 번역: only on a click. Hidden when the post is already in the chosen language (by script: Hangul, kana, Han, Latin).
 const SCRIPT={ko:/\p{Script=Hangul}/gu,en:/\p{Script=Latin}/gu,ja:/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/gu,'zh-CN':/\p{Script=Han}/gu,'zh-TW':/\p{Script=Han}/gu};
 const KANA=/[\p{Script=Hiragana}\p{Script=Katakana}]/u;
 const inLang=(text,to)=>{const t=String(text||'').replace(/https?:\/\/\S+|[$@#][\w.]+/g,' '),all=(t.match(/\p{L}/gu)||[]).length;if(!all)return true;
  const re=SCRIPT[to];if(!re)return false;if(to.startsWith('zh')&&KANA.test(t))return false;if(to==='ja'&&!KANA.test(t))return false;
  return (t.match(re)||[]).length/all>0.6;};
 const trCache=new Map();
 const translate=text=>{const to=state.trTo||'ko',k=to+'\n'+text;if(!trCache.has(k)){const job=call('socialTranslate',{text,to}).then(d=>d.text);trCache.set(k,job);job.catch(()=>trCache.delete(k));while(trCache.size>200)trCache.delete(trCache.keys().next().value);}return trCache.get(k);};
 function trButton(parts){const b=el('button','tr',S.tr);b.type='button';b.title=S.trTitle;b.setAttribute('aria-pressed','false');let on=false,note=null;
  b.onclick=async e=>{e.stopPropagation();
   if(on){for(const x of parts)if(x.tr?.isConnected)x.tr.replaceWith(x.el);note?.remove();on=false;b.textContent=S.tr;b.setAttribute('aria-pressed','false');return;}
   b.disabled=true;b.textContent=S.trBusy;
   try{const out=await Promise.all(parts.map(x=>translate(x.text)));
    parts.forEach((x,k)=>{x.tr=richText(out[k],ticker,openUrl);x.tr.classList.add('trd');if(x.el.isConnected)x.el.replaceWith(x.tr);});
    note=el('div','so-trnote',S.trBy);parts[0].tr.after(note);on=true;b.textContent=S.orig;b.setAttribute('aria-pressed','true');}
   catch(err){b.textContent=S.tr;say(err.message);}finally{b.disabled=false;}};
  return b;}
 let shown=60;
 function paint(){const vk=visibleKeys(),inFeed=p=>(p.src||[]).some(k=>vk.has(k))&&!muted(p);
  feedBtn.setAttribute('aria-pressed',String(state.view==='feed'));marksBtn.setAttribute('aria-pressed',String(state.view==='marks'));marksBtn.textContent=S.marks+(marks.length?' '+marks.length:'');
  let unread=0;for(const p of feed)if(!seen.has(p.key)&&inFeed(p))unread++;newBtn.textContent=unread?S.newN(unread):'';
  list.replaceChildren();foot.replaceChildren();paintErrors();
  if(state.view==='marks'){if(!marks.length)list.append(el('div','so-empty',S.noMarks));for(const p of marks)list.append(postRow(p));return;}
  if(!state.sources.length){list.append(el('div','so-empty',S.empty));return;}
  if(!vk.size){list.append(el('div','so-empty',S.noneShown));return;}
  const rows=feed.filter(inFeed);
  if(!rows.length)list.append(el('div','so-empty',[...live.values()].some(i=>i.busy)?S.loading:S.none));
  for(const p of rows.slice(0,shown))list.append(postRow(p));
  if(rows.length>shown){const b=el('button','so-btn',S.more+' ('+(rows.length-shown)+')');b.type='button';b.onclick=()=>{shown+=60;paint();};foot.append(b);}
  else{const at=Math.max(0,...[...live.values()].map(i=>i.at));if(at)foot.textContent=S.updated+' '+new Date(at).toLocaleTimeString(EN?'en-US':[],{hour:'2-digit',minute:'2-digit'});}}
 // avatars load lazily on the source page, so a post may come without one: borrow it from the same person's other posts
 const faceOf=(platform,author)=>{for(const x of feed)if(x.platform===platform&&x.author===author&&x.avatar)return x.avatar;return state.sources.find(s=>s.platform===platform&&s.handle===author)?.avatar||'';};
 // a click on the post only marks it read; the small X / 스레드 badge opens it in the browser
 const badge=(platform,url,onOpen)=>{if(!url)return el('span','pf',NAME[platform]);const b=el('button','pf',NAME[platform]);b.type='button';b.title=S.openOn(NAME[platform]);b.onclick=e=>{e.stopPropagation();onOpen?.();openUrl(url,true);};return b;};
 function postRow(p){const r=el('article','so-post');r.dataset.platform=p.platform;if(state.view==='feed'&&!seen.has(p.key))r.classList.add('new');
  const body=el('div','so-body');r.append(pic(p.avatar||faceOf(p.platform,p.author),'so-av'),body);
  if(p.repostBy)body.append(el('div','so-ctx','↻ @'+p.repostBy+' '+S.repost));
  const hd=el('div','so-hd'),trSlot=el('span');trSlot.style.display='contents';hd.append(el('b',null,p.name||p.author),el('span','h','@'+p.author),trSlot,badge(p.platform,p.url,()=>read(p,r)));if(p.pinned)hd.append(el('em',null,S.pinned));
  const t=el('span','t','· '+ago(p.time));t.dataset.time=p.time;t.title=new Date(p.time).toLocaleString(EN?'en-US':undefined);hd.append(t);
  const bm=el('button','so-ico bm');bm.type='button';const paintBm=()=>{const on=marked(p.key);bm.textContent=on?'★':'☆';bm.title=on?S.unmark:S.mark;bm.setAttribute('aria-pressed',String(on));};paintBm();
  bm.onclick=e=>{e.stopPropagation();if(marked(p.key))marks=marks.filter(m=>m.key!==p.key);else marks.unshift({...p,markedAt:Date.now()});save();paintBm();marksBtn.textContent=S.marks+(marks.length?' '+marks.length:'');if(state.view==='marks')paint();};
  hd.append(bm);body.append(hd);
  const parts=[];if(p.text){const te=richText(p.text,ticker,openUrl);body.append(te);parts.push({el:te,text:p.text});}
  const m=mediaBlock(p);if(m)body.append(m);
  if(p.card&&(p.card.title||p.card.image)){const c=el('div','so-card');if(p.card.image)c.append(pic(p.card.image));c.append(el('span',null,p.card.title||p.card.url));if(p.card.url)c.onclick=e=>{e.stopPropagation();openUrl(p.card.url);};body.append(c);}
  if(p.quote){const q=el('div','so-quote'),qh=el('div','so-hd');qh.append(el('b',null,p.quote.name||p.quote.author||''));if(p.quote.author)qh.append(el('span','h','@'+p.quote.author));if(p.quote.url)qh.append(badge(p.platform,p.quote.url));if(p.quote.time)qh.append(el('span','t','· '+ago(p.quote.time)));
   q.append(qh);if(p.quote.text){const qe=richText(p.quote.text,ticker,openUrl);q.append(qe);parts.push({el:qe,text:p.quote.text});}const qm=mediaBlock(p.quote);if(qm)q.append(qm);body.append(q);}
  if(parts.length&&!parts.every(x=>inLang(x.text,state.trTo||'ko')))trSlot.append(trButton(parts));
  r.onclick=()=>read(p,r);return r;}
 const read=(p,r)=>{if(seen.has(p.key))return;seen.add(p.key);r.classList.remove('new');save();const vk=visibleKeys();let n=0;for(const x of feed)if(!seen.has(x.key)&&(x.src||[]).some(k=>vk.has(k))&&!muted(x))n++;newBtn.textContent=n?S.newN(n):'';};
 // a fuller copy (images loaded, quote found) replaces a thinner one; posts stay newest first
 const weight=x=>(x.images?.length||0)+(x.video?1:0)+(x.quote?1:0)+(x.card?1:0)+(x.text?1:0);
 function merge(k,posts,platform){const byKey=new Map(feed.map(p=>[p.key,p]));const fresh=[];
  for(const x of posts){const key=platform+':'+x.id,o=byKey.get(key);
   if(o){const keep=weight(x)>=weight(o)?{...o,...x}:o;keep.src=[...new Set([...(o.src||[]),k])];keep.key=key;keep.platform=platform;byKey.set(key,keep);}
   else{byKey.set(key,{...x,key,platform,src:[k]});fresh.push(byKey.get(key));}}
  feed=[...byKey.values()].sort((a,b)=>new Date(b.time)-new Date(a.time)).slice(0,400);return fresh;}
 async function refresh(s,force=false){const k=srcKey(s),i=info(s);if(i.busy||(!force&&Date.now()-i.at<state.minutes*60e3-5e3))return;i.busy=true;paintAccounts();
  try{const r=await call('socialFetch',{target:srcTarget(s)});i.at=Date.now();
   if(!r.ok){i.error=r.error;i.code=r.code;}else{i.error='';i.code='';
    if(r.name)s.name=r.name;if(r.avatar)s.avatar=r.avatar;else if(s.kind==='user'&&!s.avatar)s.avatar=r.posts.find(p=>p.author===s.handle&&p.avatar)?.avatar||'';
    const fresh=merge(k,r.posts,s.platform);
    // first look at a source: what is already there is not "new"
    if(!s.primed){for(const p of r.posts)seen.add(s.platform+':'+p.id);s.primed=true;}
    else{const news=fresh.filter(p=>!seen.has(p.key)&&!p.pinned&&!muted(p)&&Date.now()-new Date(p.time)<864e5*2);
     if(news.length&&s.notify&&window.Notification?.permission==='granted'){const p=news[0];new Notification((p.name||'@'+p.author)+' · '+NAME[s.platform],{body:(p.text||p.quote?.text||S.title).slice(0,140),silent:false});}}
    save();}}
  catch(e){i.error=e.message;i.code='';}finally{i.busy=false;paintAccounts();paint();}}
 async function addSources(){addMsg.textContent='';const v=input.value.trim();if(!v)return;
  try{const got=await call('socialParse',{input:v});const add=got.filter(t=>!state.sources.some(s=>srcKey(s)===srcKey(t)));
   if(!add.length){addMsg.textContent=S.dup;return;}
   for(const t of add)state.sources.push({...t,notify:false,show:true});save();input.value='';addMsg.textContent=S.added(add.length);
   paintAccounts();paint();for(const t of add)void refresh(state.sources.find(s=>srcKey(s)===srcKey(t)),true);}
  catch(e){addMsg.textContent=e.message;}}
 addBtn.onclick=addSources;input.onkeydown=e=>{if(e.key==='Enter')void addSources();};
 refreshAll.onclick=()=>{for(const s of state.sources)if(shownSrc(s))void refresh(s,true);};
 // first show loads; afterwards every N minutes while visible (one queue per platform in the main process paces the pages).
 // Hidden accounts are not fetched.
 const visible=()=>!section.hidden&&section.isConnected&&section.offsetParent!==null;
 let started=false;const tick=()=>{if(visible())for(const s of state.sources)if(shownSrc(s))void refresh(s);};setInterval(tick,30e3);
 setInterval(()=>{if(visible())for(const t of list.querySelectorAll('.so-hd .t[data-time]'))t.textContent='· '+ago(t.dataset.time);},60e3);
 section._dockRefresh=async()=>{if(!started){started=true;try{logged=await call('socialStatus');}catch{}paintLogin();}tick();};
 new ResizeObserver(()=>{if(visible()&&!started)void section._dockRefresh();}).observe(section);
 every.value=String(state.minutes||5);mute.value=state.mute||'';trTo.value=state.trTo||'ko';if(!trTo.value)trTo.value=state.trTo='ko';applyFont();paint();save();
 return new Map([['social',section]]);
}
// adds the tab once to existing layouts, after 코인흐름 (or 지표)
export function socialTabPatch(state){
 const FLAG='desk.socialTab.v1';try{if(localStorage.getItem(FLAG))return null;localStorage.setItem(FLAG,'1');}catch{return null;}
 if(!state||(state.panels||[]).includes('social'))return null;
 const order=[...(state.panelOrder||[])].filter(k=>k!=='social'),after=order.includes('coinflow')?'coinflow':'macro',at=order.indexOf(after);order.splice(at<0?order.length:at+1,0,'social');
 return {panels:[...(state.panels||[]),'social'],panelOrder:order,...(Array.isArray(state.panelAddable)?{panelAddable:[...new Set([...state.panelAddable,'social'])]}:{})};
}
