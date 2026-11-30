// 絞り込み（どの表示でも共通）。同じ項目の中は「どれか」、項目どうしは「すべて」を満たすものを残す。
// h = { glassName, glassOrder, typeOrder, prefOrder, avgRating, isWarm, isCold }

const NONE = '__none';

export const emptyFilter = () => ({
  type: new Set(), pref: new Set(), glass: new Set(), polish: new Set(),
  temp: new Set(), year: new Set(), tag: new Set(), other: new Set(), rating: 0,
});

const POLISH = [
  { key: 'p40', label: '〜40%', test: (v) => v <= 40 },
  { key: 'p50', label: '41〜50%', test: (v) => v > 40 && v <= 50 },
  { key: 'p60', label: '51〜60%', test: (v) => v > 50 && v <= 60 },
  { key: 'p61', label: '61%〜', test: (v) => v > 60 },
];
const TEMPS = [
  { key: 'cold', label: '冷やで' },
  { key: 'room', label: '常温で' },
  { key: 'warm', label: '燗で' },
];
const OTHER = [
  { key: 'fav', label: 'お気に入り', test: (r) => !!r.fav },
  { key: 'retaste', label: '飲み直した（2回以上）', test: (r) => (r.tastings || []).length >= 2 },
  { key: 'quick', label: '詳細未入力', test: (r) => !!r.quick },
];
export const RATINGS = [
  { v: 0, label: 'すべて' }, { v: 3, label: '3以上' }, { v: 4, label: '4以上' }, { v: 5, label: '5のみ' },
];

export const GROUPS = [
  { key: 'other', label: 'よく使う' },
  { key: 'type', label: '種類' },
  { key: 'pref', label: '産地' },
  { key: 'glass', label: '瓶の色' },
  { key: 'rating', label: '評価' },
  { key: 'polish', label: '精米歩合' },
  { key: 'temp', label: '飲み方' },
  { key: 'year', label: '飲んだ年' },
  { key: 'tag', label: 'タグ' },
];

/** 1本のお酒が、各項目でどの値を持つか */
function valuesOf(r, h) {
  const temps = new Set();
  for (const t of r.tastings || []) {
    for (const x of t.temps || []) {
      if (h.isWarm(x)) temps.add('warm');
      else if (h.isCold(x)) temps.add('cold');
      else if (x.includes('常温')) temps.add('room');
    }
  }
  return {
    type: [r.type || NONE],
    pref: [r.pref || NONE],
    glass: [h.glassName(r)],
    polish: r.polish == null ? [] : POLISH.filter((p) => p.test(r.polish)).map((p) => p.key),
    temp: [...temps],
    year: [...new Set((r.tastings || []).map((t) => (t.date || '').slice(0, 4)).filter(Boolean))],
    tag: r.tags || [],
    other: OTHER.filter((o) => o.test(r)).map((o) => o.key),
  };
}

const roundedRating = (r, h) => Math.round(h.avgRating(r) * 2) / 2;

export function matches(r, f, h) {
  const v = valuesOf(r, h);
  for (const g of ['type', 'pref', 'glass', 'polish', 'temp', 'year', 'tag']) {
    if (f[g].size && !v[g].some((x) => f[g].has(x))) return false;
  }
  // 「その他」はどれも満たすものだけ（お気に入り かつ 飲み直した、など）
  for (const k of f.other) if (!v.other.includes(k)) return false;
  if (f.rating && roundedRating(r, h) < f.rating) return false;
  return true;
}

export const activeCount = (f) =>
  ['type', 'pref', 'glass', 'polish', 'temp', 'year', 'tag', 'other'].reduce((n, g) => n + f[g].size, 0) + (f.rating ? 1 : 0);

/** 記録にある値だけを、件数つきで並べた選択肢 */
export function options(records, h) {
  const count = (g) => {
    const m = new Map();
    for (const r of records) for (const x of valuesOf(r, h)[g]) m.set(x, (m.get(x) || 0) + 1);
    return m;
  };
  const list = (g, label, order) => [...count(g)].map(([value, n]) => ({ value, n, label: value === NONE ? '未入力' : label(value) }))
    .sort((a, b) => order(a.value) - order(b.value) || String(a.label).localeCompare(String(b.label), 'ja'));
  const last = (fn) => (v) => (v === NONE ? 1e9 : fn(v));
  return {
    other: OTHER.map((o) => ({ value: o.key, label: o.label, n: count('other').get(o.key) || 0 })).filter((o) => o.n),
    type: list('type', (v) => v, last(h.typeOrder)),
    pref: list('pref', (v) => v, last(h.prefOrder)),
    glass: list('glass', (v) => v, h.glassOrderOf),
    polish: POLISH.map((p) => ({ value: p.key, label: p.label, n: count('polish').get(p.key) || 0 })).filter((o) => o.n),
    temp: TEMPS.map((t) => ({ value: t.key, label: t.label, n: count('temp').get(t.key) || 0 })).filter((o) => o.n),
    year: list('year', (v) => `${v}年`, (v) => -Number(v)),
    tag: list('tag', (v) => `#${v}`, () => 0),
    rating: RATINGS.map((x) => ({ value: x.v, label: x.label, n: x.v ? records.filter((r) => roundedRating(r, h) >= x.v).length : records.length })),
  };
}

/** 今かかっている条件の一覧（チップ表示用） */
export function activeChips(f, opts) {
  const chips = [];
  for (const g of GROUPS) {
    if (g.key === 'rating') {
      if (f.rating) chips.push({ g: 'rating', v: String(f.rating), label: `評価${RATINGS.find((x) => x.v === f.rating).label}` });
      continue;
    }
    for (const v of f[g.key]) {
      const o = opts[g.key].find((x) => x.value === v);
      chips.push({ g: g.key, v, label: `${g.key === 'other' ? '' : g.label + '：'}${o ? o.label : v}` });
    }
  }
  return chips;
}
