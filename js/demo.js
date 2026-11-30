// テスト版：初回に15本の試し用データを入れる（window.SAKE_DEMO = true のときだけ使う）
// 数値（精米歩合・度数など）は動作確認用の目安で、実際の商品の正確な値とは限らない。
import * as db from './db.js';
import { uid } from './model.js';
import { drawLabel } from './labelart.js';

const KEY = 'sake.demoSeeded';

// [銘柄, 酒蔵, 産地, 種類, 原料米, 精米歩合, 度数, 価格, ラベル地色, 文字色, お気に入り, タグ, 飲んだ記録[]]
// 飲んだ記録: [日付, 評価, 温度[], 味わい[香り,甘み,酸味,旨味,キレ,コク], 場所, 料理, メモ]
const BOTTLES = [
  ['獺祭', '旭酒造', '山口県', '純米大吟醸', '山田錦', 45, 16, 1980, '#f4f1ea', '#1d1d1d', true, ['家飲み', 'お土産'], [
    ['2025-04-12', 5, ['花冷え 10℃'], [5, 4, 2, 3, 3, 2], '自宅', '白身の刺身', '華やかな香り。するっと消える。'],
    ['2026-01-03', 4, ['涼冷え 15℃'], [4, 4, 2, 3, 3, 2], '実家', 'おせち', '正月に家族で。少し温度が上がると甘みが出る。']]],
  ['十四代', '高木酒造', '山形県', '純米吟醸', '出羽燦々', 50, 15, 3300, '#ffffff', '#0d0d0d', true, ['外飲み'], [
    ['2025-06-20', 5, ['花冷え 10℃'], [5, 5, 3, 4, 3, 3], '銀座の酒場', '鮎の塩焼き', '甘みと酸のバランスが見事。']]],
  ['黒龍', '黒龍酒造', '福井県', '大吟醸', '山田錦', 40, 15, 2750, '#16161a', '#e9d9a6', false, ['お土産'], [
    ['2025-08-02', 4, ['雪冷え 5℃'], [4, 3, 2, 3, 4, 2], '自宅', '甘えび', '透明感のある吟醸香。']]],
  ['新政', '新政酒造', '秋田県', '純米', '秋田酒こまち', 55, 13, 1900, '#e9f1f7', '#1f3a5a', false, ['季節限定'], [
    ['2025-09-14', 4, ['花冷え 10℃'], [3, 3, 5, 3, 3, 2], '自宅', 'カルパッチョ', '酸がきれいで白ワインみたい。']]],
  ['而今', '木屋正酒造', '三重県', '特別純米', '五百万石', 60, 16, 1650, '#f7efe0', '#3a2a12', true, ['外飲み', '食中酒'], [
    ['2025-05-03', 5, ['涼冷え 15℃'], [4, 4, 3, 4, 3, 3], '居酒屋', '焼き鳥', 'ジューシーで飲み飽きない。'],
    ['2025-11-22', 4, ['常温'], [3, 4, 3, 5, 3, 4], '自宅', 'おでん', '常温だと旨味が前に出る。'],
    ['2026-05-10', 5, ['涼冷え 15℃'], [4, 4, 3, 4, 3, 3], '友人宅', '唐揚げ', 'やっぱり好き。']]],
  ['飛露喜', '廣木酒造本店', '福島県', '特別純米', '五百万石', 55, 16, 1700, '#fbfbf7', '#7a1f1f', false, ['食中酒'], [
    ['2025-07-19', 4, ['涼冷え 15℃'], [3, 3, 2, 4, 4, 3], '居酒屋', '刺身盛り合わせ', '旨味がありつつキレる。']]],
  ['鍋島', '富久千代酒造', '佐賀県', '純米吟醸', '山田錦', 50, 16, 1800, '#1f2a44', '#f1e6c8', false, ['家飲み'], [
    ['2025-10-05', 4, ['花冷え 10℃'], [4, 4, 3, 3, 3, 2], '自宅', 'チーズ', 'フルーティー。チーズとも合う。']]],
  ['八海山', '八海醸造', '新潟県', '特別本醸造', '五百万石', 55, 15.5, 1400, '#f2f2f2', '#0f3d6e', false, ['燗向き'], [
    ['2025-12-12', 3, ['ぬる燗 40℃'], [2, 2, 2, 3, 5, 2], '居酒屋', '湯豆腐', '淡麗辛口。燗でもすっきり。'],
    ['2026-02-08', 4, ['上燗 45℃'], [2, 2, 2, 4, 5, 3], '自宅', 'ぶり大根', '冬はこれ。']]],
  ['久保田', '朝日酒造', '新潟県', '吟醸', '五百万石', 55, 15, 1350, '#efe7d4', '#2a2a2a', false, [], [
    ['2025-03-21', 3, ['常温'], [3, 2, 2, 3, 4, 2], '実家', '焼き魚', '定番の安心感。']]],
  ['菊正宗', '菊正宗酒造', '兵庫県', '本醸造', '山田錦', 70, 15, 1100, '#e8e2d2', '#9b1c1c', false, ['燗向き'], [
    ['2026-01-18', 4, ['熱燗 50℃'], [2, 2, 3, 4, 5, 4], '自宅', 'すき焼き', '辛口で熱燗が合う。']]],
  ['田酒', '西田酒造店', '青森県', '特別純米', '華吹雪', 55, 16, 1700, '#ffffff', '#111111', true, ['外飲み'], [
    ['2025-11-01', 5, ['涼冷え 15℃', 'ぬる燗 40℃'], [3, 4, 2, 5, 3, 4], '日本酒バー', '塩辛', '米の旨味がしっかり。ぬる燗も最高。']]],
  ['風の森', '油長酒造', '奈良県', '純米', '秋津穂', 80, 17, 1500, '#f5f7ef', '#2f5d3a', false, ['季節限定', '夏酒'], [
    ['2026-06-07', 4, ['雪冷え 5℃'], [4, 4, 4, 4, 3, 3], '自宅', '生春巻き', '微発泡でジューシー。']]],
  ['写楽', '宮泉銘醸', '福島県', '純米吟醸', '山田錦', 50, 16, 1900, '#fdfaf3', '#5a2b1a', false, ['家飲み'], [
    ['2026-08-15', 4, ['花冷え 10℃'], [4, 4, 3, 4, 3, 3], '自宅', 'カツオのたたき', '甘みと酸がきれい。']]],
  ['仙禽', 'せんきん', '栃木県', '純米', '亀の尾', 60, 15, 1600, '#fff4f0', '#c0392b', false, ['季節限定', '記念日'], [
    ['2026-09-23', 4, ['涼冷え 15℃'], [4, 5, 4, 3, 2, 2], 'レストラン', '生ハム', '甘酸っぱくて驚いた。']]],
  // さっと保存（銘柄など未入力）の例
  ['', '', '', '', '', null, null, null, '#e6e1d6', '#444444', false, [], [
    ['2026-11-20', 4, ['常温'], null, '', '', '']]],
];

