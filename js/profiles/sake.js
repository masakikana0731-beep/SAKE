// 日本酒版の定義。お酒の種類ごとの違いはこのファイルに集める。
// 焼酎版などを作るときは、同じ形のファイルを profiles/ に作り、js/profile.js の読み込み先を変える。
import BRANDS from './sake-brands.js';
import { isSeasonalTasting } from '../season.js';

// 特定名称（8種類）。バッジ「特定名称コンプリート」の判定にも使う
const GRADES = ['純米大吟醸', '大吟醸', '純米吟醸', '吟醸', '特別純米', '純米', '特別本醸造', '本醸造'];

const tastingsOf = (ctx) => ctx.tastings;

export default {
  id: 'sake',
  appName: '酒ラベル帳',
  category: '日本酒',
  unit: '本',

  grades: GRADES,
  // 種類の入力候補：特定名称＋造り・状態
  types: [...GRADES, '普通酒', '生酛', '山廃', '生酒', '生詰', '生貯蔵', 'ひやおろし', '原酒', '無濾過',
    'にごり', '活性にごり', 'スパークリング', '古酒', '貴醸酒', '樽酒'],

  rices: [
    '山田錦', '五百万石', '美山錦', '雄町', '愛山', '八反錦', '八反', '出羽燦々', '出羽の里', '亀の尾', '秋田酒こまち',
    '吟風', '彗星', '千本錦', '越淡麗', 'ひとごこち', '華吹雪', '雪女神', '強力', '神力', '酒未来', '龍の落とし子',
    '愛国', '白鶴錦', '改良信交', '吟ぎんが', '蔵の華', '夢の香', '吟の精', '美郷錦', '玉栄', '吟吹雪', '山恵錦',
    '山酒4号', '石川門', '富の香', 'きたしずく', '一本〆', '短稈渡船', '渡船', '結の香', '百万石乃白', '雄山錦',
  ],

  temps: [
    '雪冷え 5℃', '花冷え 10℃', '涼冷え 15℃', '常温', '日向燗 30℃', '人肌燗 35℃',
    'ぬる燗 40℃', '上燗 45℃', '熱燗 50℃', '飛び切り燗 55℃', 'ロック',
  ],
  isWarm: (temp) => temp.includes('燗'),
  isCold: (temp) => /冷え|ロック/.test(temp),

  tasteAxes: [
    { key: 'aroma', label: '香り' },
    { key: 'sweet', label: '甘み' },
    { key: 'acid', label: '酸味' },
    { key: 'umami', label: '旨味' },
    { key: 'dry', label: 'キレ' },
    { key: 'body', label: 'コク' },
  ],
  // 好みタイプ診断：いちばん高い軸 → 呼び名
  tasteTypes: {
    aroma: '華やか香り派', sweet: 'ふくよか甘口派', acid: '爽やか酸味派',
    umami: '旨口じっくり派', dry: '辛口キレ派', body: '濃醇コク派', balance: 'バランス派',
  },

  tagPresets: ['家飲み', '外飲み', 'お土産', 'いただき物', '季節限定', '食中酒', '燗向き', '記念日', '新酒', 'しぼりたて', '春酒', '夏酒', 'ひやおろし', '秋あがり'],

  brands: BRANDS,

  // ctx = { bottles, tastings, prefs: Set }
  badges: [
    { icon: '初', name: 'はじめの一本', desc: '最初の1本を記録', test: (c) => c.bottles.length >= 1 },
    { icon: '十', name: '十本達成', desc: '10本記録', test: (c) => c.bottles.length >= 10 },
    { icon: '五十', name: '五十本の酒豪', desc: '50本記録', test: (c) => c.bottles.length >= 50 },
    { icon: '百', name: '百本斬り', desc: '100本記録', test: (c) => c.bottles.length >= 100 },
    { icon: '五県', name: '五県めぐり', desc: '5都道府県のお酒', test: (c) => c.prefs.size >= 5 },
    { icon: '半周', name: '日本半周', desc: '24都道府県のお酒', test: (c) => c.prefs.size >= 24 },
    { icon: '制覇', name: '全国制覇', desc: '47都道府県すべて', test: (c) => c.prefs.size >= 47 },
    { icon: '燗', name: '燗酒デビュー', desc: '燗で飲んだ記録', test: (c) => tastingsOf(c).some((t) => (t.temps || []).some((x) => x.includes('燗'))) },
    { icon: '運命', name: '運命の一本', desc: '評価5をつけた', test: (c) => tastingsOf(c).some((t) => t.rating === 5) },
    { icon: '吟', name: '大吟醸の誘惑', desc: '大吟醸を記録', test: (c) => c.bottles.some((b) => (b.type || '').includes('大吟醸')) },
    { icon: '八名', name: '特定名称コンプリート', desc: '8種類の特定名称を制覇', test: (c) => GRADES.every((g) => c.bottles.some((b) => b.type === g)) },
    { icon: '蔵', name: '蔵推し', desc: '同じ蔵を3本', test: (c) => Math.max(0, ...Object.values(c.bottles.reduce((m, b) => (b.brewery ? { ...m, [b.brewery]: (m[b.brewery] || 0) + 1 } : m), {}))) >= 3 },
    { icon: '肴', name: 'ペアリング上手', desc: '料理を5回記録', test: (c) => tastingsOf(c).filter((t) => t.pairing).length >= 5 },
    { icon: '再', name: '飲み直し名人', desc: '同じお酒を3回記録', test: (c) => c.bottles.some((b) => (b.tastings || []).length >= 3) },
    { icon: '冬', name: '新酒の冬', desc: '冬に新酒・しぼりたてを記録', test: (c) => c.tastings.some((t) => isSeasonalTasting(t, t.bottle) === 'winter') },
    { icon: '春', name: '花見酒の春', desc: '春に春酒・うすにごりを記録', test: (c) => c.tastings.some((t) => isSeasonalTasting(t, t.bottle) === 'spring') },
    { icon: '夏', name: '夏酒の夏', desc: '夏に夏酒・生酒を記録', test: (c) => c.tastings.some((t) => isSeasonalTasting(t, t.bottle) === 'summer') },
    { icon: '秋', name: 'ひやおろしの秋', desc: '秋にひやおろしを記録', test: (c) => c.tastings.some((t) => isSeasonalTasting(t, t.bottle) === 'autumn') },
    { icon: '四季', name: '四季めぐり', desc: '4つの季節の酒をすべて記録', test: (c) => new Set(c.tastings.map((t) => isSeasonalTasting(t, t.bottle)).filter(Boolean)).size === 4 },
    { icon: '冷燗', name: '冷やから燗まで', desc: '同じお酒を冷やと燗で', test: (c) => c.bottles.some((b) => {
      const temps = (b.tastings || []).flatMap((t) => t.temps || []);
      return temps.some((x) => x.includes('燗')) && temps.some((x) => /冷え|ロック/.test(x));
    }) },
  ],
};
