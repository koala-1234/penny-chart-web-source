import {t as l10n} from "./i18n.mjs";
import {paintConn,connLegend} from "./conn-state.mjs";
// 2.6.10: 연결 탭을 한 줄짜리 서비스 목록으로 접는다. 무료 키만 쓰는 전제라 요금제·조합 설명은 숨긴다.
// 원래 요소(id, 이벤트)는 그대로 옮기기만 해서 connect-ui / financial-options 동작은 바뀌지 않는다.
export function simplifyConnections(panel){
 const combo=panel.querySelector('#providerCombination')?.closest('.cx-card');if(combo)combo.hidden=true;
 const list=document.createElement('div');list.className='conn-list';
 const item=(name,sub,badge,body)=>{const d=document.createElement('details');d.className='conn-item';const s=document.createElement('summary');s.innerHTML='<b></b><span class="conn-sub"></span>';s.firstChild.textContent=name;s.lastChild.textContent=sub;if(badge)s.append(badge);body.classList.add('conn-body');d.append(s,body);return d;};
 const wrapCard=(card,name,sub)=>{const title=card.querySelector('.cx-title'),badge=title?.querySelector('.cx-badge');title?.remove();card.classList.remove('cx-card');return item(name,sub,badge,card);};
 const cards=[...panel.querySelectorAll(':scope>.cx-card')].filter(c=>c!==combo);
 const broker=cards.find(c=>c.querySelector('#cxBroker')),alpaca=cards.find(c=>c.querySelector('#cxAlpacaKey'));
 if(broker)list.append(wrapCard(broker,l10n("ui.dd42ab9cc2e3"),l10n("ui.0f02cc2d3abe")));
 if(alpaca)list.append(wrapCard(alpaca,'Alpaca',l10n("ui.ef7e24189194")));
 const fin=panel.querySelector(':scope>.financial-options');if(fin)list.append(fin);
 const coin=panel.querySelector('#openUpbitCrypto')?.closest('.op-row');
 if(coin){const hint=coin.nextElementSibling;if(hint?.matches('p.hint'))hint.remove();coin.querySelector('.op-label')?.remove();const badge=document.createElement('span');paintConn(badge,'free');list.append(item(l10n("ui.13468aa80bcb"),l10n("ui.95ebd11ba304"),badge,coin));}
 const foot=panel.querySelector(':scope>.cx-foot');if(foot)foot.textContent=connLegend();
 const anchor=panel.querySelector(':scope>.op-status')||panel.firstElementChild;anchor.after(list);if(foot)list.after(foot);
 return list;
}
