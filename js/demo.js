// テスト版：初回に15本の試し用データを入れる（window.SAKE_DEMO = true のときだけ使う）
// 数値（精米歩合・度数など）は動作確認用の目安で、実際の商品の正確な値とは限らない。
import * as db from './db.js';
import { uid } from './model.js';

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
  ['風の森', '油長酒造', '奈良県', '純米', '秋津穂', 80, 17, 1500, '#f5f7ef', '#2f5d3a', false, ['季節限定'], [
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

/** 銘柄ごとの「それらしいラベル」を描く（縦書きの銘柄名・特定名称・酒蔵） */
async function drawLabel(b) {
  const [name, brewery, pref, type, , , , , bg, ink] = b;
  const c = document.createElement('canvas');
  c.width = 600;
  c.height = 800;
  const ctx = c.getContext('2d');
  const serif = '"Zen Old Mincho", "Hiragino Mincho ProN", "Yu Mincho", serif';
  // 書体の読み込みが遅い・できない環境でも止まらないよう、少し待ってだめなら代わりの書体で描く
  await Promise.race([
    document.fonts?.load(`900 150px "Zen Old Mincho"`, name + type + brewery + '酒').catch(() => {}),
    new Promise((r) => setTimeout(r, 1500)),
  ]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 600, 800);
  // 和紙っぽいむら
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.025})`;
    ctx.fillRect(Math.random() * 600, Math.random() * 800, 2 + Math.random() * 6, 1 + Math.random() * 2);
  }
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 544, 744);
  ctx.lineWidth = 1;
  ctx.strokeRect(40, 40, 520, 720);
  ctx.globalAlpha = 1;

  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = name || '酒';
  const size = label.length <= 2 ? 190 : label.length === 3 ? 150 : 120;
  [...label].forEach((ch, i) => {
    ctx.font = `900 ${size}px ${serif}`;
    ctx.fillText(ch, 300, 120 + size / 2 + i * size * 1.02);
  });
  // 右肩に落款
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(470, 70, 60, 60);
  ctx.fillStyle = '#fff';
  ctx.font = `900 40px ${serif}`;
  ctx.fillText('酒', 500, 102);
  // 左下に種類・酒蔵（縦書き）
  ctx.fillStyle = ink;
  const vertical = (text, x, y, px) => {
    ctx.font = `700 ${px}px ${serif}`;
    [...text].forEach((ch, i) => ctx.fillText(ch, x, y + i * px * 1.08));
  };
  if (type) vertical(type, 100, 470, 30);
  if (brewery) vertical(brewery.slice(0, 6), 500, 470, 24);
  if (pref) {
    ctx.font = `500 20px ${serif}`;
    ctx.fillText(pref, 300, 740);
  }
  const full = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.6));
  const t = document.createElement('canvas');
  t.width = 240;
  t.height = 320;
  t.getContext('2d').drawImage(c, 0, 0, 240, 320);
  const thumb = await new Promise((r) => t.toBlob(r, 'image/jpeg', 0.6));
  return { image: full, thumb };
}

async function buildRecords() {
  const out = [];
  let n = 0;
  for (const b of BOTTLES) {
    const [name, brewery, pref, type, rice, polish, abv, price, , , fav, tags, tastings] = b;
    const { image, thumb } = await drawLabel(b);
    const createdAt = Date.parse(tastings[0][0]) + n++ * 1000;
    out.push({
      id: uid(), createdAt, updatedAt: createdAt, image, thumb,
      name, brewery, pref, type, rice, polish, abv, price, fav, tags, quick: !name,
      tastings: tastings.map(([date, rating, temps, taste, place, pairing, notes], i) => ({
        id: uid(), createdAt: createdAt + i, date, rating, temps, place, pairing, notes,
        taste: taste ? Object.fromEntries(AXES.map((k, j) => [k, taste[j]])) : null,
      })),
    });
  }
  return out;
}

async function clearAll() {
  for (const r of await db.all()) await db.del(r.id);
}

/** まだ入れていなければ（かつ記録が空なら）テストデータを入れる */
export async function seedDemo({ force = false } = {}) {
  // 一時保存の環境では開くたびに空になるので、空なら毎回入れる
  if (force) await clearAll();
  else if ((await db.all()).length) return false;
  for (const r of await buildRecords()) await db.put(r);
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
