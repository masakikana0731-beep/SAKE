// 細い線のアイコン（絵文字の代わり）。色は文字色を引き継ぐ
const P = {
  collection: '<rect x="3.5" y="3.5" width="7" height="9" rx="1"/><rect x="13.5" y="3.5" width="7" height="5.5" rx="1"/><rect x="13.5" y="12" width="7" height="8.5" rx="1"/><rect x="3.5" y="15.5" width="7" height="5" rx="1"/>',
  shutter: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/>',
  journal: '<path d="M5 20.5V4.5a1 1 0 0 1 1-1h12.5v17H6a1 1 0 0 1-1-1Z"/><path d="M9 7.5h6M9 11h6M9 14.5h3.5"/>',
  camera: '<path d="M3.5 8.5a1.5 1.5 0 0 1 1.5-1.5h2.6l1.4-2.2h6l1.4 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18Z"/><circle cx="12" cy="13" r="3.6"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><circle cx="9" cy="9.5" r="1.6"/><path d="m4 17.5 5-4.5 3.5 3 3-2.5 4.5 4"/>',
  flask: '<path d="M9.5 3.5h5M10.5 3.5v5.5L5.2 18.2A1.5 1.5 0 0 0 6.5 20.5h11a1.5 1.5 0 0 0 1.3-2.3L13.5 9V3.5"/><path d="M7.8 14.5h8.4"/>',
  flash: '<path d="M13 3 6 13.5h5L10 21l8-11h-5.2Z"/>',
  wand: '<path d="m4 20 11-11M14 4v3M12.5 5.5h3M19 9v3M17.5 10.5h3M18 3.5v1.5M17.25 4.25h1.5"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  'arrow-left': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
  rotate: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4v4h-4"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5.5 5.5"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5Z"/>',
  external: '<path d="M14 4.5h5.5V10M19.5 4.5 11 13M17 14v5a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V8.5A1.5 1.5 0 0 1 5 7h5"/>',
  heart: '<path d="M12 19.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 6.8a4.3 4.3 0 0 1 7.5 2.7c0 5.4-7.5 10-7.5 10Z"/>',
  bolt: '<path d="M13 3 6 13.5h5L10 21l8-11h-5.2Z"/>',
  send: '<path d="M20.5 3.5 10 14M20.5 3.5 14 20.5l-4-6.5-6.5-4Z"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M4.5 19.5h15"/>',
  upload: '<path d="M12 15.5V4.5M7 9l5-5 5 5M4.5 19.5h15"/>',
  compress: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  refill: '<path d="M8 3.5h8M9 3.5v3c0 1.5-3 3.5-3 7.5v5a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 18 19v-5c0-4-3-6-3-7.5v-3"/><path d="M6 13h12"/>',
  frame: '<rect x="4.5" y="3.5" width="15" height="17" rx="1"/><path d="M8 16.5h8M8 13.5h5"/><rect x="8" y="6.5" width="8" height="4.5"/>',
  edit: '<path d="M14.5 5.5 18.5 9.5M4 20l1-4.5L15.8 4.7a1.5 1.5 0 0 1 2.1 0l1.4 1.4a1.5 1.5 0 0 1 0 2.1L8.5 19Z"/>',
  trash: '<path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l1 13.5h9l1-13.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><circle cx="9" cy="9" r=".9"/><circle cx="15" cy="15" r=".9"/><circle cx="15" cy="9" r=".9"/><circle cx="9" cy="15" r=".9"/>',
  compare: '<path d="M8 4v16M16 4v16"/><path d="M4 9h8M12 15h8"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  rows: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/><circle cx="4.5" cy="6.5" r=".6"/><circle cx="4.5" cy="12" r=".6"/><circle cx="4.5" cy="17.5" r=".6"/>',
  bottle: '<path d="M10.5 2.5h3v3.2c0 1.6 3.5 2.6 3.5 6.3v8.3a1.2 1.2 0 0 1-1.2 1.2H8.2A1.2 1.2 0 0 1 7 20.3V12c0-3.7 3.5-4.7 3.5-6.3Z"/><rect x="9" y="12.5" width="6" height="5" rx=".6"/>',
  'sort-asc': '<path d="M7 19V5M3.5 8.5 7 5l3.5 3.5"/><path d="M13 7h3M13 12h5M13 17h7"/>',
  'sort-desc': '<path d="M7 5v14M3.5 15.5 7 19l3.5-3.5"/><path d="M13 7h7M13 12h5M13 17h3"/>',
  filter: '<path d="M4 5h16l-6.2 7.4v5.4l-3.6 1.7v-7.1Z"/>',
  bookmark: '<path d="M7 3.5h10a1 1 0 0 1 1 1v16l-6-4.2-6 4.2v-16a1 1 0 0 1 1-1Z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  flow: '<rect x="8" y="5" width="8" height="14" rx="1.2"/><path d="M5.5 7.5 3 8.5v7l2.5 1M18.5 7.5l2.5 1v7l-2.5 1"/>',
};

export function icon(name, cls = '') {
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${P[name] || ''}</svg>`;
}

/** HTML 内の <i data-icon="name"></i> を SVG に置き換える */
export function hydrateIcons(root = document) {
  for (const el of root.querySelectorAll('i[data-icon]')) {
    el.outerHTML = icon(el.dataset.icon, el.className);
  }
}
