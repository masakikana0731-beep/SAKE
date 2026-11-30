// 肴（つまみ）の提案と、似ているお酒（AIなし・ルールと距離の計算だけ）
//
// 料理ごとに「合うお酒の味わいの目安」と「合う温度」「合う種類」を持たせ、
// お酒の味わい（飲んだ記録の平均）との近さ＋温度・種類・日本酒度・酸度の相性で点数をつける。
// 組み合わせは一般によく言われる相性をもとにした目安で、正解は人それぞれ。
//
// ideal: [香り, 甘み, 酸味, 旨味, キレ, コク]（0〜5）
// temps: cold（冷や）| room（常温）| warm（燗）
const DISHES = [
  { name: '白身魚の刺身（鯛・ヒラメ）', ideal: [3, 2, 2, 3, 4, 2], temps: ['cold'], types: /吟醸/, why: '軽やかで香りのきれいなお酒が、白身の淡い甘みを引き立てます' },
  { name: 'マグロなど赤身の刺身', ideal: [2, 3, 2, 4, 3, 3], temps: ['cold', 'room'], types: /純米/, why: 'ほどよい旨味が、赤身の濃い味と脂を受け止めます' },
  { name: '貝の刺身・酒蒸し', ideal: [2, 2, 3, 4, 4, 2], temps: ['cold', 'room'], types: /純米|本醸造/, why: '酸とキレが、貝の磯の香りを引き締めます' },
  { name: '生牡蠣', ideal: [2, 2, 3, 3, 5, 2], temps: ['cold'], types: /本醸造|純米|生酛/, why: 'キレのある辛口が、牡蠣の濃厚さをさっと流します' },
  { name: 'カルパッチョ・マリネ', ideal: [4, 3, 4, 2, 3, 1], temps: ['cold'], types: /吟醸|生酒|スパークリング/, why: '酸味のあるお酒は、酢やレモンを使った料理とよく合います' },
  { name: '寿司', ideal: [3, 2, 2, 3, 4, 2], temps: ['cold', 'room'], types: /吟醸|純米/, why: '主張しすぎない香りとキレで、酢飯とネタの両方に寄り添います' },
  { name: '天ぷら', ideal: [3, 2, 3, 3, 4, 2], temps: ['cold', 'room'], types: /吟醸|本醸造/, why: '酸とキレが、揚げ油をすっきり洗い流します' },
  { name: '蕎麦', ideal: [3, 2, 2, 3, 4, 2], temps: ['cold', 'room'], types: /吟醸|本醸造/, why: '香りの穏やかな辛口は、蕎麦の香りを邪魔しません' },
  { name: '冷奴・枝豆', ideal: [2, 2, 2, 3, 4, 2], temps: ['cold'], types: /本醸造|普通酒|純米/, why: '軽い肴には、すっきりした冷やがよく合います' },
  { name: '漬物・浅漬け', ideal: [2, 2, 3, 3, 4, 2], temps: ['cold', 'room'], types: /本醸造|普通酒/, why: '塩気と歯ごたえに、キレのあるお酒が合います' },
  { name: '酢の物', ideal: [3, 2, 4, 2, 3, 1], temps: ['cold'], types: /吟醸|生酒/, why: '酸味どうしが重なって、さっぱりと楽しめます' },
  { name: '春野菜（アスパラ・菜の花）', ideal: [4, 2, 3, 2, 3, 1], temps: ['cold'], types: /吟醸|生酒/, why: '青い香りと苦みに、爽やかな香りのお酒が合います' },
  { name: '焼き魚（塩焼き）', ideal: [2, 2, 2, 4, 4, 3], temps: ['room', 'warm'], types: /純米|本醸造/, why: '魚の脂と焼いた香ばしさに、旨味のある辛口が合います' },
  { name: 'サンマの塩焼き', ideal: [1, 2, 2, 4, 4, 4], temps: ['room', 'warm'], types: /ひやおろし|純米/, why: '秋の脂ののった魚には、熟したひやおろしや燗がよく合います' },
  { name: '煮魚・サバの味噌煮', ideal: [1, 3, 2, 5, 2, 4], temps: ['warm'], types: /純米|生酛|山廃/, why: '甘辛い煮汁には、旨味とコクのあるお酒の燗が負けません' },
  { name: '焼き鳥（塩）', ideal: [2, 2, 3, 4, 4, 3], temps: ['room', 'warm'], types: /純米|本醸造/, why: '塩の香ばしさに、キレと旨味のバランスがよいお酒が合います' },
  { name: '焼き鳥（たれ）', ideal: [1, 3, 2, 5, 3, 4], temps: ['warm'], types: /純米|山廃|生酛/, why: '甘いたれには、コクのある燗酒が合います' },
  { name: 'だし巻き卵', ideal: [2, 3, 2, 4, 3, 3], temps: ['room', 'warm'], types: /純米|本醸造/, why: 'だしの旨味と、お酒の米の旨味が重なります' },
  { name: '白和え・胡麻和え', ideal: [2, 3, 2, 4, 3, 3], temps: ['room'], types: /純米/, why: 'やさしい甘みとコクに、穏やかな純米酒が寄り添います' },
  { name: 'おでん', ideal: [1, 2, 2, 5, 3, 3], temps: ['warm'], types: /純米|本醸造/, why: 'だしの旨味と燗酒の旨味が重なり、体も温まります' },
  { name: '湯豆腐・寄せ鍋', ideal: [1, 2, 2, 4, 3, 3], temps: ['warm'], types: /本醸造|純米/, why: '淡い味の鍋には、すっきりした燗がよく合います' },
  { name: 'もつ煮', ideal: [1, 2, 2, 5, 3, 5], temps: ['warm'], types: /山廃|生酛|純米/, why: '濃い味と脂には、骨太なお酒の燗が負けません' },
  { name: 'すき焼き', ideal: [1, 4, 2, 5, 2, 5], temps: ['warm'], types: /純米|古酒/, why: '甘辛い割下と牛の脂に、コクと甘みのあるお酒が合います' },
  { name: 'うなぎの蒲焼', ideal: [1, 3, 2, 5, 2, 5], temps: ['warm', 'room'], types: /純米|古酒/, why: '濃いたれと脂に、旨味の厚いお酒が寄り添います' },
  { name: '西京焼き・照り焼き', ideal: [2, 4, 2, 4, 2, 4], temps: ['room', 'warm'], types: /純米/, why: '味噌やみりんの甘みに、ふくよかなお酒が合います' },
  { name: '塩辛・酒盗', ideal: [1, 2, 3, 5, 3, 5], temps: ['room', 'warm'], types: /山廃|生酛|古酒|純米/, why: '塩気と発酵の旨味には、濃醇なお酒や燗が負けません' },
  { name: 'からすみ・このわた', ideal: [2, 2, 2, 5, 3, 5], temps: ['room', 'warm'], types: /純米|古酒/, why: '凝縮した旨味の珍味には、コクのあるお酒が合います' },
  { name: '唐揚げ', ideal: [2, 3, 3, 4, 4, 3], temps: ['cold', 'room'], types: /純米|本醸造|生酒/, why: '揚げ物の油を、酸とキレがすっきり流します' },
  { name: '餃子', ideal: [2, 2, 3, 4, 4, 3], temps: ['cold', 'room'], types: /純米|本醸造/, why: '肉汁とにんにくに、キレのある旨口が合います' },
  { name: 'ステーキ・焼肉', ideal: [1, 3, 3, 5, 3, 5], temps: ['room', 'warm'], types: /山廃|生酛|古酒|原酒/, why: '肉の旨味と脂には、酸と骨格のしっかりしたお酒が合います' },
  { name: '麻婆豆腐など辛い料理', ideal: [2, 4, 3, 4, 2, 4], temps: ['cold'], types: /生酒|原酒|純米/, why: '辛さは、甘みのある冷たいお酒がやわらげてくれます' },
  { name: '生ハム・フルーツ', ideal: [5, 4, 3, 2, 2, 2], temps: ['cold'], types: /大吟醸|吟醸|スパークリング/, why: '華やかな香りと甘みが、生ハムの塩気や果物の香りに寄り添います' },
  { name: 'フレッシュチーズ・カマンベール', ideal: [4, 4, 3, 3, 2, 3], temps: ['cold'], types: /吟醸|生酒|にごり/, why: 'ミルキーな味わいに、果実のような香りのお酒が合います' },
  { name: 'ブルーチーズ', ideal: [3, 4, 3, 4, 2, 5], temps: ['room'], types: /古酒|貴醸酒|山廃/, why: '強い塩気と香りには、熟成した甘めのお酒が合います' },
  { name: 'チョコレート・和菓子', ideal: [3, 5, 2, 3, 1, 4], temps: ['room', 'cold'], types: /貴醸酒|古酒|にごり/, why: '甘いお酒どうしで、デザートのように楽しめます' },
];

