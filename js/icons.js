// Small line icons drawn for this site. S.icon(name) returns inline SVG that takes the text colour.
(function () {
  const S = window.SIEGE;
  const P = {
    boxes: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    operators: '<path d="M4 13a8 8 0 0 1 16 0v3h-3l-2 4H9l-2-4H4z"/><path d="M6.5 11.5h11v3h-11z"/>',
    maps: '<path d="M3 3h18v18H3z"/><path d="M3 10h6M13 10h8M13 3v11M9 14v7M9 14h4"/>',
    missions: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/>',
    fan: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M14 6l4 4M12 20h9"/>',
    solo: '<path d="M5 8h14v11H5z"/><path d="M12 8V4M9 16h6M2 12v4M22 12v4"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/>',
    timer: '<circle cx="12" cy="14" r="8"/><path d="M12 14V9M9 2h6M12 2v4M19 6l-1.5 1.5"/>',
    faq: '<path d="M3 4h18v13h-9l-5 4v-4H3z"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5M12 14.8v.2"/>',
    randomiser: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/><circle cx="12" cy="7" r=".8"/>',
    cards: '<path d="M8 3h12v15H8z"/><path d="M8 6H4v15h12v-3"/><path d="M14 7l3 3.5-3 3.5-3-3.5z"/>',
    tips: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 1 3.5 10.9c-.6.5-1 1.2-1 2.1h-5c0-.9-.4-1.6-1-2.1A6 6 0 0 1 12 3z"/>',
    resources: '<path d="M3 6h6l2 2h10v12H3z"/><path d="M12 11v6M9.5 14.5L12 17l2.5-2.5"/>',
    bomb: '<circle cx="10" cy="14" r="7"/><path d="M15 9l2-2M17 7c0-3 3-4 4-2M10 10.5v4l2.5 1.5"/>',
    hostage: '<circle cx="12" cy="7" r="4"/><path d="M4 21c0-5 4-8 8-8s8 3 8 8"/><path d="M9 17h6"/>',
    control: '<path d="M5 22V3"/><path d="M5 4h13l-3 4.5L18 13H5"/>',
    custom: '<path d="M12 3l2.6 5.8 6.4.6-4.8 4.2 1.4 6.3L12 16.6l-5.6 3.3 1.4-6.3L3 9.4l6.4-.6z"/>',
    att: '<path d="M4 4l11 11M4 4h4M4 4v4M20 4L9 15M20 4h-4M20 4v4M13 17l4-4M7 13l4 4M15 15l5 5M9 15l-5 5"/>',
    def: '<path d="M6 3v5l2 2v7H6v4h12v-4h-2v-7l2-2V3h-3v3h-2V3h-2v3H9V3z"/>'
  };
  S.icon = (name, cls = 'ico') => P[name] ? `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>` : '';
})();
