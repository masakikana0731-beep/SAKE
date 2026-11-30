// コレクションの表示モード：リスト（並べ替えできる表）／セラー（瓶と棚）／フロー（瓶がスワイプで入れ替わる）
// h = { esc, thumbUrl, displayName, stars, avgRating, lastDate, shortPref, icon, compareMode, compareSel }

export const MODES = [
  { id: 'cellar', label: 'セラー', icon: 'bottle' },
  { id: 'flow', label: 'フロー', icon: 'flow' },
  { id: 'list', label: 'リスト', icon: 'rows' },
];
export const DEFAULT_MODE = 'cellar';

// ---------------------------------------------------------------- 瓶の色
// 実際によくある瓶の色を基本に、種類ごとに色味・濃さを少し変える（派手な色は使わない）。
// clear: 透明系の瓶（中身と背景が透けて見える）
// order: 「瓶の色」で並べ替えるときの順番（濃い色 → 透明）
const GLASS_BY_TYPE = [
  [/純米大吟醸/, { body: '#1e1916', cap: '#b8974f', clear: false, order: 1, name: '焦げ茶' }], // 黒に近い焦げ茶
  [/大吟醸/, { body: '#1f2b39', cap: '#b8974f', clear: false, order: 2, name: '紺' }], // くすんだ紺
  [/純米吟醸/, { body: '#5f7f7a', cap: '#c9c9c4', clear: true, order: 9, name: '青緑（透明）' }], // 薄い青緑の透明瓶
  [/吟醸/, { body: '#6f8f8d', cap: '#c9c9c4', clear: true, order: 10, name: '青緑（透明）' }], // 少し明るい青緑
  [/特別純米/, { body: '#1f3528', cap: '#1b1b1b', clear: false, order: 3, name: '緑' }], // 深い緑
  [/特別本醸造/, { body: '#2a4231', cap: '#1b1b1b', clear: false, order: 4, name: '緑' }], // やや明るい緑
  [/にごり|スパークリング/, { body: '#c9d2cf', cap: '#e8e6df', clear: true, milky: true, order: 12, name: '透明' }], // 透明（中身が白い）
  [/生酒|生詰|生貯蔵|無濾過/, { body: '#a7b6b3', cap: '#d9d6cd', clear: true, order: 11, name: '透明' }], // すりガラス調
  [/古酒/, { body: '#34200f', cap: '#8a6a3a', clear: false, order: 5, name: '茶' }], // 濃い琥珀
  [/純米/, { body: '#45290f', cap: '#2a2a2a', clear: false, order: 6, name: '茶' }], // 茶瓶
  [/本醸造/, { body: '#55331a', cap: '#2a2a2a', clear: false, order: 7, name: '茶' }], // 茶瓶（やや明るめ）
  [/普通酒/, { body: '#663e1e', cap: '#7a1f1a', clear: false, order: 8, name: '茶' }], // 明るめの茶瓶
];
const DEFAULT_GLASS = { body: '#4c2e15', cap: '#2a2a2a', clear: false, order: 6.5, name: '茶' };

const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
const hsl = (h, s, l) => `hsl(${h.toFixed(1)} ${(s * 100).toFixed(1)}% ${(Math.max(0, Math.min(1, l)) * 100).toFixed(1)}%)`;

/** お酒の種類から瓶の色を決め、1本ずつ明るさと色味をほんの少しずらす */
export function glassFor(r) {
  const base = GLASS_BY_TYPE.find(([re]) => re.test(r.type || ''))?.[1] || DEFAULT_GLASS;
  const k = hash(r.id);
  const [h, s, l] = hexToHsl(base.body);
  const dl = ((k % 7) - 3) * 0.012; // 明るさ ±3.6%
  const dh = (((k >> 3) % 5) - 2) * 2; // 色相 ±4°
  const L = l + dl, H = h + dh;
  return {
    ...base,
    body: hsl(H, s, L),
    shade: hsl(H, Math.min(1, s * 1.1), L - (base.clear ? 0.12 : 0.06)),
    deep: hsl(H, Math.min(1, s * 1.15), L - (base.clear ? 0.22 : 0.11)), // 胴の両端（光が届かない側）
    lit: hsl(H, s * 0.95, L + (base.clear ? 0.12 : 0.09)), // 光が当たる側
    rim: hsl(H, s * 0.8, L + (base.clear ? 0.2 : 0.14)), // 輪郭に回り込む反射光
  };
}

