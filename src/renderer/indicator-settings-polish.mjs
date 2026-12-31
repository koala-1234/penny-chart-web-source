import {t as l10n} from "./i18n.mjs";
// Presentation only: keep original inputs and their event handlers intact.
import {arrangeIndicatorSettings} from './indicator-settings-sections.mjs';
export function polishIndicatorSettings(panel){
 if(!panel.matches('.oac-indset')||panel.__settingsPolish)return;
 panel.__settingsPolish=true;
 const decorate=()=>{
  const toggle=panel.querySelector('.oac-row[data-key="useCustomColors"] input[type="checkbox"]');
  for(const row of [...panel.querySelectorAll('.oac-row')]){
   if(row.closest('.penny-color-palette')||!row.querySelector('input[type="color"]'))continue;
   if(!/^(customColorsArray|input\d+)$/.test(row.dataset.key||''))continue;
   const rows=[];let next=row;
   while(next?.matches('.oac-row')&&/^(customColorsArray|input\d+)$/.test(next.dataset.key||'')&&next.querySelector('input[type="color"]')){rows.push(next);next=next.nextElementSibling;}
   if(rows.length<2)continue;
   const doc=panel.ownerDocument,box=doc.createElement('section');box.className='penny-color-palette';box.setAttribute('aria-label',l10n("ui.4d8431e4e11f"));
   const title=doc.createElement('div');title.className='penny-color-palette__title';title.textContent=l10n("ui.4d8431e4e11f");
   const help=doc.createElement('p');help.className='penny-color-palette__help';
   const swatches=doc.createElement('div');swatches.className='penny-color-palette__swatches';
   row.before(box);box.append(title,help,swatches);
   rows.forEach((item,i)=>{const name=`${l10n("ui.e51b483f73c1")}${i+1}`;const label=item.querySelector('.oac-row__label');if(label)label.textContent=name;for(const e of item.querySelectorAll('input[type="color"],.oac-color__trigger')){e.setAttribute('aria-label',name);e.title=name+l10n("ui.89843316cc33");}swatches.append(item);});
   const update=()=>{const text=toggle?(toggle.checked?l10n("ui.4b912cb56156"):l10n("ui.02084af74eae")):l10n("ui.bb4f5385b459");if(help.textContent!==text)help.textContent=text;};
   update();toggle?.addEventListener('change',update);
  }
  arrangeIndicatorSettings(panel);
 };
 const observer=new MutationObserver(()=>{observer.disconnect();decorate();observer.observe(panel,{childList:true,subtree:true});});
 decorate();observer.observe(panel,{childList:true,subtree:true});
}