const AXES = ['aroma', 'sweet', 'acid', 'umami', 'dry', 'body'];

// 甘辛マップ用の日本酒度・酸度（動作確認用の仮の値で、実際の商品の値ではない）
const AMAKARA = {
  獺祭: [3, 1.3], 十四代: [-1, 1.3], 黒龍: [4, 1.1], 新政: [-2, 1.8], 而今: [1, 1.5], 飛露喜: [2, 1.3], 鍋島: [1, 1.4],
  八海山: [5, 1.1], 久保田: [5, 1.2], 菊正宗: [5, 1.6], 田酒: [0, 1.5], 風の森: [-2, 2.0], 写楽: [1, 1.3], 仙禽: [-4, 2.2],
};

// 気になる酒（飲んだ記録とは別の入れ物）
const WISHES = [
  { name: '醸し人九平次', brewery: '萬乗醸造', pref: '愛知県', type: '純米大吟醸', shop: '名古屋の酒屋', note: '店員さんのおすすめ。白ワインみたいと聞いた', bg: '#f3f0ea', ink: '#1f2f4a' },
  { name: '伯楽星', brewery: '新澤醸造店', pref: '宮城県', type: '純米吟醸', shop: '仙台駅の売店', note: '究極の食中酒らしい', bg: '#ffffff', ink: '#1b1b1b' },
];

async function buildWishes() {
  const out = [];
  let n = 0;
  for (const w of WISHES) {
    const { image, thumb } = await drawLabel(w);
    const createdAt = Date.parse('2026-10-01') + n++ * 86400000;
    const { bg, ink, ...rest } = w;
    out.push({ id: uid(), createdAt, updatedAt: createdAt, image, thumb, tags: [], ...rest });
  }
  return out;
}

async function buildRecords() {
  const out = [];
  let n = 0;
  for (const b of BOTTLES) {
    const [name, brewery, pref, type, rice, polish, abv, price, , , fav, tags, tastings] = b;
    const { image, thumb } = await drawLabel({ name, brewery, pref, type, bg: b[8], ink: b[9] });
    const createdAt = Date.parse(tastings[0][0]) + n++ * 1000;
    out.push({
      id: uid(), createdAt, updatedAt: createdAt, image, thumb,
      name, brewery, pref, type, rice, polish, abv, price, fav, tags, quick: !name,
      smv: AMAKARA[name]?.[0] ?? null, acidity: AMAKARA[name]?.[1] ?? null,
      tastings: tastings.map(([date, rating, temps, taste, place, pairing, notes], i) => ({
        id: uid(), createdAt: createdAt + i, date, rating, temps, place, pairing, notes,
        taste: taste ? Object.fromEntries(AXES.map((k, j) => [k, taste[j]])) : null,
      })),
    });
  }
  return out;
}

async function clearAll() {
  for (const w of await db.wish.all()) await db.wish.del(w.id);
  for (const r of await db.all()) await db.del(r.id);
}

/** まだ入れていなければ（かつ記録が空なら）テストデータを入れる */
export async function seedDemo({ force = false } = {}) {
  // 一時保存の環境では開くたびに空になるので、空なら毎回入れる
  if (force) await clearAll();
  else if ((await db.all()).length) return false;
  for (const r of await buildRecords()) await db.put(r);
  if (!(await db.wish.all()).length) for (const w of await buildWishes()) await db.wish.put(w);
  try {
    localStorage.setItem(KEY, '1');
    // テスト版では年齢確認と案内をとばす（必要なら酒歴の「使い方をもう一度見る」で見られる）
    localStorage.setItem('sake.age', '"ok"');
    localStorage.setItem('sake.onboarded', 'true');
  } catch {}
  return true;
}

/** 画面に「テスト版」の目印と、データを入れ直すボタンを付ける */
export function decorateDemo({ onReset }) {
  const brand = document.querySelector('.brand');
  if (brand && !brand.querySelector('.demo-badge')) brand.insertAdjacentHTML('beforeend', '<span class="demo-badge">テスト版</span>');
  const panel = document.querySelector('#shrink')?.closest('.row');
  if (panel && !document.querySelector('#demo-reset')) {
    panel.insertAdjacentHTML('beforeend', '<button id="demo-reset" class="btn">テストデータを入れ直す</button>');
    document.querySelector('#demo-reset').onclick = onReset;
  }
}