export const glassName = (r) => glassFor(r).name;
/** 瓶の色の名前 → 並び順（濃い色から） */
export const glassOrderOf = (name) => Math.min(
  ...GLASS_BY_TYPE.filter(([, g]) => g.name === name).map(([, g]) => g.order),
  name === DEFAULT_GLASS.name ? DEFAULT_GLASS.order : 99,
);

// 瓶の形（一升瓶）。胴は x=10〜90 の円筒、肩から首へ細くなる
const BODY = 'M38 38h24c0 10 1 18 4 30c6 26 24 40 24 82v132c0 9-7 16-16 16H26c-9 0-16-7-16-16V150c0-42 18-56 24-82c3-12 4-20 4-30Z';

export function bottleHtml(r, h, { tag = true } = {}) {
  const g = glassFor(r);
  const id = `g${hash(r.id).toString(36)}`;
  const clear = g.clear;
  return `<span class="bottle${clear ? ' clear' : ''}${g.milky ? ' milky' : ''}">
    <svg class="bottle-shape" viewBox="0 0 100 300" aria-hidden="true">
      <defs>
        <!-- 円筒の陰影：左から光が当たり、右へ回り込むほど暗くなる -->
        <linearGradient id="${id}b" x1="0" x2="1">
          <stop offset="0" stop-color="${g.deep}"/>
          <stop offset=".1" stop-color="${g.shade}"/>
          <stop offset=".27" stop-color="${g.lit}"/>
          <stop offset=".42" stop-color="${g.body}"/>
          <stop offset=".7" stop-color="${g.shade}"/>
          <stop offset=".9" stop-color="${g.deep}"/>
          <stop offset="1" stop-color="${g.rim}"/>
        </linearGradient>
        <!-- 肩に上から当たる光 -->
        <radialGradient id="${id}s" cx=".34" cy=".3" r=".42">
          <stop offset="0" stop-color="#fff" stop-opacity="${clear ? '.34' : '.22'}"/>
          <stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </radialGradient>
        <!-- 下にいくほど少し暗く（床の影） -->
        <linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1">
          <stop offset=".55" stop-color="#000" stop-opacity="0"/>
          <stop offset="1" stop-color="#000" stop-opacity="${clear ? '.22' : '.3'}"/>
        </linearGradient>
        <!-- 縦に走るガラスの映り込み -->
        <linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/>
          <stop offset=".15" stop-color="#fff" stop-opacity="${clear ? '.7' : '.5'}"/>
          <stop offset=".8" stop-color="#fff" stop-opacity="${clear ? '.45' : '.28'}"/>
          <stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
        <!-- キャップの金属感 -->
        <linearGradient id="${id}c" x1="0" x2="1">
          <stop offset="0" stop-color="#000" stop-opacity=".45"/>
          <stop offset=".3" stop-color="#fff" stop-opacity=".45"/>
          <stop offset=".55" stop-color="#fff" stop-opacity="0"/>
          <stop offset="1" stop-color="#000" stop-opacity=".5"/>
        </linearGradient>
      </defs>

      <!-- キャップ -->
      <rect x="38" y="2" width="24" height="30" rx="4" fill="${g.cap}"/>
      <rect x="38" y="2" width="24" height="30" rx="4" fill="url(#${id}c)"/>
      <path d="M39 8h22M39 13h22M39 18h22" stroke="#000" stroke-opacity=".16" stroke-width="1"/>
      <rect x="37" y="26" width="26" height="6" rx="2" fill="${g.cap}"/>
      <rect x="37" y="26" width="26" height="6" rx="2" fill="#000" opacity=".28"/>
      <rect x="35.5" y="32" width="29" height="7" rx="3" fill="${g.shade}"/>
      <rect x="35.5" y="32" width="29" height="7" rx="3" fill="url(#${id}c)" opacity=".6"/>

      <!-- 胴 -->
      <path d="${BODY}" fill="url(#${id}b)" ${clear ? 'fill-opacity=".86"' : ''}/>
      ${g.milky ? '<path d="M12 150h76v132c0 9-7 16-16 16H28c-9 0-16-7-16-16Z" fill="#f4f1ea" opacity=".5"/>' : ''}
      ${clear && !g.milky ? `<path d="M12 152h76" stroke="${g.rim}" stroke-opacity=".7" stroke-width="1.2"/><path d="M12 152h76v130c0 9-7 16-16 16H28c-9 0-16-7-16-16Z" fill="${g.deep}" opacity=".18"/>` : ''}
      <path d="${BODY}" fill="url(#${id}s)"/>
      <path d="${BODY}" fill="url(#${id}v)"/>

      <!-- 映り込み：左の太い光と、右の細い返り -->
      <path d="M43 42c0 14 0 22-3 32c-6 24-20 38-20 78v122" stroke="url(#${id}h)" stroke-width="5.5" fill="none" stroke-linecap="round"/>
      <path d="M22 140v128" stroke="#fff" stroke-opacity="${clear ? '.28' : '.14'}" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M83 150v118" stroke="#fff" stroke-opacity="${clear ? '.35' : '.2'}" stroke-width="2.2" stroke-linecap="round"/>

      <!-- ガラスの厚み：輪郭の反射と、底の厚い部分 -->
      <path d="${BODY}" fill="none" stroke="${g.rim}" stroke-opacity="${clear ? '.55' : '.35'}" stroke-width="1"/>
      <path d="M12 288c6 7 20 9 38 9s32-2 38-9" stroke="#fff" stroke-opacity="${clear ? '.35' : '.18'}" stroke-width="1.4" fill="none"/>
      <path d="M14 292c8 5 20 6 36 6s28-1 36-6v-6c-8 5-20 6-36 6s-28-1-36-6Z" fill="#000" opacity="${clear ? '.18' : '.3'}"/>
    </svg>
    <img class="bottle-label" src="${h.thumbUrl(r)}" alt="" loading="lazy">
    ${tag ? `<span class="bottle-tag">${h.esc(h.displayName(r))}</span>` : ''}
    ${r.fav ? `<span class="bottle-fav">${h.icon('heart')}</span>` : ''}
  </span>`;
}