// 味わいの記録がないときに、種類から推測する目安の味わい
const TYPE_TASTE = [
  [/大吟醸/, [4, 3, 2, 2, 3, 2]],
  [/吟醸/, [4, 3, 2, 3, 3, 2]],
  [/生酛|山廃/, [2, 2, 4, 5, 3, 4]],
  [/古酒|貴醸酒/, [3, 5, 2, 4, 2, 5]],
  [/にごり|スパークリング/, [3, 4, 3, 3, 2, 3]],
  [/純米/, [2, 3, 2, 4, 3, 3]],
  [/本醸造|普通酒/, [2, 2, 2, 3, 4, 2]],
];

const AXES = ['aroma', 'sweet', 'acid', 'umami', 'dry', 'body'];

function tasteVector(r, avgTaste) {
  if (avgTaste) return AXES.map((k) => avgTaste[k] ?? 3);
  return TYPE_TASTE.find(([re]) => re.test(r.type || ''))?.[1] || [3, 3, 3, 3, 3, 3];
}

const dist = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));

/** 飲んだときの温度（冷や・常温・燗） */
function servedTemps(r, isWarm, isCold) {
  const out = new Set();
  for (const t of r.tastings || []) {
    for (const x of t.temps || []) out.add(isWarm(x) ? 'warm' : isCold(x) ? 'cold' : 'room');
  }
  return out;
}

