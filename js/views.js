// コレクションの表示モード：ラベル（グリッド）／リスト（並べ替えできる表）／セラー（瓶と棚）／フロー（スワイプ）
// h = { esc, thumbUrl, displayName, stars, avgRating, lastDate, shortPref, icon, compareMode, compareSel }

export const MODES = [
  { id: 'grid', label: 'ラベル', icon: 'collection' },
  { id: 'list', label: 'リスト', icon: 'rows' },
  { id: 'cellar', label: 'セラー', icon: 'bottle' },
  { id: 'flow', label: 'フロー', icon: 'flow' },
];

// ---------------------------------------------------------------- ラベル（グリッド）
export function gridHtml(list, h) {
  return list.map((r) => {
    const n = r.tastings?.length || 0;
    const sel = h.compareSel.has(r.id);
    return `
    <button class="card${sel ? ' selected' : ''}" data-id="${h.esc(r.id)}" ${h.compareMode ? `aria-pressed="${sel}"` : ''}>
      <img src="${h.thumbUrl(r)}" alt="" loading="lazy">
      ${r.fav ? `<span class="fav">${h.icon('heart')}</span>` : ''}
      ${h.compareMode ? `<span class="pick">${sel ? h.icon('check') : ''}</span>` : ''}
      <span class="card-body">
        <b>${h.esc(h.displayName(r))}</b>
        <small>${r.quick ? '<em class="todo">詳細未入力</em>' : h.esc([r.pref && h.shortPref(r.pref), r.type].filter(Boolean).join(' · '))}</small>
        <span class="card-rate">${h.stars(h.avgRating(r))}${n > 1 ? `<em>${n}回</em>` : ''}</span>
      </span>
    </button>`;
  }).join('');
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
const GLASS = [
  { body: '#3b2312', cap: '#c8a04a' }, // 茶
  { body: '#173f29', cap: '#1b1b1b' }, // 緑
  { body: '#1b3350', cap: '#b8b8b8' }, // 青
  { body: '#5a1e1e', cap: '#c8a04a' }, // 赤茶
  { body: '#8ea3a8', cap: '#2b2b2b' }, // 透明
];
const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

function bottleSvg(glass) {
  return `<svg class="bottle-shape" viewBox="0 0 100 300" aria-hidden="true">
    <rect x="38" y="2" width="24" height="30" rx="4" fill="${glass.cap}"/>
    <rect x="38" y="24" width="24" height="5" fill="#000" opacity=".25"/>
    <path d="M41 31h18v36c0 20 31 30 31 62v153c0 9-7 16-16 16H26c-9 0-16-7-16-16V129c0-32 31-42 31-62Z" fill="${glass.body}"/>
    <path d="M44 34v32c0 18-24 30-26 58" stroke="#fff" stroke-opacity=".28" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M80 140v130" stroke="#fff" stroke-opacity=".12" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
}

export function cellarHtml(list, h, cols) {
  const rows = [];
  for (let i = 0; i < list.length; i += cols) rows.push(list.slice(i, i + cols));
  return rows.map((row) => `
    <div class="shelf" style="--cols:${cols}">
      ${row.map((r) => {
        const glass = GLASS[hash(r.id) % GLASS.length];
        return `<button class="bottle-slot" data-id="${h.esc(r.id)}" aria-label="${h.esc(h.displayName(r))}">
          <span class="bottle">
            ${bottleSvg(glass)}
            <img class="bottle-label" src="${h.thumbUrl(r)}" alt="" loading="lazy">
            <span class="bottle-tag">${h.esc(h.displayName(r))}</span>
            ${r.fav ? `<span class="bottle-fav">${h.icon('heart')}</span>` : ''}
          </span>
        </button>`;
      }).join('')}
    </div>`).join('');
}

export const cellarCols = (width) => (width < 520 ? 3 : width < 720 ? 4 : 5);

// ---------------------------------------------------------------- フロー（スワイプで入れ替わる）
export function flowHtml(list, h) {
  return `
    <div class="flow-bg" aria-hidden="true"><img id="flow-bg" alt=""></div>
    <div class="flow-track" id="flow-track" tabindex="0" aria-label="ラベルを左右にスワイプ">
      ${list.map((r, i) => `<button class="flow-item" data-id="${h.esc(r.id)}" data-i="${i}" aria-label="${h.esc(h.displayName(r))}">
        <img src="${h.thumbUrl(r)}" alt="" loading="lazy"></button>`).join('')}
    </div>
    <div class="flow-info" id="flow-info" aria-live="polite"></div>
    <div class="flow-nav">
      <button type="button" class="btn ghost" data-flow="-1" aria-label="前へ">${h.icon('arrow-left')}</button>
      <span id="flow-pos" class="flow-pos"></span>
      <button type="button" class="btn ghost" data-flow="1" aria-label="次へ">${h.icon('arrow-right')}</button>
    </div>`;
}

/** フローの立体表示を動かす。onCenter(index) は中央のラベルが変わったときに呼ばれる */
export function attachFlow(root, startIndex, onCenter) {
  const track = root.querySelector('#flow-track');
  const items = [...track.querySelectorAll('.flow-item')];
  if (!items.length) return () => {};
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
      if (ad > 4) {
        el.style.visibility = 'hidden';
        return;
      }
      const c = Math.max(-2.5, Math.min(2.5, d));
      el.style.visibility = '';
      el.style.transform = `perspective(900px) translateX(${-c * 26}%) rotateY(${-c * 34}deg) scale(${1 - Math.min(ad, 2) * 0.14})`;
      el.style.zIndex = String(100 - Math.round(ad * 10));
      el.style.opacity = String(1 - Math.max(0, ad - 1.2) * 0.35);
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

  // 中央以外のラベルをタップしたら、まず中央へ寄せる（中央をタップしたら詳細へ）
  const isCenter = (el) => Number(el.dataset.i) === current;
  scrollToIndex(startIndex, false);
  update();
  return { isCenter, scrollToIndex, current: () => current };
}
