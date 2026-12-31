import {preferencesPanel} from './i18n.mjs';
// Options pass their 환경설정 panel. Other windows (screener) call it with no panel: fill #options-preferences if the page has one.
export function initLanguage(panel=document.querySelector('#options-preferences')){if(!panel||panel.querySelector('[data-ui-language]'))return null;const section=preferencesPanel();section.className='preferences-options';panel.append(section);return section;}