/**
 * お酒 r に合いそうな肴を3つ返す。
 * ctx = { avgTaste, isWarm, isCold }
 * 戻り値: [{ name, why, notes: [合わせた理由の補足] }]
 */
export function suggestPairings(r, ctx, n = 3) {
  const v = tasteVector(r, ctx.avgTaste);
  const temps = servedTemps(r, ctx.isWarm, ctx.isCold);
  const kind = `${r.type || ''} ${(r.tags || []).join(' ')} ${r.name || ''}`;
  const scored = DISHES.map((d) => {
    const notes = [];
    let score = 1 - dist(v, d.ideal) / 8;
    if ([...temps].some((t) => d.temps.includes(t))) {
      score += 0.15;
      const t = d.temps.find((x) => temps.has(x));
      notes.push({ cold: '冷やで飲んだお酒', room: '常温で飲んだお酒', warm: '燗で飲んだお酒' }[t]);
    }
    if (d.types.test(kind)) {
      score += 0.12;
      notes.push(`${r.type || 'この種類'}と好相性`);
    }
    if (r.smv != null) {
      if (r.smv >= 5 && d.ideal[4] >= 4) { score += 0.06; notes.push('辛口（日本酒度が高め）'); }
      if (r.smv <= -2 && d.ideal[1] >= 3) { score += 0.06; notes.push('甘口（日本酒度が低め）'); }
    }
    if (r.acidity != null) {
      if (r.acidity >= 1.7 && d.ideal[2] >= 3) { score += 0.06; notes.push('酸がしっかり'); }
      if (r.acidity <= 1.2 && d.ideal[2] <= 2) { score += 0.04; notes.push('酸がおだやか'); }
    }
    return { name: d.name, why: d.why, notes, score };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, n);
}

/**
 * 自分の記録の中から、味わいの近いお酒を返す。
 * all: 全記録、avgOf(r): その記録の平均の味わい
 */
export function similarBottles(r, all, avgOf, n = 3) {
  const v = tasteVector(r, avgOf(r));
  return all
    .filter((x) => x.id !== r.id)
    .map((x) => {
      let d = dist(v, tasteVector(x, avgOf(x)));
      if (x.type && x.type === r.type) d -= 0.6;
      if (x.pref && x.pref === r.pref) d -= 0.2;
      if (r.smv != null && x.smv != null) d += Math.abs(r.smv - x.smv) * 0.08;
      return { r: x, d, pct: Math.max(0, Math.round(100 - Math.max(0, d) * 12)) };
    })
    .sort((a, b) => a.d - b.d)
    .slice(0, n);
}
