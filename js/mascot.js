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

// ---------------------------------------------------------------- 徳利の形
// 日本の徳利のいろいろな形。標準から始まり、記録した銘柄が増えると変わり種も選べる。
// 顔・腕・紐などの位置は形ごとに決め、装いはその位置に合わせて動かす（標準の形の座標が基準）。
export const SHAPES = [
  {
    id: 'standard', need: 0, name: '標準', desc: 'ふっくらした定番の燗徳利',
    fill: '#fffaf0', lip: [76, 20, 48, 16], cord: [74, 11], band: [44, 15], face: [100, 165], armL: [48, 174], armR: [152, 174],
    path: 'M84 36H116C116 54 110 62 110 76C110 106 160 120 160 170C160 206 136 224 108 224H92C64 224 40 206 40 170C40 120 90 106 90 76C90 62 84 54 84 36Z',
    shine: 'M60 128C72 114 88 108 90 92',
  },
  {
    id: 'tsurukubi', need: 6, name: '鶴首', desc: '鶴のように細く長い首。青磁の色で',
    fill: '#e4efe6', lip: [85, 4, 30, 14], cord: [70, 8], band: [28, 8.5], face: [100, 172], armL: [52, 182], armR: [148, 182],
    path: 'M92 18H108C108 60 106 96 112 116C140 126 152 146 152 172C152 204 130 224 104 224H96C70 224 48 204 48 172C48 146 60 126 88 116C94 96 92 60 92 18Z',
    shine: 'M64 152C70 136 80 128 90 124',
  },
  {
    id: 'kabura', need: 14, name: '蕪（かぶら）', desc: 'かぶのように低く丸い。粉引のやさしい白',
    fill: '#f6f1e6', lip: [80, 60, 40, 13], cord: [92, 13], band: [78, 14], face: [100, 176], armL: [28, 188], armR: [172, 188], shadow: 76,
    path: 'M86 73H114C114 86 112 94 116 104C160 120 176 150 176 182C176 210 150 224 118 224H82C50 224 24 210 24 182C24 150 40 120 84 104C88 94 86 86 86 73Z',
    shine: 'M44 152C56 132 72 120 86 114',
    deco: '<g fill="#c9bfae" opacity=".55"><circle cx="54" cy="146" r="1.6"/><circle cx="150" cy="150" r="1.3"/><circle cx="64" cy="206" r="1.4"/><circle cx="142" cy="204" r="1.7"/></g>',
  },
  {
    id: 'hyotan', need: 25, name: '瓢箪', desc: 'ひょうたん形。くびれに紐を結んで、飴色の釉で',
    fill: '#f3dcae', lip: [86, 2, 28, 12], cord: [100, 17], band: [52, 31], face: [100, 172], armL: [46, 182], armR: [154, 182],
    path: 'M88 14H112C112 22 114 28 120 34C134 46 134 82 116 96C114 100 116 104 122 108C150 120 158 146 158 170C158 204 132 224 104 224H96C68 224 42 204 42 170C42 146 50 120 78 108C84 104 86 100 84 96C66 82 66 46 80 34C86 28 88 22 88 14Z',
    shine: 'M78 42C72 54 72 70 78 84',
  },
  {
    id: 'kayoi', need: 30, name: '通い徳利', desc: '酒屋さんが量り売りに貸した、屋号入りの徳利',
    fill: '#f1e6cf', lipFill: '#6e4122', lip: [82, 8, 36, 12], cord: [36, 12], band: [24, 12], face: [100, 128], armL: [54, 140], armR: [146, 140], noSeal: true,
    path: 'M88 20H112C112 30 112 36 116 42C134 46 146 56 146 72V204C146 216 136 224 124 224H76C64 224 54 216 54 204V72C54 56 66 46 84 42C88 36 88 30 88 20Z',
    shine: 'M64 92V184',
    deco: `<path d="M40 0H160V58C150 66 142 56 132 62S112 58 102 64S82 56 72 62S52 58 40 62Z" fill="#6e4122" clip-path="url(#tk-body)"/>
      <circle cx="100" cy="186" r="15" fill="none" stroke="#2b2622" stroke-width="3"/>
      <text x="100" y="187" text-anchor="middle" dominant-baseline="central" font-family="'Zen Old Mincho', serif" font-weight="900" font-size="19" fill="#2b2622">酒</text>`,
  },
  {
    id: 'funa', need: 42, name: '舟徳利', desc: '揺れる船でも倒れない、裾の広い形',
    fill: '#fbfaf6', lip: [86, 30, 28, 12], cord: [66, 10], band: [48, 10.5], face: [100, 168], armL: [30, 186], armR: [170, 186], shadow: 92, noSeal: true,
    path: 'M90 42H110C110 60 112 72 118 84C146 128 186 186 190 212C192 220 186 224 178 224H22C14 224 8 220 10 212C14 186 54 128 82 84C88 72 90 60 90 42Z',
    shine: 'M80 100C66 124 52 146 40 172',
    deco: '<path d="M16 212q12-9 24 0t24 0 24 0 24 0 24 0 24 0 24 0" stroke="#2f5fae" stroke-width="2.6" fill="none" clip-path="url(#tk-body)"/>',
  },
  {
    id: 'kaku', need: 60, name: '角徳利', desc: '四角い面に染付の枠。ちょっと変わり種',
    fill: '#f8f6f0', lip: [82, 26, 36, 12], cord: [58, 12], band: [44, 12], face: [100, 158], armL: [52, 170], armR: [148, 170],
    path: 'M88 38H112V62L148 92V214C148 220 144 224 138 224H62C56 224 52 220 52 214V92L88 62Z',
    shine: 'M60 104V200',
    deco: `<path d="M132 80L148 92V214C148 220 144 224 138 224H132Z" fill="#000" opacity=".07"/>
      <rect x="60" y="104" width="80" height="112" rx="5" fill="none" stroke="#2f5fae" stroke-width="2.4" opacity=".7"/>
      <path d="M60 116h80M60 204h80" stroke="#2f5fae" stroke-width="1.4" opacity=".5"/>`,
  },
];
const shapeOf = (id) => SHAPES.find((x) => x.id === id) || SHAPES[0];

