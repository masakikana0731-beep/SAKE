// 記録データの形
//   お酒（1本）: { id, name, brewery, type, pref, rice, polish, abv, price, fav, tags[], quick,
//                 image, thumb, createdAt, updatedAt, tastings[] }
//   飲んだ記録   : { id, date, place, rating, temps[], taste{}, pairing, notes, createdAt }
// 以前の形式（1本＝1回の記録）は migrate() で tastings に移す。

export const uid = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);

export const isoDate = (d = new Date()) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

const TASTING_KEYS = ['date', 'place', 'rating', 'temps', 'taste', 'pairing', 'notes'];

/** 旧形式なら tastings に移し替えて true を返す（呼び出し側で保存し直す） */
export function migrate(r) {
  let changed = false;
  if (!Array.isArray(r.tastings)) {
    r.tastings = [{
      id: uid(),
      date: r.date || isoDate(new Date(r.createdAt || Date.now())),
      place: r.place || '',
      rating: r.rating || 0,
      temps: r.temps || [],
      taste: r.taste || null,
      pairing: r.pairing || '',
      notes: r.notes || '',
      createdAt: r.createdAt || Date.now(),
    }];
    for (const k of TASTING_KEYS) delete r[k];
    changed = true;
  }
  if (!Array.isArray(r.tags)) {
    r.tags = [];
    changed = true;
  }
  if ('category' in r) {
    delete r.category;
    changed = true;
  }
  return changed;
}

/** 新しい順 */
export const sortedTastings = (r) =>
  [...(r.tastings || [])].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));

export const latest = (r) => sortedTastings(r)[0] || null;

/** 評価の平均（★なしの記録は除く）。なければ 0 */
export function avgRating(r) {
  const rated = (r.tastings || []).filter((t) => t.rating);
  return rated.length ? rated.reduce((s, t) => s + t.rating, 0) / rated.length : 0;
}

/** 味わいの平均（記録のある軸だけ） */
export function avgTaste(tastings, axes) {
  const withTaste = tastings.filter((t) => t.taste);
  if (!withTaste.length) return null;
  return Object.fromEntries(axes.map((a) => [a.key, withTaste.reduce((s, t) => s + (t.taste[a.key] ?? 3), 0) / withTaste.length]));
}

export const lastDate = (r) => latest(r)?.date || isoDate(new Date(r.createdAt || Date.now()));

export const displayName = (r) => r.name || '名称未入力';

export const allTastings = (records) => records.flatMap((r) => (r.tastings || []).map((t) => ({ ...t, bottle: r })));
