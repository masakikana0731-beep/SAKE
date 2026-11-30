// AI を使わずにラベル情報を補完する仕組み
//  1) 内蔵の銘柄辞書＋自分の記録から覚えた辞書  2) ラベル文字のルール解析  3) Wikipedia 検索（無料・APIキー不要）
import profile from './profile.js';
import { PREFS } from './data.js';

const BUILTIN = profile.brands.map(([name, brewery, pref]) => ({ name, brewery, pref, source: 'builtin' }));
const byLength = (a, b) => b.length - a.length;
const TYPE_WORDS = [...profile.types].sort(byLength);
const RICE_WORDS = [...new Set(profile.rices)].sort(byLength);
const PREF_SHORT = PREFS.map((p) => [p, p === '北海道' ? p : p.replace(/[都府県]$/, '')]);
const MY_KEY = `${profile.id}.myBrands`;

// 全角数字・記号を半角に寄せ、改行や空白を取り除く（縦書きOCRは1文字ずつ改行されがち）
export function normalize(text) {
  return String(text || '')
    .replace(/[０-９．％]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\s　]+/g, '');
}

// ---- 自分の辞書：保存した記録の「銘柄→酒蔵・産地」を覚え、次回から優先して使う（この端末内のみ）
function loadMine() {
  try {
    return JSON.parse(localStorage.getItem(MY_KEY) || '{}');
  } catch {
    return {};
  }
}

export function learn(record) {
  const name = normalize(record.name);
  if (!name || !(record.brewery || record.pref)) return;
  const mine = loadMine();
  mine[name] = { brewery: record.brewery || '', pref: record.pref || '', type: record.type || '' };
  try {
    localStorage.setItem(MY_KEY, JSON.stringify(mine));
  } catch {}
}

function allBrands() {
  const mine = Object.entries(loadMine()).map(([name, v]) => ({ name, ...v, source: 'mine' }));
  const mineNames = new Set(mine.map((b) => b.name));
  return [...mine, ...BUILTIN.filter((b) => !mineNames.has(b.name))];
}

/** 名前（入力欄の値）に一致する銘柄。完全一致を優先し、2文字以上なら前方一致も許す */
export function findBrand(name) {
  const n = normalize(name);
  if (!n) return null;
  const brands = allBrands();
  return brands.find((b) => b.name === n) ||
    (n.length >= 2 ? brands.find((b) => b.name.length >= 2 && (n.startsWith(b.name) || b.name.startsWith(n))) : null);
}

/** ラベル全文に含まれる銘柄（誤検出を避けるため2文字以上の銘柄だけ探す） */
export function findBrandInText(text) {
  const t = normalize(text);
  return allBrands().filter((b) => b.name.length >= 2).sort((a, b) => byLength(a.name, b.name)).find((b) => t.includes(b.name)) || null;
}

/** ラベルや説明文から項目を抜き出す。見つかった項目だけを返す */
export function parseLabelText(text) {
  const t = normalize(text);
  const out = {};
  if (!t) return out;

  const polish = t.match(/精米歩合[^\d]{0,6}(\d{1,3})%?/) || t.match(/(\d{2})%精米/);
  if (polish && +polish[1] > 0 && +polish[1] <= 100) out.polish = +polish[1];

  const abv = t.match(/(?:アルコール分?|度数|Alc\.?)[^\d]{0,6}(\d{1,2}(?:\.\d)?)(?:度|%)/i) || t.match(/(\d{1,2}(?:\.\d)?)度以上/);
  if (abv && +abv[1] > 0 && +abv[1] < 100) out.abv = +abv[1];

  // 日本酒度：「日本酒度+3」「日本酒度 -2.5」「日本酒度±0」など（全角の＋−も）
  const smv = t.replace(/[＋]/g, '+').replace(/[−ー－‐]/g, '-').match(/日本酒度[:：]?(±0|[+\-]?\d{1,2}(?:\.\d)?)/);
  if (smv) out.smv = smv[1] === '±0' ? 0 : Math.max(-15, Math.min(15, parseFloat(smv[1])));
  // 酸度：「酸度1.4」
  const acid = t.match(/酸度[:：]?(\d(?:\.\d{1,2})?)/);
  if (acid && +acid[1] > 0 && +acid[1] < 4) out.acidity = +acid[1];

  const rice = RICE_WORDS.find((r) => t.includes(r));
  if (rice) out.rice = rice;

  const type = TYPE_WORDS.find((w) => t.includes(w));
  if (type) out.type = type;

  const pref = PREFS.find((p) => t.includes(p)) || PREF_SHORT.find(([, s]) => s.length >= 2 && t.includes(s + '市'))?.[0];
  if (pref) out.pref = pref;

  const brewery = t.match(/(?:製造者|製造元|蔵元)[:：]?((?:株式会社|有限会社|合名会社|合資会社)?[^\d%,、。・()（）:：]{1,14}?(?:酒造店|酒造場|酒造|醸造店|醸造|銘醸|本店|商店|酒類))/) ||
    t.match(/(?:株式会社|有限会社|合名会社|合資会社)?([^\d%,、。・()（）:：株有合]{1,10}?(?:酒造店|酒造場|酒造|醸造店|醸造|銘醸|酒類))/);
  if (brewery) out.brewery = brewery[1].replace(/^(株式会社|有限会社|合名会社|合資会社)/, '');

  return out;
}

/** 読み取った文字列の「らしさ」：銘柄・項目がどれだけ見つかったか（縦書き／横書きの選択に使う） */
export function textScore(text) {
  const p = parseLabelText(text);
  return Object.keys(p).length * 2 + (findBrandInText(text) ? 5 : 0);
}

const WIKI = 'https://ja.wikipedia.org';

/** Wikipedia で検索して最も近い記事の概要を返す（ネット接続が必要） */
export async function searchWikipedia(name) {
  const q = `${name} ${profile.category}`;
  const sr = await fetch(`${WIKI}/w/api.php?action=query&list=search&format=json&origin=*&srlimit=3&srsearch=${encodeURIComponent(q)}`);
  if (!sr.ok) throw new Error('検索に失敗しました');
  const hits = (await sr.json()).query?.search || [];
  if (!hits.length) return null;
  const hit = hits.find((h) => h.title.includes(normalize(name))) || hits[0];
  const res = await fetch(`${WIKI}/api/rest_v1/page/summary/${encodeURIComponent(hit.title)}`);
  if (!res.ok) throw new Error('記事を取得できませんでした');
  const page = await res.json();
  return {
    title: page.title,
    extract: page.extract || '',
    url: page.content_urls?.mobile?.page || `${WIKI}/wiki/${encodeURIComponent(hit.title)}`,
  };
}

export const googleUrl = (name) => `https://www.google.com/search?q=${encodeURIComponent(`${name} ${profile.category} 酒蔵`)}`;

export const brandNames = () => [...new Set(allBrands().map((b) => b.name))];
