// Lenient symbol-search helpers shared by the PC search dialog and the Android app.
// - norm():       lower case, no spaces/punctuation ("삼성 전자" = "삼성전자", "S K" = "sk")
// - latinize():   Hangul letter-names -> Latin letters used in the lists (엘지전자 -> lg전자, 에스케이하이닉스 -> sk하이닉스)
// - subsequence(): every typed character appears in order ("삼전" finds 삼성전자 when nothing better matched)
const SPELLINGS=[['에이치엘','hl'],['에이치디','hd'],['오씨아이','oci'],['케이씨씨','kcc'],['에스케이','sk'],['엔에이치','nh'],['엘에스','ls'],['엘지','lg'],['케이비','kb'],['케이티','kt'],['씨제이','cj'],['지에스','gs'],['엔씨','nc'],['디비','db'],['디엘','dl'],['케이지','kg']];
export const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s\-_.·,&()\[\]/'"+]+/g,'');
export function latinize(query){let q=String(query??'').toLowerCase();for(const [hangul,latin] of SPELLINGS)q=q.split(hangul).join(latin);return q;}
export const variants=query=>[...new Set([norm(query),norm(latinize(query))].filter(Boolean))];
export function subsequence(text,query){let i=0;for(const ch of text){if(ch===query[i])i++;if(i===query.length)return true;}return query.length===0;}
const CHO=['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
export const choseong=s=>[...String(s??'')].map(ch=>{const c=ch.charCodeAt(0)-0xAC00;return c>=0&&c<11172?CHO[Math.floor(c/588)]:ch;}).join('');
// Keystroke view of a Hangul text: 코캌 and 코카ㅋ both start 코카콜라 (the syllable being typed), ㅘ = ㅗ+ㅏ, ㄳ = ㄱ+ㅅ.
const JUNG=['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅗㅏ','ㅗㅐ','ㅗㅣ','ㅛ','ㅜ','ㅜㅓ','ㅜㅔ','ㅜㅣ','ㅠ','ㅡ','ㅡㅣ','ㅣ'],JONG=['','ㄱ','ㄲ','ㄱㅅ','ㄴ','ㄴㅈ','ㄴㅎ','ㄷ','ㄹ','ㄹㄱ','ㄹㅁ','ㄹㅂ','ㄹㅅ','ㄹㅌ','ㄹㅍ','ㄹㅎ','ㅁ','ㅂ','ㅂㅅ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
export const jamo=s=>[...String(s??'')].map(ch=>{const c=ch.charCodeAt(0)-0xAC00;return c>=0&&c<11172?CHO[Math.floor(c/588)]+JUNG[Math.floor(c%588/28)]+JONG[c%28]:ch;}).join('');
// Same key for spellings that sound alike: 앤비디아 = 엔비디아, 쉐브론 = 셰브론, 맥도널드 = 맥도날드, 까르푸 = 가르푸.
const SAME_CHO={1:0,4:3,8:7,10:9,13:12},SAME_JUNG={1:5,2:0,3:5,4:0,6:0,7:5,10:5,11:5,12:8,15:5,17:13,18:13,19:20},SAME_JONG={2:1,7:19,20:19,22:19,23:19,24:1,25:19,26:17};
export const soundKey=s=>[...String(s??'')].map(ch=>{const c=ch.charCodeAt(0)-0xAC00;if(c<0||c>=11172)return ch;const a=Math.floor(c/588),b=Math.floor(c%588/28),d=c%28;return String.fromCharCode(0xAC00+(SAME_CHO[a]??a)*588+(SAME_JUNG[b]??b)*28+(SAME_JONG[d]??d));}).join('');
