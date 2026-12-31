// 3.3.23 (user): one colour and one line icon per GICS sector, shared by the compass heatmap, the breadth bell curve and the
// sector comparison chart. `line` is bright (lines and tags on the dark background); `block` is a darker shade of the same hue
// that keeps white text readable.
export const SECTOR_ORDER=['IT','CS','CD','FN','HC','IN','ST','EN','MT','UT','RE'];
export const SECTOR_COLORS={
 IT:{line:'#4f8ff7',block:'#1f4f9e'},CS:{line:'#a978f2',block:'#5a3896'},CD:{line:'#f07a45',block:'#9a4019'},FN:{line:'#e3b23c',block:'#80600f'},
 HC:{line:'#2fc2b0',block:'#146f65'},IN:{line:'#9fb0c4',block:'#4c5b6d'},ST:{line:'#7ccf54',block:'#3c7a20'},EN:{line:'#e8574a',block:'#8f241b'},
 MT:{line:'#c99a62',block:'#6e4c24'},UT:{line:'#e7d84a',block:'#6f6610'},RE:{line:'#ef7ab6',block:'#8f2f62'}};
export const UNCLASSIFIED_COLOR={line:'#8a8a8a',block:'#444'};
export const sectorColor=code=>SECTOR_COLORS[code]||UNCLASSIFIED_COLOR;
// 24-unit stroke icons
export const SECTOR_ICONS={IT:'M7 7h10v10H7zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4',HC:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',FN:'M3 9l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18',CD:'M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2',CS:'M4 5h16v11H9l-5 4z',IN:'M3 21V11l6 4v-4l6 4V5h4v16z',ST:'M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01',EN:'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3z',MT:'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',UT:'M13 2L4 14h7l-1 8 9-12h-7z',RE:'M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6'};
const NS='http://www.w3.org/2000/svg';
// an inline <svg> icon (DOM) or null when the sector has none
export function sectorIcon(code,size=14,color='currentColor'){const d=SECTOR_ICONS[code];if(!d)return null;const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width',size);svg.setAttribute('height',size);svg.setAttribute('aria-hidden','true');svg.classList.add('sector-icon');const p=document.createElementNS(NS,'path');p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke',color);p.setAttribute('stroke-width','2.2');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');svg.append(p);return svg;}