// ---------------------------------------------------------------- 並べ替え（全モード共通）
// kind: text（五十音）| num（数値）| order（決まった順番：産地は北から南、種類は格付け順）
// dir: 最初に選んだときの向き
export const SORTS = [
  { key: 'last', label: '飲んだ日', kind: 'text', dir: 'desc', words: ['古い順', '新しい順'], get: (r, h) => h.lastDate(r) },
  { key: 'created', label: '登録日', kind: 'num', dir: 'desc', words: ['古い順', '新しい順'], get: (r) => r.createdAt || 0 },
  { key: 'name', label: '銘柄', kind: 'text', dir: 'asc', words: ['あ→ん', 'ん→あ'], get: (r) => r.name || '' },
  { key: 'brewery', label: '酒蔵', kind: 'text', dir: 'asc', words: ['あ→ん', 'ん→あ'], get: (r) => r.brewery || '' },
  { key: 'type', label: '種類', kind: 'order', dir: 'asc', words: ['大吟醸から', '普通酒から'], get: (r, h) => (r.type ? h.typeOrder(r.type) : null) },
  { key: 'pref', label: '産地', kind: 'order', dir: 'asc', words: ['北から', '南から'], get: (r, h) => (r.pref ? h.prefOrder(r.pref) : null) },
  { key: 'polish', label: '精米歩合', kind: 'num', dir: 'asc', words: ['よく磨いた順', '磨きが少ない順'], get: (r) => r.polish },
  { key: 'abv', label: '度数', kind: 'num', dir: 'desc', words: ['低い順', '高い順'], get: (r) => r.abv },
  { key: 'rating', label: '評価', kind: 'num', dir: 'desc', words: ['低い順', '高い順'], get: (r, h) => h.avgRating(r) || null },
  { key: 'count', label: '飲んだ回数', kind: 'num', dir: 'desc', words: ['少ない順', '多い順'], get: (r) => r.tastings?.length || 0 },
  { key: 'glass', label: '瓶の色', kind: 'num', dir: 'asc', words: ['濃い色から', '淡い色から'], get: (r) => glassFor(r).order },
];
export const DEFAULT_SORT = { key: 'last', dir: 'desc' };
export const sortDef = (key) => SORTS.find((x) => x.key === key) || SORTS[0];