// 装いを、標準の形の座標から、その形の位置へ動かす
const at = (dx, dy, body) => `<g transform="translate(${dx.toFixed(1)} ${dy.toFixed(1)})">${body}</g>`;
function place(S) {
  const [lx, ly, lw] = S.lip;
  const hand = [S.armL[0] - 14, S.armL[1] + 16];
  return {
    face: (b) => at(S.face[0] - 100, S.face[1] - 165, b),
    handL: (b) => at(hand[0] - 34, hand[1] - 190, b),
    armR: (b) => at(S.armR[0] - 152, S.armR[1] - 174, b),
    headL: (b) => at(lx - 76, ly - 20, b),
    headR: (b) => at(lx + lw - 124, ly - 20, b),
    headC: (b) => at(0, ly - 20, b),
    // 首まわり：太さに合わせて横に伸び縮み
    neck: (b, y0 = 74, hw0 = 11, y = S.cord[0], hw = S.cord[1]) =>
      `<g transform="translate(100 ${y}) scale(${(hw / hw0).toFixed(3)} 1) translate(-100 ${-y0})">${b}</g>`,
  };
}

function cord(S, color = '#d9573f') {
  const [y, hw] = S.cord;
  const x2 = 100 + hw;
  return `<path d="M${100 - hw} ${y}H${x2}" stroke="${color}" stroke-width="7" stroke-linecap="round"/>
    <path d="M${x2} ${y}l12 10-4 4-8-8M${x2} ${y}l4 15-5 2-3-11" fill="${color}" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
}

function extra(expr, P) {
  if (expr === 'cheers') {
    // おちょこを掲げて乾杯
    return P.armR(`<path d="M152 174q14-6 22-24" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      <path d="M160 132h30l-5 18h-20Z" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M163 137h24" stroke="#5aa8d6" stroke-width="3" stroke-linecap="round"/>
      <path d="M168 120l2-6M178 118v-7M188 121l3-6" stroke="#e8a33d" stroke-width="2.6" stroke-linecap="round"/>`);
  }
  if (expr === 'sleepy') {
    return P.face(`<text x="140" y="112" font-family="system-ui, sans-serif" font-weight="700" font-size="20" fill="${INK}" opacity=".7">z</text>
      <text x="156" y="94" font-family="system-ui, sans-serif" font-weight="700" font-size="14" fill="${INK}" opacity=".5">z</text>`);
  }
  if (expr === 'surprised') {
    return P.face(`<path d="M150 104l8-10M160 116l12-4M146 92l2-12" stroke="#e8a33d" stroke-width="3" stroke-linecap="round"/>`);
  }
  return '';
}

// 季節の装い（内蔵キャラのみ）。春＝桜のかんざし、夏＝うちわ、秋＝もみじ、冬＝マフラー
function outfit(season, S, P) {
  switch (season) {
    case 'spring':
      return P.headL(`<g transform="translate(80 22)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-7" rx="5" ry="7.5" fill="#f8bccb" stroke="${INK}" stroke-width="1.6" transform="rotate(${a})"/>`).join('')}
        <circle r="3" fill="#e8a33d"/></g>`);
    case 'summer':
      return P.handL(`<g transform="rotate(-18 30 196)"><path d="M30 196v24" stroke="#8a5a35" stroke-width="4" stroke-linecap="round"/>
        <circle cx="30" cy="184" r="17" fill="#eaf4fb" stroke="${INK}" stroke-width="2.6"/>
        <path d="M18 186q6-8 12 0t12 0" stroke="#5aa8d6" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`);
    case 'autumn':
      return P.headR(`<path transform="translate(118 18) rotate(20)" d="M0-14l3 7 7-3-3 8 8 2-8 4 3 6-7-2-3 8-3-8-7 2 3-6-8-4 8-2-3-8 7 3Z" fill="#d9573f" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`);
    case 'winter': {
      const [y, hw] = S.cord;
      return `${P.neck(`<path d="M84 70q16 10 32 0l2 12q-18 10-36 0Z" fill="#c8463a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M88 76l2 4M96 78l1 4M104 78l-1 4M112 76l-2 4" stroke="#fffaf0" stroke-width="2" stroke-linecap="round"/>`)}
        ${at(100 + hw - 111, y - 74, `<path d="M112 80l6 26-10 2-4-24" fill="#c8463a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M108 96h8M107 102h9" stroke="#fffaf0" stroke-width="2" stroke-linecap="round"/>`)}`;
    }
    default:
      return '';
  }
}

