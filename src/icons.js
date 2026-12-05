// Local outline icons: no font, image download or external dependency.
const paths={
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 moon:'<path d="M20.5 13A8.5 8.5 0 0 1 11 3.5a8.5 8.5 0 1 0 9.5 9.5Z"/>',
 filePlus:'<path d="M14 3H5v18h14V8Zm0 0v5h5M8 14h8m-4-4v8"/>',
 folder:'<path d="M3 7V4h6l3 3h9v4M3 7v13h16l3-9H7l-4 9"/>',
 save:'<path d="M4 3h14l3 3v15H3V3Zm3 0v6h9V3M7 21v-8h10v8"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
 upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',
 tool:'<path d="M8 2h8v8H8ZM8 10v11h8V10M8 14l8-4m-8 8 8-4m-6 7 6-3M8 21h8"/>',
 text:'<path d="M4 4h16M12 4v16m-4 0h8"/>',
 plus:'<path d="M12 4v16M4 12h16"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
 trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
 group:'<rect x="2" y="2" width="20" height="20" rx="2" stroke-dasharray="2 3"/><rect x="6" y="6" width="7" height="7"/><rect x="11" y="11" width="7" height="7"/>',
 ungroup:'<path d="M7 2H2v5m15-5h5v5M2 17v5h5m15-5v5h-5"/><rect x="5" y="5" width="6" height="6"/><rect x="13" y="13" width="6" height="6"/>',
 selectAll:'<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 3"/><path d="m7 12 3 3 7-7"/>',
 selectNone:'<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 3"/><path d="m8 8 8 8m-8 0 8-8"/>',
 boxSelect:'<rect x="3" y="3" width="16" height="16" rx="1" stroke-dasharray="3 3"/><path d="m13 12 6 9 1-5 4-1Z"/>',
 undo:'<path d="M8 4 3 9l5 5M3 9h11a6 6 0 0 1 0 12h-3"/>',
 redo:'<path d="m16 4 5 5-5 5m5-5H10a6 6 0 0 0 0 12h3"/>',
 fit:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M8 8h8v8H8Z"/>',
 pen:'<path d="m4 16-1 5 5-1L21 7l-4-4ZM14 6l4 4M4 16l4 4"/>',
 cube:'<path d="m12 3 9 5v8l-9 5-9-5V8Zm0 10 9-5M12 13 3 8m9 5v8"/>',
 route:'<path d="M5 18V6h14v12H9V10h6v4"/><circle cx="5" cy="20" r="2"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 3h.01"/>',
 edit:'<path d="m14 4 6 6M4 15l-1 6 6-1L21 8l-6-6ZM4 15l5 5"/>',
 eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 eyeOff:'<path d="m3 3 18 18M9 5a12 12 0 0 1 3 0c6 0 10 7 10 7a20 20 0 0 1-4 5M6 6a24 24 0 0 0-4 6s4 7 10 7a12 12 0 0 0 5-1M10 10a3 3 0 0 0 4 4"/>',
 arc:'<path d="M3 18a9 9 0 0 1 18 0m-4-4 4 4 2-5"/><circle cx="3" cy="18" r="1"/>',
 layers:'<path d="m12 3 10 6-10 6L2 9Zm-10 12 10 6 10-6M2 15l10 6 10-6"/>',
 bridge:'<path d="M3 20V9h5v5h8V9h5v11M3 6V3h18v3"/>'
};
export function iconMarkup(name){return '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||paths.plus)+'</svg>';}
export function setButtonLabel(button,text,icon=button.dataset.icon){
 let label=button.querySelector('[data-button-label]');
 if(!label){button.innerHTML=iconMarkup(icon);label=document.createElement('span');label.dataset.buttonLabel='';button.append(label);}
 button.classList.add('action-button');if(icon)button.dataset.icon=icon;label.textContent=text;
}
