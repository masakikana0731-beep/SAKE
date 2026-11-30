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
const GLASS_BY_TYPE = [
  [/純米大吟醸/, { body: '#1e1916', cap: '#b8974f', clear: false }], // 黒に近い焦げ茶
  [/大吟醸/, { body: '#1f2b39', cap: '#b8974f', clear: false }], // くすんだ紺
  [/純米吟醸/, { body: '#5f7f7a', cap: '#c9c9c4', clear: true }], // 薄い青緑の透明瓶
  [/吟醸/, { body: '#6f8f8d', cap: '#c9c9c4', clear: true }], // 少し明るい青緑
  [/特別純米/, { body: '#1f3528', cap: '#1b1b1b', clear: false }], // 深い緑
  [/特別本醸造/, { body: '#2a4231', cap: '#1b1b1b', clear: false }], // やや明るい緑
  [/にごり|スパークリング/, { body: '#c9d2cf', cap: '#e8e6df', clear: true, milky: true }], // 透明（中身が白い）
  [/生酒|生詰|生貯蔵|無濾過/, { body: '#a7b6b3', cap: '#d9d6cd', clear: true }], // すりガラス調
  [/古酒/, { body: '#34200f', cap: '#8a6a3a', clear: false }], // 濃い琥珀
  [/純米/, { body: '#45290f', cap: '#2a2a2a', clear: false }], // 茶瓶
  [/本醸造/, { body: '#55331a', cap: '#2a2a2a', clear: false }], // 茶瓶（やや明るめ）
  [/普通酒/, { body: '#663e1e', cap: '#7a1f1a', clear: false }], // 明るめの茶瓶
];
const DEFAULT_GLASS = { body: '#4c2e15', cap: '#2a2a2a', clear: false };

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
  return {
    ...base,
    body: hsl(h + dh, s, l + dl),
    shade: hsl(h + dh, Math.min(1, s * 1.1), l + dl - (base.clear ? 0.12 : 0.06)),
  };
}

export function bottleHtml(r, h, { tag = true } = {}) {
  const g = glassFor(r);
  const id = `g${hash(r.id).toString(36)}`;
  return `<span class="bottle${g.clear ? ' clear' : ''}${g.milky ? ' milky' : ''}">
    <svg class="bottle-shape" viewBox="0 0 100 300" aria-hidden="true">
      <defs>
        <linearGradient id="${id}" x1="0" x2="1">
          <stop offset="0" stop-color="${g.shade}"/>
          <stop offset=".35" stop-color="${g.body}"/>
          <stop offset=".7" stop-color="${g.body}"/>
          <stop offset="1" stop-color="${g.shade}"/>
        </linearGradient>
      </defs>
      <rect x="38" y="2" width="24" height="30" rx="4" fill="${g.cap}"/>
      <rect x="38" y="24" width="24" height="5" fill="#000" opacity=".22"/>
      <path d="M41 31h18v36c0 20 31 30 31 62v153c0 9-7 16-16 16H26c-9 0-16-7-16-16V129c0-32 31-42 31-62Z"
            fill="url(#${id})" ${g.clear ? 'fill-opacity=".78"' : ''}/>
      ${g.milky ? '<path d="M12 170h76v112c0 9-7 16-16 16H28c-9 0-16-7-16-16Z" fill="#f4f1ea" opacity=".55"/>' : ''}
      <path d="M44 34v32c0 18-24 30-26 58" stroke="#fff" stroke-opacity="${g.clear ? '.45' : '.26'}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M80 140v130" stroke="#fff" stroke-opacity="${g.clear ? '.22' : '.1'}" stroke-width="4" stroke-linecap="round"/>
    </svg>
    <img class="bottle-label" src="${h.thumbUrl(r)}" alt="" loading="lazy">
    ${tag ? `<span class="bottle-tag">${h.esc(h.displayName(r))}</span>` : ''}
    ${r.fav ? `<span class="bottle-fav">${h.icon('heart')}</span>` : ''}
  </span>`;
}

// ---------------------------------------------------------------- リスト（並べ替えできる表）
export const TABLE_COLS = [
  { key: 'name', label: '銘柄', get: (r, h) => h.displayName(r), text: true },
  { key: 'type', label: '種類', get: (r) => r.type || '', text: true },
  { key: 'pref', label: '産地', get: (r) => r.pref || '', text: true },
  { key: 'polish', label: '精米', get: (r) => r.polish, unit: '%' },
  { key: 'abv', label: '度数', get: (r) => r.abv, unit: '%' },
  { key: 'rating', label: '評価', get: (r, h) => h.avgRating(r) || null },
  { key: 'count', label: '回数', get: (r) => r.tastings?.length || 0 },
  { key: 'last', label: '最終', get: (r, h) => h.lastDate(r), text: true },
];

export function sortForTable(list, sort, h) {
  const col = TABLE_COLS.find((c) => c.key === sort.key) || TABLE_COLS[0];
  const dir = sort.dir === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    const va = col.get(a, h), vb = col.get(b, h);
    const ea = va === null || va === undefined || va === '', eb = vb === null || vb === undefined || vb === '';
    if (ea || eb) return ea === eb ? 0 : ea ? 1 : -1; // 空欄はいつも最後
    return (col.text ? String(va).localeCompare(String(vb), 'ja') : va - vb) * dir;
  });
}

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
  return rows.map((row) => `
    <div class="shelf" style="--cols:${cols}">
      ${row.map((r) => `<button class="bottle-slot" data-id="${h.esc(r.id)}" aria-label="${h.esc(h.displayName(r))}">${bottleHtml(r, h)}</button>`).join('')}
    </div>`).join('');
}

export const cellarCols = (width) => (width < 520 ? 3 : width < 720 ? 4 : 5);

// ---------------------------------------------------------------- フロー（瓶がスワイプで入れ替わる）
export function flowHtml(list, h) {
  return `
    <div class="flow-bg" aria-hidden="true"><img id="flow-bg" alt=""></div>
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

  function update() {
    raf = 0;
    // 一覧が隠れている間（詳細を見ているときなど）や描き直し後の古い要素では計算しない
    if (!track.isConnected || !track.clientWidth) return;
    const mid = track.scrollLeft + track.clientWidth / 2;
    const w = items[0].offsetWidth || 1;
    let best = 0, bestD = Infinity;
    items.forEach((el, i) => {
      const d = (centerOf(el) - mid) / w;
      const ad = Math.abs(d);
      if (ad < bestD) { bestD = ad; best = i; }
      if (ad > 5) {
        el.style.visibility = 'hidden';
        return;
      }
      const c = Math.max(-3, Math.min(3, d));
      el.style.visibility = '';
      // 瓶は回しすぎると薄く見えるので、奥行きと縮小で並びを見せる
      el.style.transform = `perspective(800px) translateX(${-c * 18}%) translateZ(${-Math.min(ad, 3) * 60}px) rotateY(${-c * 16}deg) scale(${1 - Math.min(ad, 2.5) * 0.1})`;
      el.style.zIndex = String(100 - Math.round(ad * 10));
      el.style.opacity = String(1 - Math.max(0, ad - 1.5) * 0.3);
      el.style.filter = ad > 0.5 ? `brightness(${1 - Math.min(ad, 3) * 0.12})` : '';
      el.classList.toggle('center', ad < 0.5);
    });
    if (best !== current) {
      current = best;
      onCenter(best);
    }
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