// 記録した銘柄の数で増えていく装い（内蔵キャラのみ）。need＝着られるようになる銘柄数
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
let shapeId = 'standard';
/** 着せる装いを決める（app.js が設定から呼ぶ） */
export function setOutfit(id) {
  wearing = OUTFITS.some((o) => o.id === id) ? id : 'season';
}
/** 徳利の形を決める（app.js が設定から呼ぶ） */
export function setShape(id) {
  shapeId = shapeOf(id).id;
}

function levelOutfit(id, S, P) {
  const [bandY, bandHw] = S.band;
  switch (id) {
    case 'hachimaki': { // 豆絞り（白地に藍の豆）のはちまき、右で結ぶ
      const x1 = 100 - bandHw, x2 = 100 + bandHw, w = bandHw * 2;
      const dots = [0.17, 0.4, 0.63, 0.86].map((k, i) => `<circle cx="${(x1 + w * k).toFixed(1)}" cy="${bandY + (i % 2 ? 7 : 3)}" r="1.6"/>`).join('');
      return `<path d="M${x1} ${bandY}h${w}v10h${-w}Z" fill="#fff" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <g fill="#2f4f86">${dots}</g>
        ${at(x2 - 115, bandY - 44, `<path d="M115 47q10-8 14 0q-6 4-14 2ZM115 51q12 2 12 12q-8-4-12-10Z" fill="#fff" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`)}`;
    }
    case 'kikizake': // 蝶ネクタイと、蛇の目のきき猪口（左手）
      return `${at(0, S.cord[0] - 74, `<path d="M100 76l-13-7v14ZM100 76l13-7v14Z" fill="#c8463a" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="100" cy="76" r="3.4" fill="#a3362c" stroke="${INK}" stroke-width="2"/>`)}
        ${P.handL(`<g transform="translate(16 172)"><path d="M0 0h28l-3 18H3Z" fill="#fff" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
        <ellipse cx="14" cy="1.5" rx="11" ry="2.6" fill="none" stroke="#2f5fae" stroke-width="2.2"/><ellipse cx="14" cy="1.5" rx="5" ry="1.2" fill="none" stroke="#2f5fae" stroke-width="1.8"/></g>`)}`;
    case 'maekake': { // 紺の前掛け（白抜きの「酒」）
      const top = S.face[1] + 25;
      return `<g clip-path="url(#tk-body)"><path d="M0 ${top}h200v60H0Z" fill="#26375e"/><path d="M0 ${top}h200" stroke="#e8d9b5" stroke-width="3"/></g>
        <circle cx="${S.face[0]}" cy="${top + 17}" r="11" fill="#f4efe4"/><text x="${S.face[0]}" y="${top + 18}" text-anchor="middle" dominant-baseline="central" font-family="'Zen Old Mincho', serif" font-weight="900" font-size="15" fill="#26375e">酒</text>`;
    }
    case 'sugidama': // 杉玉の帽子
      return P.headC(`<circle cx="100" cy="14" r="17" fill="#5f7d3a" stroke="${INK}" stroke-width="2.6"/>
        <path d="M88 8l4 3M96 4l2 4M106 5l-2 4M112 10l-4 2M90 18l4-1M100 13v4M108 18l-4-1M94 24l3-2M106 24l-3-2" stroke="#9cbb5e" stroke-width="2" stroke-linecap="round"/>`);
    case 'shusen': // 金の首紐と、金の扇子（左手）
      return `${cord(S, '#d6a93a')}
        ${P.handL(`<g transform="translate(30 192) rotate(-25)"><path d="M0 0L-26-22A34 34 0 0 1 26-22Z" fill="#f1cf6a" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M0 0L-13-28M0 0V-34M0 0L13-28" stroke="#b9862a" stroke-width="1.6"/><circle r="2.4" fill="${INK}"/></g>`)}
        ${P.face('<path d="M152 112l3-7 3 7 7 3-7 3-3 7-3-7-7-3ZM34 120l2-4 2 4 4 2-4 2-2 4-2-4-4-2Z" fill="#f1cf6a"/>')}`;
    default:
      return '';
  }
}

/** 内蔵キャラ「とっくりちゃん」の SVG。season・outfit・shape を省くと今の季節・設定中の装いと形 */
export function tokkuriSvg(expr = 'normal', season = currentSeason()?.key, outfitId = wearing, shape = shapeId) {
  const S = shapeOf(shape);
  const P = place(S);
  const clip = `tk-body-${S.id}`;
  const fixClip = (t) => t.replaceAll('url(#tk-body)', `url(#${clip})`);
  const [lx, ly, lw, lh] = S.lip;
  const [ax, ay] = S.armL, [bx, by] = S.armR;
  const arms = `<path d="M${ax} ${ay}q-12 4-14 16" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`
    + (expr === 'cheers' ? '' : `<path d="M${bx} ${by}q12 4 14 16" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`);
  return `<svg viewBox="0 -6 200 246" overflow="visible" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${character.name}（${S.name}）">
    <defs><clipPath id="${clip}"><path d="${S.path}"/></clipPath></defs>
    <ellipse cx="100" cy="228" rx="${S.shadow || 54}" ry="7" fill="#000" opacity=".14"/>
    ${arms}
    <rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="${lh / 2}" fill="${S.lipFill || S.fill}" stroke="${INK}" stroke-width="3.4"/>
    <path d="${S.path}" fill="${S.fill}"/>
    ${fixClip(S.deco || '')}
    <path d="${S.path}" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
    <path d="${S.shine}" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".9"/>
    ${outfitId === 'shusen' ? '' : cord(S)}
    ${P.face(`<ellipse cx="70" cy="174" rx="9" ry="6" fill="#f4a3a8" opacity=".85"/>
      <ellipse cx="130" cy="174" rx="9" ry="6" fill="#f4a3a8" opacity=".85"/>
      ${eyes(expr)}
      ${mouth(expr)}
      ${S.noSeal ? '' : `<rect x="120" y="196" width="16" height="16" rx="2.5" fill="#d9573f" transform="rotate(-8 128 204)"/>
      <text x="128" y="205" text-anchor="middle" dominant-baseline="central" transform="rotate(-8 128 204)"
        font-family="'Zen Old Mincho', serif" font-weight="900" font-size="12" fill="#fff">酒</text>`}`)}
    ${fixClip(outfitId === 'season' ? outfit(season, S, P) : levelOutfit(outfitId, S, P))}
    ${extra(expr, P)}
  </svg>`;
}

// ---------------------------------------------------------------- パラパラ漫画
// 1つの表情に複数枚の絵があれば、パラパラ漫画のように切り替える（滑らかでなくてよい）。
// loop: 最後まで行ったら hold ミリ秒止まって最初から ／ once: 1回動いて最後の絵で止まる
export const FLIP = {
  normal: { fps: 5, mode: 'loop', hold: 2200 },
  happy: { fps: 6, mode: 'loop', hold: 900 },
  wink: { fps: 6, mode: 'once' },
  surprised: { fps: 8, mode: 'once' },
  sleepy: { fps: 3, mode: 'loop', hold: 1500 },
  cheers: { fps: 6, mode: 'once' },
};
const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const asList = (v) => (Array.isArray(v) ? v.filter(Boolean) : v ? [v] : []);

function flipHtml(frames, expr, cls, alt) {
  const once = FLIP[expr]?.mode === 'once';
  if (frames.length < 2 || reducedMotion()) {
    // 1枚だけ・動きを減らす設定のときは止め絵（「1回だけ」の場面は決めポーズの最後の絵）
    return `<span class="mascot custom ${cls}"><img src="${frames[once ? frames.length - 1 : 0]}" alt="${alt}"></span>`;
  }
  const f = frames;
  const cfg = FLIP[expr] || FLIP.normal;
  f.forEach(preload);
  return `<span class="mascot custom flip ${cls}" data-frames="${encodeURIComponent(JSON.stringify(f))}" data-fps="${cfg.fps}" data-mode="${cfg.mode}" data-hold="${cfg.hold || 0}"><img src="${f[0]}" alt="${alt}"></span>`;
}

const cache = new Map();
function preload(url) {
  if (cache.has(url) || typeof Image === 'undefined') return;
  const im = new Image();
  im.src = url;
  cache.set(url, im);
}

// 画面にあるパラパラ漫画を、1つのタイマーでまとめて動かす
let ticker = 0;
function tick() {
  const now = performance.now();
  if (document.hidden) return;
  document.querySelectorAll('.mascot.flip').forEach((el) => {
    if (!el.getClientRects().length) return; // 見えていない画面のものは動かさない
    const st = (el._flip ??= { i: 0, next: now + 1000 / el.dataset.fps, frames: JSON.parse(decodeURIComponent(el.dataset.frames)) });
    if (now < st.next) return;
    const last = st.frames.length - 1;
    if (st.i >= last) {
      if (el.dataset.mode === 'once') return; // 最後の絵で止まる
      st.i = 0;
    } else st.i++;
    el.firstElementChild.src = st.frames[st.i];
    st.next = now + 1000 / el.dataset.fps + (st.i === last ? Number(el.dataset.hold) : 0);
  });
}
if (typeof document !== 'undefined' && !ticker) ticker = setInterval(tick, 40);

/** 看板キャラの HTML。expr: normal | happy | wink | surprised | sleepy | cheers */
let custom = null; // { name, urls: { normal: [url…], happy: [url…], … } }
/** 読み込んだキャラに切り替える（null で内蔵のとっくりちゃん／character.js の設定） */
export function setCustomChar(c) {
  custom = c;
}
export const isCustomChar = () => !!custom;
/** その表情の画像の URL（読み込んだキャラのときだけ。なければ normal） */
export const customFrames = (expr = 'normal') => (custom ? asList(custom.urls[expr]).length ? asList(custom.urls[expr]) : asList(custom.urls.normal) : []);
/** 静止画として使う1枚（乾杯などの「1回だけ」の場面は最後の絵＝決めポーズ） */
export const customImage = (expr = 'normal') => {
  const f = customFrames(expr);
  return f.length ? f[FLIP[expr]?.mode === 'once' ? f.length - 1 : 0] : null;
};

export function mascot(expr = 'normal', cls = '') {
  if (custom) return flipHtml(customFrames(expr), expr, cls, custom.name.replace(/[<>&"]/g, ''));
  // character.js に書いた画像（1枚でも、パラパラ用に複数枚の配列でもよい）
  const files = asList(character.images?.[expr]).length ? asList(character.images[expr]) : asList(character.images?.normal);
  if (files.length) return flipHtml(files.map((f) => `assets/characters/${encodeURI(f)}`), expr, cls, character.name);
  return `<span class="mascot ${cls}">${tokkuriSvg(expr)}</span>`;
}

/** キャラと吹き出し */
export function talk(text, expr = 'normal', cls = '') {
  return `<div class="talk ${cls}">${mascot(expr)}<p class="bubble">${text}</p></div>`;
}

export const characterName = character.name;
export const currentCharName = () => custom?.name || character.name;
