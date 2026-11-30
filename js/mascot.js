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

// 記録した銘柄の数で増えていく着せ替え（内蔵キャラのみ）。need＝着られるようになる銘柄数
export const OUTFITS = [
  { id: 'season', need: 0, title: '見習い', name: '季節の装い', desc: '桜・うちわ・もみじ・マフラー' },
  { id: 'hachimaki', need: 3, title: '呑み助', name: '豆絞りのはちまき', desc: 'お祭り気分で一杯' },
  { id: 'kikizake', need: 10, title: '利き酒好き', name: '蛇の目のきき猪口', desc: '蝶ネクタイでおめかし' },
  { id: 'maekake', need: 20, title: '酒屋の常連', name: '酒屋の前掛け', desc: '紺に白抜きの「酒」' },
  { id: 'sugidama', need: 35, title: '蔵人', name: '杉玉の帽子', desc: '新酒ができた合図の杉玉' },
  { id: 'shusen', need: 50, title: '酒仙', name: '金の扇子と紐', desc: 'お酒を極めた人の装い' },
];
export const levelOf = (bottles) => {
  let i = 0;
  OUTFITS.forEach((o, k) => { if (bottles >= o.need) i = k; });
  return { level: i + 1, title: OUTFITS[i].title, latest: OUTFITS[i], next: OUTFITS[i + 1] || null };
};
let wearing = 'season';
/** 着せる装いを決める（app.js が設定から呼ぶ） */
export function setOutfit(id) {
  wearing = OUTFITS.some((o) => o.id === id) ? id : 'season';
}

const BODY_PATH = 'M84 36H116C116 54 110 62 110 76C110 106 160 120 160 170C160 206 136 224 108 224H92C64 224 40 206 40 170C40 120 90 106 90 76C90 62 84 54 84 36Z';
function levelOutfit(id) {
  switch (id) {
    case 'hachimaki': // 豆絞り（白地に藍の豆）のはちまき、右で結ぶ
      return `<path d="M85 44h30v10H85Z" fill="#fff" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <g fill="#2f4f86">${[90, 97, 104, 111].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 51 : 47}" r="1.6"/>`).join('')}</g>
        <path d="M115 47q10-8 14 0q-6 4-14 2ZM115 51q12 2 12 12q-8-4-12-10Z" fill="#fff" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
    case 'kikizake': // 蝶ネクタイと、蛇の目のきき猪口（左手）
      return `<path d="M100 76l-13-7v14ZM100 76l13-7v14Z" fill="#c8463a" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="100" cy="76" r="3.4" fill="#a3362c" stroke="${INK}" stroke-width="2"/>
        <g transform="translate(16 172)"><path d="M0 0h28l-3 18H3Z" fill="#fff" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
        <ellipse cx="14" cy="1.5" rx="11" ry="2.6" fill="none" stroke="#2f5fae" stroke-width="2.2"/><ellipse cx="14" cy="1.5" rx="5" ry="1.2" fill="none" stroke="#2f5fae" stroke-width="1.8"/></g>`;
    case 'maekake': // 紺の前掛け（白抜きの「酒」）
      return `<clipPath id="tk-body"><path d="${BODY_PATH}"/></clipPath>
        <g clip-path="url(#tk-body)"><path d="M30 190h140v40H30Z" fill="#26375e"/><path d="M30 190h140" stroke="#e8d9b5" stroke-width="3"/></g>
        <path d="M40 190h120" stroke="${INK}" stroke-width="2.4" fill="none"/>
        <circle cx="100" cy="207" r="11" fill="#f4efe4"/><text x="100" y="208" text-anchor="middle" dominant-baseline="central" font-family="'Zen Old Mincho', serif" font-weight="900" font-size="15" fill="#26375e">酒</text>`;
    case 'sugidama': // 杉玉の帽子
      return `<circle cx="100" cy="14" r="17" fill="#5f7d3a" stroke="${INK}" stroke-width="2.6"/>
        <path d="M88 8l4 3M96 4l2 4M106 5l-2 4M112 10l-4 2M90 18l4-1M100 13v4M108 18l-4-1M94 24l3-2M106 24l-3-2" stroke="#9cbb5e" stroke-width="2" stroke-linecap="round"/>
        <path d="M100 -3v3" stroke="${INK}" stroke-width="2"/>`;
    case 'shusen': // 金の首紐と、金の扇子（左手）
      return `<path d="M89 74H111" stroke="#d6a93a" stroke-width="7" stroke-linecap="round"/>
        <path d="M111 74l12 10-4 4-8-8M111 74l4 15-5 2-3-11" fill="#d6a93a" stroke="#d6a93a" stroke-width="2" stroke-linejoin="round"/>
        <g transform="translate(30 192) rotate(-25)"><path d="M0 0L-26-22A34 34 0 0 1 26-22Z" fill="#f1cf6a" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M0 0L-13-28M0 0V-34M0 0L13-28" stroke="#b9862a" stroke-width="1.6"/><circle r="2.4" fill="${INK}"/></g>
        <path d="M152 112l3-7 3 7 7 3-7 3-3 7-3-7-7-3ZM34 120l2-4 2 4 4 2-4 2-2 4-2-4-4-2Z" fill="#f1cf6a"/>`;
    default:
      return '';
  }
}

/** 内蔵キャラ「とっくりちゃん」の SVG。season を省くと今の季節、outfit を省くと設定中の着せ替え */
export function tokkuriSvg(expr = 'normal', season = currentSeason()?.key, outfitId = wearing) {
  const arms = expr === 'cheers'
    ? `<path d="M48 172q-14 6-16 18" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`
    : `<path d="M48 174q-12 4-14 16M152 174q12 4 14 16" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
  return `<svg viewBox="0 -6 200 246" overflow="visible" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${character.name}">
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
    ${outfitId === 'season' ? outfit(season) : levelOutfit(outfitId)}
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
