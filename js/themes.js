// 着せ替え（配色）、時間帯、とっくりちゃんのあいさつ・ひとこと、空っぽのときの挿絵

export const PALETTES = [
  { id: 'sumi', name: '墨と朱', desc: 'いつもの落ち着いた色', sw: ['#1b1917', '#e2604a'] },
  { id: 'sakura', name: '桜', desc: 'やわらかい桜色で可愛く', sw: ['#2a1d22', '#f08ca4'] },
  { id: 'ai', name: '藍', desc: '藍染めのすっきりした青', sw: ['#141a24', '#5b8fd6'] },
  { id: 'izakaya', name: '居酒屋', desc: '赤ちょうちんと飴色の木', sw: ['#1f1510', '#e8a33d'] },
];

export function applyPalette(id) {
  const p = PALETTES.some((x) => x.id === id) ? id : 'sumi';
  if (p === 'sumi') delete document.documentElement.dataset.palette;
  else document.documentElement.dataset.palette = p;
  return p;
}

/** 朝・昼・夕・夜（セラーの灯りとあいさつに使う） */
export function timeOfDay(h = new Date().getHours()) {
  if (h >= 5 && h < 10) return 'morning';
  if (h >= 10 && h < 16) return 'day';
  if (h >= 16 && h < 19) return 'evening';
  return 'night';
}

export function applyTimeOfDay() {
  document.documentElement.dataset.tod = timeOfDay();
}

const GREET = {
  morning: ['おはよう。今日は飲まんでもええ日やで', 'おはよう。昨日のお酒、記録した？'],
  day: ['こんにちは。酒屋さんに寄る予定ある？', 'お昼やね。夜のお酒、もう決めた？'],
  evening: ['おつかれさま。そろそろ一杯どう？', '夕方やね。今日は冷や？燗？'],
  night: ['こんばんは。今夜の一本はなに？', '飲みすぎ注意やで。お水もね'],
};
export const greeting = (tod = timeOfDay()) => pick(GREET[tod]);

// とっくりちゃんをタップしたときのひとこと
const LINES = [
  'ラベルは正面から撮ると、きれいに読めるよ',
  '暗いときは撮影画面のライトを点けてね',
  '日本酒度がプラスなら辛口寄り、マイナスなら甘口寄りやで',
  '同じお酒でも、冷やと燗で別ものになるんよ',
  '「また飲んだ」で、前とくらべられるよ',
  '気になる酒に入れとくと、酒屋さんで迷わへんで',
  'バックアップはときどき LINE に送っとくと安心',
  '和らぎ水（お水）も一緒に飲んでな',
  '瓶を長押しすると、すぐお気に入りにできるよ',
  'くすぐったいって〜',
];
let lastLine = -1;
export function tapLine() {
  let i;
  do i = Math.floor(Math.random() * LINES.length); while (i === lastLine && LINES.length > 1);
  lastLine = i;
  return LINES[i];
}

function pick(a) {
  return a[Math.floor(Math.random() * a.length)];
}

/** 空っぽの棚（記録がまだないとき） */
export const EMPTY_SHELF = `<svg class="illust" viewBox="0 0 320 150" aria-hidden="true">
  <defs><radialGradient id="il-lamp" cx=".5" cy=".3" r=".7"><stop offset="0" stop-color="var(--lamp, #ffd6a0)" stop-opacity=".45"/><stop offset="1" stop-color="var(--lamp, #ffd6a0)" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="160" cy="40" rx="150" ry="70" fill="url(#il-lamp)"/>
  <path d="M158 0v14" stroke="var(--muted)" stroke-width="1.5"/>
  <rect x="146" y="14" width="24" height="30" rx="10" fill="var(--accent)"/>
  <path d="M146 24h24M146 34h24" stroke="#000" stroke-opacity=".2"/>
  <rect x="20" y="118" width="280" height="10" rx="3" fill="#7a4f2e"/>
  <rect x="20" y="128" width="280" height="4" rx="2" fill="#000" opacity=".3"/>
  <g opacity=".35" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="4 4" fill="none">
    <path d="M60 118v-44c0-8 8-10 8-20v-10h12v10c0 10 8 12 8 20v44Z"/>
    <path d="M232 118v-44c0-8 8-10 8-20v-10h12v10c0 10 8 12 8 20v44Z"/>
  </g>
  <path d="M146 118v-44c0-8 8-10 8-20v-10h12v10c0 10 8 12 8 20v44Z" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="4 4"/>
  <text x="160" y="100" text-anchor="middle" font-size="22" fill="var(--accent)" font-family="var(--maru)">＋</text>
</svg>`;

/** 気になる酒が空のとき（酒屋さんの暖簾） */
export const EMPTY_SHOP = `<svg class="illust" viewBox="0 0 320 130" aria-hidden="true">
  <rect x="40" y="10" width="240" height="6" rx="3" fill="#7a4f2e"/>
  <g fill="var(--accent)">
    <path d="M48 16h52v60l-26 6-26-6Z"/><path d="M110 16h52v60l-26 6-26-6Z"/><path d="M172 16h52v60l-26 6-26-6Z"/><path d="M234 16h40v60l-20 6-20-6Z" opacity=".85"/>
  </g>
  <g fill="var(--accent-ink)" font-family="var(--mincho)" font-weight="900" font-size="26" text-anchor="middle">
    <text x="74" y="58">地</text><text x="136" y="58">酒</text><text x="198" y="58">あ</text><text x="254" y="58">り</text>
  </g>
  <rect x="30" y="108" width="260" height="6" rx="3" fill="var(--line-strong)"/>
</svg>`;
