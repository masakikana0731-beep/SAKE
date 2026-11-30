// 看板キャラ。画像が設定されていればその画像を、なければ内蔵の「とっくりちゃん」（SVG）を表示する。
// 差し替え方は assets/characters/README.md を参照。
import character from './character.js';
import { currentSeason } from './season.js';

const INK = '#2b2622';

function eyes(expr) {
  switch (expr) {
    case 'happy':
    case 'cheers':
      return `<path d="M77 162q7-9 14 0M109 162q7-9 14 0" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
    case 'wink':
      return `<path d="M77 162q7-9 14 0" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
        <ellipse cx="116" cy="160" rx="5" ry="6" fill="${INK}"/><circle cx="117.6" cy="157.8" r="1.8" fill="#fff"/>`;
    case 'surprised':
      return `<circle cx="84" cy="159" r="7" fill="${INK}"/><circle cx="116" cy="159" r="7" fill="${INK}"/>
        <circle cx="86.5" cy="156.5" r="2.4" fill="#fff"/><circle cx="118.5" cy="156.5" r="2.4" fill="#fff"/>`;
    case 'sleepy':
      return `<path d="M77 161h14M109 161h14" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>`;
    default:
      return `<ellipse cx="84" cy="160" rx="5" ry="6" fill="${INK}"/><ellipse cx="116" cy="160" rx="5" ry="6" fill="${INK}"/>
        <circle cx="85.6" cy="157.8" r="1.8" fill="#fff"/><circle cx="117.6" cy="157.8" r="1.8" fill="#fff"/>`;
  }
}

function mouth(expr) {
  switch (expr) {
    case 'happy':
    case 'cheers':
      return `<path d="M92 172q8 10 16 0Z" fill="#c8463a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`;
    case 'surprised':
      return `<ellipse cx="100" cy="176" rx="5" ry="6" fill="#c8463a" stroke="${INK}" stroke-width="2.4"/>`;
    case 'sleepy':
      return `<path d="M95 175q5 3 10 0" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    default:
      return `<path d="M93 172q3.5 4 7 0q3.5 4 7 0" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
}

function extra(expr) {
  if (expr === 'cheers') {
    // おちょこを掲げて乾杯
    return `<path d="M152 150q14-6 22-24" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      <path d="M160 108h30l-5 18h-20Z" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M163 113h24" stroke="#5aa8d6" stroke-width="3" stroke-linecap="round"/>
      <path d="M168 96l2-6M178 94v-7M188 97l3-6" stroke="#e8a33d" stroke-width="2.6" stroke-linecap="round"/>`;
  }
  if (expr === 'sleepy') {
    return `<text x="140" y="112" font-family="system-ui, sans-serif" font-weight="700" font-size="20" fill="${INK}" opacity=".7">z</text>
      <text x="156" y="94" font-family="system-ui, sans-serif" font-weight="700" font-size="14" fill="${INK}" opacity=".5">z</text>`;
  }
  if (expr === 'surprised') {
    return `<path d="M150 104l8-10M160 116l12-4M146 92l2-12" stroke="#e8a33d" stroke-width="3" stroke-linecap="round"/>`;
  }
  return '';
}

// 季節の装い（内蔵キャラのみ）。春＝桜のかんざし、夏＝うちわ、秋＝もみじ、冬＝マフラー
function outfit(season) {
  switch (season) {
    case 'spring':
      return `<g transform="translate(80 22)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-7" rx="5" ry="7.5" fill="#f8bccb" stroke="${INK}" stroke-width="1.6" transform="rotate(${a})"/>`).join('')}
        <circle r="3" fill="#e8a33d"/></g>`;
    case 'summer':
      return `<g transform="rotate(-18 30 196)"><path d="M30 196v24" stroke="#8a5a35" stroke-width="4" stroke-linecap="round"/>
        <circle cx="30" cy="184" r="17" fill="#eaf4fb" stroke="${INK}" stroke-width="2.6"/>
        <path d="M18 186q6-8 12 0t12 0" stroke="#5aa8d6" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`;
    case 'autumn':
      return `<path transform="translate(118 18) rotate(20)" d="M0-14l3 7 7-3-3 8 8 2-8 4 3 6-7-2-3 8-3-8-7 2 3-6-8-4 8-2-3-8 7 3Z" fill="#d9573f" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
    case 'winter':
      return `<path d="M84 70q16 10 32 0l2 12q-18 10-36 0Z" fill="#c8463a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M112 80l6 26-10 2-4-24" fill="#c8463a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M88 76l2 4M96 78l1 4M104 78l-1 4M112 76l-2 4M108 96h8M107 102h9" stroke="#fffaf0" stroke-width="2" stroke-linecap="round"/>`;
    default:
      return '';
  }
}

/** 内蔵キャラ「とっくりちゃん」の SVG。season を省くと今の季節の装い、'none' で装いなし */
export function tokkuriSvg(expr = 'normal', season = currentSeason()?.key) {
  const arms = expr === 'cheers'
    ? `<path d="M48 172q-14 6-16 18" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`
    : `<path d="M48 174q-12 4-14 16M152 174q12 4 14 16" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${character.name}">
    <ellipse cx="100" cy="228" rx="54" ry="7" fill="#000" opacity=".14"/>
    ${arms}
    <rect x="76" y="20" width="48" height="16" rx="8" fill="#fffaf0" stroke="${INK}" stroke-width="3.4"/>
    <path d="M84 36H116C116 54 110 62 110 76C110 106 160 120 160 170C160 206 136 224 108 224H92C64 224 40 206 40 170C40 120 90 106 90 76C90 62 84 54 84 36Z"
          fill="#fffaf0" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
    <path d="M60 128C72 114 88 108 90 92" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".9"/>
    <!-- 首の紐（朱） -->
    <path d="M89 74H111" stroke="#d9573f" stroke-width="7" stroke-linecap="round"/>
    <path d="M111 74l12 10-4 4-8-8M111 74l4 15-5 2-3-11" fill="#d9573f" stroke="#d9573f" stroke-width="2" stroke-linejoin="round"/>
    <!-- ほっぺ -->
    <ellipse cx="70" cy="174" rx="9" ry="6" fill="#f4a3a8" opacity=".85"/>
    <ellipse cx="130" cy="174" rx="9" ry="6" fill="#f4a3a8" opacity=".85"/>
    ${eyes(expr)}
    ${mouth(expr)}
    <!-- 小さな落款 -->
    <rect x="120" y="196" width="16" height="16" rx="2.5" fill="#d9573f" transform="rotate(-8 128 204)"/>
    <text x="128" y="205" text-anchor="middle" dominant-baseline="central" transform="rotate(-8 128 204)"
          font-family="'Zen Old Mincho', serif" font-weight="900" font-size="12" fill="#fff">酒</text>
    ${outfit(season)}
    ${extra(expr)}
  </svg>`;
}

/** 看板キャラの HTML。expr: normal | happy | wink | surprised | sleepy | cheers */
export function mascot(expr = 'normal', cls = '') {
  const img = character.images?.[expr] || character.images?.normal;
  if (img) {
    return `<span class="mascot ${cls}"><img src="assets/characters/${encodeURI(img)}" alt="${character.name}"></span>`;
  }
  return `<span class="mascot ${cls}">${tokkuriSvg(expr)}</span>`;
}

/** キャラと吹き出し */
export function talk(text, expr = 'normal', cls = '') {
  return `<div class="talk ${cls}">${mascot(expr)}<p class="bubble">${text}</p></div>`;
}

export const characterName = character.name;
