// 季節の酒カレンダー（日本酒の一般的な季節の流れの目安。蔵や地域によって時期は前後する）
export const SEASONS = [
  {
    key: 'winter', name: '冬', months: [12, 1, 2], title: '新酒・しぼりたて', color: '#9fb8c8',
    words: /新酒|しぼりたて|搾りたて|初しぼり|活性|にごり/,
    desc: 'その年の新米で造った新酒が出回る季節。フレッシュで力強く、ガス感のあるものも。',
  },
  {
    key: 'spring', name: '春', months: [3, 4, 5], title: '春酒・おりがらみ', color: '#f0a8b4',
    words: /春|花見|桜|おりがらみ|うすにごり/,
    desc: '新酒が少し落ち着き、うすにごりや花見向けの華やかなお酒が並ぶ季節。',
  },
  {
    key: 'summer', name: '夏', months: [6, 7, 8], title: '夏酒・生酒', color: '#7fc4b8',
    words: /夏|生酒|生貯蔵|涼|スパークリング|ロック/,
    desc: 'すっきり軽やかな夏酒や、冷やして楽しむ生酒の季節。ロックや炭酸割りも。',
  },
  {
    key: 'autumn', name: '秋', months: [9, 10, 11], title: 'ひやおろし・秋あがり', color: '#d39a5a',
    words: /ひやおろし|冷やおろし|秋あがり|秋上がり|秋/,
    desc: '春に搾り、夏を越して熟成したお酒が出回る季節。まろやかで旨味が深まります。',
  },
];

export const seasonOfMonth = (m) => SEASONS.find((s) => s.months.includes(m));
export const seasonOf = (date) => seasonOfMonth(Number(String(date || '').slice(5, 7)) || new Date().getMonth() + 1);
export const currentSeason = () => seasonOfMonth(new Date().getMonth() + 1);

/** 飲んだ記録が「その季節らしいお酒」か（季節中に飲んだ ＋ 種類・タグ・名前に季節の言葉） */
export function isSeasonalTasting(t, bottle) {
  const s = seasonOf(t.date);
  const text = `${bottle.type || ''} ${(bottle.tags || []).join(' ')} ${bottle.name || ''} ${(t.temps || []).join(' ')}`;
  return s && s.words.test(text) ? s.key : null;
}