export function sortRecords(list, sort, h) {
  const def = sortDef(sort.key);
  const dir = sort.dir === 'asc' ? 1 : -1;
  const val = new Map(list.map((r) => [r, def.get(r, h)]));
  return [...list].sort((a, b) => {
    const va = val.get(a), vb = val.get(b);
    const ea = va === null || va === undefined || va === '', eb = vb === null || vb === undefined || vb === '';
    if (ea || eb) return ea === eb ? (b.createdAt || 0) - (a.createdAt || 0) : ea ? 1 : -1; // 空欄はいつも最後
    const c = def.kind === 'text' ? String(va).localeCompare(String(vb), 'ja') : va - vb;
    return c * dir || (b.createdAt || 0) - (a.createdAt || 0);
  });
}

// リストの列（見出しをタップすると、その項目で並べ替える）
export const TABLE_COLS = [
  { key: 'name', label: '銘柄', text: true },
  { key: 'type', label: '種類', text: true },
  { key: 'pref', label: '産地', text: true },
  { key: 'polish', label: '精米' },
  { key: 'abv', label: '度数' },
  { key: 'rating', label: '評価' },
  { key: 'count', label: '回数' },
  { key: 'last', label: '最終' },
];

export function tableHtml(list, h, sort) {
  const head = TABLE_COLS.map((c) => {
    const on = c.key === sort.key;
    const arrow = on ? (sort.dir === 'asc' ? '▲' : '▼') : '';
    return `<th scope="col" class="${c.text ? '' : 'num'}${on ? ' on' : ''}" aria-sort="${on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">
      <button type="button" data-sort="${c.key}">${c.label}<i>${arrow}</i></button></th>`;
  }).join('');
  const rows = list.map((r) => {
    const n = r.tastings?.length || 0;
    const avg = h.avgRating(r);
    const sel = h.compareSel.has(r.id);
    return `<tr data-id="${h.esc(r.id)}" class="${sel ? 'selected' : ''}" tabindex="0">
      <th scope="row"><span class="t-name">
        ${h.compareMode ? `<span class="pick-dot">${sel ? h.icon('check') : ''}</span>` : ''}
        <img src="${h.thumbUrl(r)}" alt="" loading="lazy">
        <span><b>${h.esc(h.displayName(r))}</b>${r.fav ? `<i class="t-fav">${h.icon('heart')}</i>` : ''}<small>${h.esc(r.brewery || (r.quick ? '詳細未入力' : ''))}</small></span>
      </span></th>
      <td>${h.esc(r.type || '—')}</td>
      <td>${h.esc(r.pref ? h.shortPref(r.pref) : '—')}</td>
      <td class="num">${r.polish != null ? r.polish + '%' : '—'}</td>
      <td class="num">${r.abv != null ? r.abv + '%' : '—'}</td>
      <td class="num">${avg ? avg.toFixed(1) : '—'}</td>
      <td class="num">${n}</td>
      <td class="num">${h.esc(h.lastDate(r).slice(2).replace(/-/g, '.'))}</td>
    </tr>`;
  }).join('');
  return `<div class="table-scroll"><table class="label-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

// ---------------------------------------------------------------- セラー（瓶に貼って棚に並べる）
export function cellarHtml(list, h, cols) {
  const rows = [];
  for (let i = 0; i < list.length; i += cols) rows.push(list.slice(i, i + cols));
  return `<div class="cellar-lamps" aria-hidden="true"><i></i><i></i></div>` + rows.map((row, ri) => `
    <div class="shelf" style="--cols:${cols}">
      ${row.map((r, ci) => `<button class="bottle-slot" style="--i:${Math.min(ri * cols + ci, 20)}" data-id="${h.esc(r.id)}" aria-label="${h.esc(h.displayName(r))}">${bottleHtml(r, h)}</button>`).join('')}
    </div>`).join('');
}

export const cellarCols = (width) => (width < 520 ? 3 : width < 720 ? 4 : 5);

// ---------------------------------------------------------------- フロー（瓶がスワイプで入れ替わる）
export function flowHtml(list, h) {
  return `
    <div class="flow-bg" aria-hidden="true"><img id="flow-bg" alt=""></div>
    <div class="flow-floor" aria-hidden="true"></div>
    <div class="flow-track" id="flow-track" tabindex="0" aria-label="瓶を左右にスワイプ">
      ${list.map((r, i) => `<button class="flow-item" data-id="${h.esc(r.id)}" data-i="${i}" aria-label="${h.esc(h.displayName(r))}">${bottleHtml(r, h, { tag: false })}</button>`).join('')}
    </div>
    <div class="flow-info" id="flow-info" aria-live="polite"></div>
    <div class="flow-nav">
      <button type="button" class="btn ghost" data-flow="-1" aria-label="前へ">${h.icon('arrow-left')}</button>
      <span id="flow-pos" class="flow-pos"></span>
      <button type="button" class="btn ghost" data-flow="1" aria-label="次へ">${h.icon('arrow-right')}</button>
    </div>`;
}

/** フローの立体表示を動かす。onCenter(index) は中央の瓶が変わったときに呼ばれる */
export function attachFlow(root, startIndex, onCenter) {
  const track = root.querySelector('#flow-track');
  const items = [...track.querySelectorAll('.flow-item')];
  if (!items.length) return null;
  let current = -1;
  let raf = 0;

  const centerOf = (el) => el.offsetLeft + el.offsetWidth / 2;
  const scrollToIndex = (i, smooth = true) => {
    const el = items[Math.max(0, Math.min(items.length - 1, i))];
    track.scrollTo({ left: centerOf(el) - track.clientWidth / 2, behavior: smooth ? 'smooth' : 'auto' });
  };

  // 瓶を半径 R の円筒の手前側に並べる。中央から d 本ぶん離れた瓶は角度 d×STEP だけ奥へ回り込む
  const STEP = 30; // 度
  let lastLeft = track.scrollLeft, lastTime = performance.now(), lean = 0, settle = 0;

  function update() {
    raf = 0;
    // 一覧が隠れている間（詳細を見ているときなど）や描き直し後の古い要素では計算しない
    if (!track.isConnected || !track.clientWidth) return;
    const now = performance.now();
    const v = (track.scrollLeft - lastLeft) / Math.max(16, now - lastTime); // px/ms
    lastLeft = track.scrollLeft;
    lastTime = now;
    // スワイプの勢いで瓶が少し傾き、止まるとゆっくり戻る
    lean = lean * 0.8 + Math.max(-9, Math.min(9, -v * 9)) * 0.2;
    if (Math.abs(lean) < 0.05) lean = 0;

    const mid = track.scrollLeft + track.clientWidth / 2;
    const w = items[0].offsetWidth || 1;
    const R = w * 2.3;
    let best = 0, bestD = Infinity;
    items.forEach((el, i) => {
      const d = (centerOf(el) - mid) / w;
      const ad = Math.abs(d);
      if (ad < bestD) { bestD = ad; best = i; }
      if (ad > 4.2) {
        el.style.visibility = 'hidden';
        el.classList.remove('center');
        return;
      }
      const deg = Math.max(-80, Math.min(80, d * STEP));
      const rad = (deg * Math.PI) / 180;
      const x = R * Math.sin(rad) - d * w; // 並びの位置から円筒上の位置へのずれ
      const z = R * (Math.cos(rad) - 1);
      el.style.visibility = '';
      el.style.transform = `perspective(1000px) translate3d(${x.toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateY(${deg.toFixed(1)}deg) rotateZ(${lean.toFixed(2)}deg)`;
      el.style.zIndex = String(100 - Math.round(ad * 10));
      el.style.opacity = String(Math.max(0, 1 - Math.max(0, ad - 2.4) * 0.5));
      el.style.filter = ad > 0.5 ? `brightness(${(1 - Math.min(ad, 3.5) * 0.13).toFixed(2)})` : '';
      el.classList.toggle('center', ad < 0.5);
    });
    if (best !== current) {
      current = best;
      onCenter(best);
    }
    // 傾きが残っている間は、スクロールが止まっても描き続ける
    clearTimeout(settle);
    if (lean !== 0) settle = setTimeout(schedule, 16);
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };

  track.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); scrollToIndex(current + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); scrollToIndex(current - 1); }
  });
  root.querySelectorAll('[data-flow]').forEach((b) => b.addEventListener('click', () => scrollToIndex(current + Number(b.dataset.flow))));

  // 中央以外の瓶をタップしたら、まず中央へ寄せる（中央をタップしたら詳細へ）
  const isCenter = (el) => Number(el.dataset.i) === current;
  scrollToIndex(startIndex, false);
  update();
  return { isCenter, scrollToIndex, current: () => current };
}
