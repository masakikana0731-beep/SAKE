import * as db from './db.js';
import * as im from './correct.js';
import * as cam from './camera.js';
import * as lookup from './lookup.js';
import profile from './profile.js';
import { PREFS, OTHER_ORIGINS, PREF_TILES, shortPref } from './data.js';
import { detectLabel } from './detect.js';
import { makeCard } from './card.js';
import { drawLabel } from './labelart.js';
import { suggestPairings, similarBottles } from './pairing.js';
import { SEASONS, currentSeason, seasonOf, isSeasonalTasting } from './season.js';
import { amakaraSvg, amakaraWords } from './amakara.js';
import { makePoster, makeCsv } from './poster.js';
import { icon, hydrateIcons } from './icons.js';
import { mascot, talk, characterName, currentCharName, tokkuriSvg, OUTFITS, SHAPES, levelOf, setOutfit, setShape, setCustomChar, isCustomChar } from './mascot.js';
import { MODES, DEFAULT_MODE, SORTS, DEFAULT_SORT, sortDef, sortRecords, tableHtml, cellarHtml, cellarCols, flowHtml, attachFlow, glassName, glassOrderOf, glassFor, bottleHtml } from './views.js';
import { buzz, pourTransition, stampFx, petals, countUp } from './fx.js';
import { swipeBack, longPress, dragToClose } from './gestures.js';
import { PALETTES, applyPalette, applyTimeOfDay, greeting, tapLine, EMPTY_SHELF, EMPTY_SHOP } from './themes.js';
import * as filters from './filters.js';
import {
  uid, isoDate, migrate, sortedTastings, latest, avgRating, avgTaste, lastDate, displayName, allTastings,
} from './model.js';

// 保存する写真の大きさ。ラベルが見分けられれば十分なので、強めに圧縮して端末の容量を節約する
const IMAGE = { max: 1000, quality: 0.6 };
const THUMB = { max: 320, quality: 0.6 };
const compress = (canvas, o) => im.toBlob(im.scaleDown(canvas, o.max), 'image/jpeg', o.quality);

const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const AXES = profile.tasteAxes;
const KEY = (k) => `${profile.id}.${k}`;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 評価は5つの点で表す（半分は0.5刻みで丸める）
const stars = (n) => {
  const v = Math.round((n || 0) * 2) / 2;
  const dots = [1, 2, 3, 4, 5].map((i) => `<i class="${v >= i ? 'on' : v >= i - 0.5 ? 'half' : ''}"></i>`).join('');
  return `<span class="rate" role="img" aria-label="評価 ${v} / 5">${dots}</span>`;
};
const starsText = (n) => {
  const r = Math.round(n || 0);
  return '★'.repeat(r) + '☆'.repeat(5 - r);
};
const today = () => isoDate();
const store = {
  get(k, fallback = null) {
    try {
      const v = localStorage.getItem(KEY(k));
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(KEY(k), JSON.stringify(v));
    } catch {}
  },
};

const state = {
  records: [],
  urls: new Map(),
  draft: null,
  form: { mode: 'new', bottleId: null, tastingId: null },
  formTags: new Set(),
  detailId: null,
  filter: filters.emptyFilter(),
  wishes: [],
  wishUrls: new Map(),
  captureFor: 'record', // 撮影した写真の行き先：record（飲んだ記録）| wish（気になる酒）
  promoteWish: null, // 気になる酒から記録に移すときの id
  addPhotoTo: null, // 詳細から写真を足すとき { id, kind }
  detailUrls: [],
  detailPhotoIndex: 0,
  compareMode: false,
  compareSel: new Set(),
  formUrl: null,
  detailUrl: null,
  cardUrl: null,
  lastField: null,
  reviewYear: new Date().getFullYear(),
  viewMode: DEFAULT_MODE,
  sort: { ...DEFAULT_SORT },
  flowId: null,
  flowCtl: null,
};

const findRec = (id) => state.records.find((r) => r.id === id);

// ---------------------------------------------------------------- UI helpers
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 2800);
}

function busy(on, msg = '処理中…') {
  $('#busy').hidden = !on;
  $('#busy-msg').textContent = msg;
}

// confirm() はアプリ内ブラウザ等で使えない場合があるため自前のダイアログ
function ask(msg, yes = 'OK') {
  return new Promise((resolve) => {
    $('#dialog-msg').textContent = msg;
    $('#dialog-yes').textContent = yes;
    $('#dialog').hidden = false;
    const done = (v) => {
      $('#dialog').hidden = true;
      resolve(v);
    };
    $('#dialog-yes').onclick = () => done(true);
    $('#dialog-no').onclick = () => done(false);
  });
}

const nextFrame = () => new Promise((r) => setTimeout(r, 30));

// ---------------------------------------------------------------- 落款獲得のお祝い
function celebrate(names) {
  const badges = profile.badges.filter((b) => names.includes(b.name));
  $('#celebrate-mascot').innerHTML = mascot('cheers', 'big');
  $('#celebrate-stamps').innerHTML = badges.map((b, i) =>
    `<div class="badge on" style="animation-delay:${0.25 + i * 0.18}s"><span class="stamp">${b.icon}</span><b>${b.name}</b><small>${b.desc}</small></div>`).join('');
  $('#celebrate-msg').textContent = 'おめでとう！ 酒歴の画面で、集めた落款を見られるよ。';
  $('#celebrate').hidden = false;
  $('#celebrate-close').focus();
}
$('#celebrate-close').onclick = () => ($('#celebrate').hidden = true);

// ---------------------------------------------------------------- 表示設定（文字の大きさ・明るさ）
/** とっくりちゃんの着せ替え：おまかせ（いちばん新しく着られるようになった装い）か、選んだ装い */
function applyOutfit() {
  const s = store.get('settings', {});
  const n = state.records?.length || 0;
  const lv = levelOf(n);
  const want = s.outfit || 'auto';
  const ok = (id) => OUTFITS.find((o) => o.id === id && n >= o.need);
  setOutfit(want !== 'auto' && ok(want) ? want : lv.latest.id);
  const shape = SHAPES.find((x) => x.id === s.shape && n >= x.need) ? s.shape : 'standard';
  setShape(shape);
  const host = $('#outfits');
  if (!host) return;
  $('#shapes').innerHTML = SHAPES.map((x) => {
    const open = n >= x.need;
    return `<button type="button" class="outfit" data-shape-set="${x.id}" aria-pressed="${x.id === shape}" ${open ? '' : 'disabled'} title="${open ? x.desc : ''}">
      <span class="outfit-pic">${tokkuriSvg('normal', undefined, undefined, x.id)}</span>
      <b>${open ? x.name : '？？？'}</b><small>${open ? x.desc : `あと${x.need - n}銘柄`}</small></button>`;
  }).join('');
  $('#outfit-level').innerHTML = `<b>Lv${lv.level}</b> ${lv.title}${lv.next ? `<small>次の着せ替えまで あと${lv.next.need - n}銘柄</small>` : '<small>すべて着られます</small>'}`;
  host.innerHTML = [`<button type="button" class="outfit" data-outfit-set="auto" aria-pressed="${want === 'auto' || !ok(want)}"><span class="outfit-auto">おまかせ</span><small>いちばん新しい装い</small></button>`]
    .concat(OUTFITS.map((o) => {
      const open = n >= o.need;
      return `<button type="button" class="outfit" data-outfit-set="${o.id}" aria-pressed="${want === o.id && open}" ${open ? '' : 'disabled'}>
        <span class="outfit-pic">${tokkuriSvg('normal', undefined, o.id)}</span>
        <b>${open ? o.name : '？？？'}</b><small>${open ? `Lv${OUTFITS.indexOf(o) + 1} ${o.title}` : `あと${o.need - n}銘柄`}</small></button>`;
    })).join('');
}

// ---------------------------------------------------------------- 看板キャラ（読み込んだキャラ）
let charList = []; // [{ id, name, images: { expr: Blob } }]
let charUrls = [];
const EXPRS = ['normal', 'happy', 'wink', 'surprised', 'sleepy', 'cheers'];

async function loadChars() {
  try {
    charList = (await db.chars.all()).sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    charList = [];
  }
  applyChar();
}

function applyChar() {
  charUrls.forEach((u) => URL.revokeObjectURL(u));
  charUrls = [];
  const id = store.get('settings', {}).char;
  const c = charList.find((x) => x.id === id);
  if (c) {
    const urls = {};
    for (const [k, v] of Object.entries(c.images)) {
      urls[k] = (Array.isArray(v) ? v : [v]).map((b) => URL.createObjectURL(b)); // パラパラ用に複数枚のこともある
      charUrls.push(...urls[k]);
    }
    setCustomChar({ name: c.name, urls });
  } else setCustomChar(null);
  renderCharPicker();
}

function renderCharPicker() {
  const host = $('#chars');
  if (!host) return;
  const cur = isCustomChar() ? store.get('settings', {}).char : 'tokkuri';
  const card = (id, pic, name, sub, del) => `<div class="char-card">
    <button type="button" class="outfit" data-char-set="${esc(id)}" aria-pressed="${id === cur}">
      <span class="outfit-pic">${pic}</span><b>${esc(name)}</b><small>${sub}</small></button>
    ${del ? `<button type="button" class="char-del" data-char-del="${esc(id)}" aria-label="${esc(name)}を削除">${icon('trash')}</button>` : ''}</div>`;
  host.innerHTML = card('tokkuri', tokkuriSvg('normal'), 'とっくりちゃん', '内蔵のキャラ', false)
    + charList.map((c) => {
      const first = [c.images.normal || Object.values(c.images)[0]].flat()[0];
      const thumb = URL.createObjectURL(first);
      charUrls.push(thumb);
      const n = EXPRS.filter((e) => c.images[e]).length;
      const frames = EXPRS.reduce((m, e) => Math.max(m, [c.images[e] || []].flat().length), 0);
      return card(c.id, `<img src="${thumb}" alt="">`, c.name, `表情 ${n}/6${frames > 1 ? `・最大${frames}コマ` : ''}`, true);
    }).join('');
  // 着せ替え・形は内蔵のとっくりちゃんのときだけ
  $$('.tokkuri-only').forEach((el) => el.classList.toggle('off', isCustomChar()));
}

/** sake-characters.json（漫画スタジオから書き出したもの）を読み込む */
async function importChars(file) {
  let data;
  try {
    if (file.size > 30 * 1024 * 1024) throw new Error('big');
    data = JSON.parse(await file.text());
  } catch {
    toast('このファイルは読み込めません（sake-characters.json を選んでください）');
    return;
  }
  if (data?.format !== 'sake-label-book-characters' || !Array.isArray(data.chars)) {
    toast('キャラのファイルではないようです（sake-characters.json を選んでください）');
    return;
  }
  let added = 0, lastId = null;
  for (const c of data.chars.slice(0, 30)) {
    const images = {};
    for (const e of EXPRS) {
      // 1枚（文字列）でも、パラパラ漫画の複数枚（配列・最大12コマ）でもよい。画像（data:image/png|webp|jpeg）だけを受け付ける
      const list = [c.images?.[e]].flat().slice(0, 12);
      const blobs = [];
      for (const url of list) {
        if (typeof url !== 'string' || !/^data:image\/(png|webp|jpeg);base64,/.test(url)) continue;
        try {
          blobs.push(await (await fetch(url)).blob());
        } catch {}
      }
      if (blobs.length) images[e] = blobs;
    }
    if (!images.normal) images.normal = Object.values(images)[0];
    if (!images.normal) continue;
    const id = `char_${String(c.id || c.name || added).replace(/[^\w\-]/g, '_').slice(0, 60)}`;
    await db.chars.put({ id, name: String(c.name || 'キャラ').slice(0, 40), images, source: String(c.source || ''), createdAt: Date.now() + added });
    added++;
    lastId = id;
  }
  if (!added) {
    toast('使える絵が入っていませんでした');
    return;
  }
  const s = store.get('settings', {});
  s.char = lastId;
  store.set('settings', s);
  await loadChars();
  applySettings();
  toast(`${added}人のキャラを読み込みました。看板キャラを切り替えました`);
}
$('#chars-import').onchange = (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f) importChars(f);
};
$('#chars').addEventListener('click', async (e) => {
  const del = e.target.closest('[data-char-del]');
  if (!del) return;
  e.stopPropagation();
  const c = charList.find((x) => x.id === del.dataset.charDel);
  if (!c || !(await ask(`「${c.name}」をこの端末から削除しますか？（もう一度読み込めば戻せます）`, '削除する'))) return;
  await db.chars.del(c.id);
  await loadChars();
});

function applySettings() {
  const s = store.get('settings', { fs: 'm', theme: 'auto' });
  const root = document.documentElement;
  root.dataset.fs = s.fs;
  // 画面モード：ふつう（UI 2.0）｜片手でさっと（one.css）
  if (s.ui === 'one') root.dataset.ui = 'one';
  else delete root.dataset.ui;
  if (s.theme === 'auto') delete root.dataset.theme;
  else root.dataset.theme = s.theme;
  const light = s.theme === 'light' || (s.theme === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
  // ページによっては theme-color の設定欄がない（claude.ai で開いたときなど）
  const themeMeta = $('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = light ? '#f1f0ec' : '#0e0e0d';
  $$('#settings [data-fs]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fs === s.fs)));
  $$('#settings [data-theme-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeSet === s.theme)));
  $$('#settings [data-ui-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.uiSet === (s.ui === 'one' ? 'one' : 'std'))));
  applyOutfit();
  const pal = applyPalette(s.palette);
  $('#palettes').innerHTML = PALETTES.map((x) => `<button type="button" class="palette" data-palette-set="${x.id}" aria-pressed="${x.id === pal}">
    <span class="sw">${x.sw.map((c) => `<i style="background:${c}"></i>`).join('')}</span><span><b>${x.name}</b><small>${x.desc}</small></span></button>`).join('');
}
$('#settings').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const s = store.get('settings', { fs: 'm', theme: 'auto' });
  if (b.dataset.fs) s.fs = b.dataset.fs;
  else if (b.dataset.themeSet) s.theme = b.dataset.themeSet;
  else if (b.dataset.uiSet) {
    s.ui = b.dataset.uiSet === 'one' ? 'one' : null;
    buzz(8);
  } else if (b.dataset.charSet) {
    s.char = b.dataset.charSet === 'tokkuri' ? null : b.dataset.charSet;
    store.set('settings', s);
    applyChar();
    applySettings();
    buzz(8);
    return;
  } else if (b.dataset.shapeSet) {
    s.shape = b.dataset.shapeSet;
    buzz(8);
  } else if (b.dataset.outfitSet) {
    s.outfit = b.dataset.outfitSet;
    buzz(8);
  } else if (b.dataset.paletteSet) {
    s.palette = b.dataset.paletteSet;
    buzz(8);
  } else return;
  store.set('settings', s);
  applySettings();
});
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', applySettings);

// ---------------------------------------------------------------- 年齢確認・はじめての案内
function installHelp() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) {
    return 'すでにアプリとして開いています。このまま使えます。';
  }
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return 'Safari の下にある共有ボタン（□に↑）を押し、「ホーム画面に追加」を選びます。';
  if (/Android/.test(ua)) return 'Chrome 右上の「⋮」を押し、「ホーム画面に追加」または「アプリをインストール」を選びます。';
  return 'スマホのブラウザで開き、メニューから「ホーム画面に追加」を選ぶと、アプリのように使えます。';
}

const INTRO = [
  { expr: 'wink', title: 'はじめまして', get body() { return `${currentCharName()}です。あなたが飲んだ日本酒を、ラベルの写真といっしょに残すお手伝いをするよ。`; } },
  { expr: 'normal', title: '撮る', body: 'ラベルを撮るか、写真を選んでね。ラベルの四隅はわたしが自動で見つけるよ。' },
  { expr: 'happy', title: '記録する', body: '銘柄を選ぶと、酒蔵と産地を入れておくね。急ぐときは「さっと保存」で写真と評価だけでも大丈夫。' },
  { expr: 'cheers', title: '何度でも楽しむ', body: '同じお酒を飲み直したら記録を足してね。冷やと燗の違いや、飲み比べもできるよ。' },
  { expr: 'wink', title: 'ホーム画面に追加', body: '' },
];
let introIndex = 0;

function showGate() {
  const age = store.get('age');
  $('#gate').hidden = false;
  $('#gate-age').hidden = age === 'ok' || age === 'under';
  $('#gate-under').hidden = age !== 'under';
  $('#gate-intro').hidden = true;
  if (age === 'ok') startIntro();
}
function startIntro() {
  introIndex = 0;
  $('#gate').hidden = false;
  $('#gate-age').hidden = true;
  $('#gate-intro').hidden = false;
  renderIntro();
}
function renderIntro() {
  const s = INTRO[introIndex];
  $('#intro-slide').innerHTML = `<p class="intro-no">${String(introIndex + 1).padStart(2, '0')} / ${String(INTRO.length).padStart(2, '0')}</p><h2>${s.title}</h2>${talk(esc(s.body || installHelp()), s.expr, 'intro-talk')}`;
  $('#intro-dots').innerHTML = INTRO.map((_, i) => `<i class="${i === introIndex ? 'on' : ''}"></i>`).join('');
  $('#intro-next').textContent = introIndex === INTRO.length - 1 ? 'はじめる' : '次へ';
}
function endIntro() {
  store.set('onboarded', true);
  $('#gate').hidden = true;
}
$('#age-yes').onclick = () => {
  store.set('age', 'ok');
  if (store.get('onboarded')) $('#gate').hidden = true;
  else startIntro();
};
$('#age-no').onclick = () => {
  store.set('age', 'under');
  $('#gate-age').hidden = true;
  $('#gate-under').hidden = false;
};
$('#intro-next').onclick = () => {
  if (introIndex < INTRO.length - 1) {
    introIndex++;
    renderIntro();
  } else endIntro();
};
$('#intro-skip').onclick = endIntro;
$('#show-intro').onclick = startIntro;

// ---------------------------------------------------------------- navigation
const VIEWS = ['list', 'wish', 'capture', 'crop', 'adjust', 'form', 'detail', 'compare', 'stats', 'settings'];
const RENDER = {
  list: () => renderList(),
  capture: () => openCamera(),
  crop: () => renderCrop(),
  adjust: () => renderAdjust(),
  detail: () => renderDetail(),
  compare: () => renderCompare(),
  stats: () => {
    state.statsAnimate = true;
    renderStats();
  },
  wish: () => renderWish(),
  settings: () => renderSettings(),
};

function go(view, push = true) {
  if ((view === 'crop' || view === 'adjust') && !state.draft?.src) view = 'list';
  if (view === 'adjust' && !state.draft?.warped) view = 'list';
  if (view === 'form' && !formReady()) view = 'list';
  if (view === 'detail' && !findRec(state.detailId)) view = 'list';
  if (view === 'compare' && state.compareSel.size < 2) view = 'list';

  for (const v of VIEWS) $('#view-' + v).hidden = v !== view;
  // 見た目用の目印（画面ごとの調整は ui.css。仕組みには使わない）
  document.body.dataset.view = view;
  document.body.dataset.mode = view === 'form' ? state.form?.mode || '' : '';
  // 撮影から続けて記録するときだけ、上に「撮る → 四隅 → 色 → 記録」を出す
  const fm = state.form?.mode;
  document.body.dataset.steps = view === 'form' && ((fm === 'new' && !state.promoteWish) || (fm === 'wish' && state.draft?.blob)) ? 'on' : '';
  document.body.dataset.capture = state.captureFor === 'wish' ? 'wish' : 'record';
  const isWishForm = view === 'form' && state.form.mode.startsWith('wish');
  const creating = ['capture', 'crop', 'adjust'].includes(view) || (view === 'form' && state.form.mode === 'new');
  const tab = ['stats', 'settings', 'wish'].includes(view) ? view
    : isWishForm || (creating && state.captureFor === 'wish') ? 'wish'
      : creating ? 'capture' : 'list';
  $$('.tab').forEach((b) => b.classList.toggle('active', b.dataset.view === tab));
  if (view !== 'capture') cam.stop();
  if (push) history.pushState({ view }, '', '#' + view);
  window.scrollTo(0, 0);
  RENDER[view]?.();
}

window.addEventListener('popstate', (e) => go(e.state?.view || 'list', false));
$$('.tab').forEach((b) => (b.onclick = () => {
  if (b.dataset.view === 'capture') {
    // 撮影タブから始めるときは、いつも「飲んだ記録」
    state.captureFor = 'record';
    state.promoteWish = null;
    state.addPhotoTo = null;
  }
  go(b.dataset.view);
}));

function formReady() {
  const m = state.form.mode;
  if (m === 'new') return !!state.draft?.blob;
  if (m === 'wish') return true;
  if (m === 'wish-edit') return !!findWish(state.form.bottleId);
  return !!findRec(state.form.bottleId);
}

// ---------------------------------------------------------------- data
const findWish = (id) => state.wishes.find((w) => w.id === id);

async function reloadWishes() {
  for (const u of state.wishUrls.values()) URL.revokeObjectURL(u);
  state.wishUrls.clear();
  state.wishes = await db.wish.all();
  const n = state.wishes.length;
  const badge = $('.tab[data-view="wish"] .tab-badge') || $('.tab[data-view="wish"]').appendChild(Object.assign(document.createElement('b'), { className: 'tab-badge' }));
  badge.textContent = n;
  badge.hidden = !n;
}

function wishThumbUrl(w) {
  let u = state.wishUrls.get(w.id);
  if (!u) {
    u = URL.createObjectURL(w.thumb || w.image);
    state.wishUrls.set(w.id, u);
  }
  return u;
}

async function reload() {
  for (const u of state.urls.values()) URL.revokeObjectURL(u);
  state.urls.clear();
  const rows = await db.all();
  for (const r of rows) if (migrate(r)) await db.put(r);
  state.records = rows;
  $('#count').textContent = `${rows.length} ${profile.unit}`;
  applyOutfit();
}

function thumbUrl(r) {
  let u = state.urls.get(r.id);
  if (!u) {
    u = URL.createObjectURL(r.thumb || r.image);
    state.urls.set(r.id, u);
  }
  return u;
}

function badgeContext(records) {
  return {
    bottles: records,
    tastings: allTastings(records),
    prefs: new Set(records.map((r) => r.pref).filter((p) => PREFS.includes(p))),
  };
}
const earnedBadges = (records) => {
  const ctx = badgeContext(records);
  return profile.badges.filter((b) => b.test(ctx)).map((b) => b.name);
};
const allTags = () => [...new Set(state.records.flatMap((r) => r.tags || []))];

// ---------------------------------------------------------------- list
// ---------------------------------------------------------------- 絞り込み
const filterHelpers = () => ({
  ...viewHelpers(), glassName, glassOrderOf, isWarm: profile.isWarm, isCold: profile.isCold,
});

function filtered() {
  const q = $('#q').value.trim().toLowerCase();
  const h = filterHelpers();
  return state.records.filter((r) =>
    filters.matches(r, state.filter, h) &&
    (!q || [r.name, r.brewery, r.type, r.pref, r.rice, ...(r.tags || []),
      ...(r.tastings || []).flatMap((t) => [t.notes, t.place, t.pairing])].join(' ').toLowerCase().includes(q)));
}

function renderActiveFilters() {
  const opts = filters.options(state.records, filterHelpers());
  const chips = filters.activeChips(state.filter, opts);
  const box = $('#active-filters');
  box.hidden = !chips.length;
  box.innerHTML = chips.map((c) =>
    `<button type="button" class="chip on" data-remove-g="${c.g}" data-remove-v="${esc(c.v)}" aria-label="${esc(c.label)} を外す">${esc(c.label)}${icon('close')}</button>`).join('') +
    (chips.length > 1 ? '<button type="button" class="link" data-remove-all>すべて解除</button>' : '');
  const n = filters.activeCount(state.filter);
  $('#filter-count').hidden = !n;
  $('#filter-count').textContent = n;
  $('#filter-open').classList.toggle('on', !!n);
}

function removeFilter(g, v) {
  if (g === 'rating') state.filter.rating = 0;
  else state.filter[g].delete(v);
}

$('#active-filters').onclick = (e) => {
  if (e.target.closest('[data-remove-all]')) {
    state.filter = filters.emptyFilter();
    renderList();
    return;
  }
  const b = e.target.closest('[data-remove-g]');
  if (!b) return;
  removeFilter(b.dataset.removeG, b.dataset.removeV);
  renderList();
};

function renderFilterSheet() {
  const opts = filters.options(state.records, filterHelpers());
  const f = state.filter;
  $('#filter-body').innerHTML = filters.GROUPS.map((g) => {
    const list = opts[g.key];
    if (!list.length || (g.key === 'rating' && !state.records.some((r) => avgRating(r)))) return '';
    const chips = list.map((o) => {
      const on = g.key === 'rating' ? f.rating === o.value : f[g.key].has(o.value);
      return `<button type="button" class="chip" data-g="${g.key}" data-v="${esc(o.value)}" aria-pressed="${on}">${esc(o.label)}<small>${o.n}</small></button>`;
    }).join('');
    return `<section class="filter-group"><h3>${g.label}</h3><div class="chips">${chips}</div></section>`;
  }).join('') || '<p class="muted small">記録が増えると、絞り込みの項目が出てきます。</p>';
  const n = filtered().length;
  $('#filter-apply').textContent = `${n}本を表示`;
  $('#filter-apply').disabled = n === 0;
}

$('#filter-open').onclick = () => {
  renderFilterSheet();
  $('#filter-sheet').hidden = false;
};
const closeFilter = () => ($('#filter-sheet').hidden = true);
$('#filter-close').onclick = closeFilter;
dragToClose($('#filter-sheet .sheet-box'), $('#filter-sheet .sheet-head'), closeFilter);
$('#filter-apply').onclick = closeFilter;
$('#filter-sheet').onclick = (e) => {
  if (e.target === e.currentTarget) closeFilter(); // 外側をタップで閉じる
};
$('#filter-reset').onclick = () => {
  state.filter = filters.emptyFilter();
  renderList();
  renderFilterSheet();
};
$('#filter-body').onclick = (e) => {
  const b = e.target.closest('[data-g]');
  if (!b) return;
  const g = b.dataset.g;
  if (g === 'rating') state.filter.rating = state.filter.rating === Number(b.dataset.v) ? 0 : Number(b.dataset.v);
  else {
    const set = state.filter[g];
    const v = b.dataset.v;
    if (set.has(v)) set.delete(v);
    else set.add(v);
  }
  state.flowId = null;
  renderList(); // 後ろの一覧もすぐ変わる
  renderFilterSheet();
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#filter-sheet').hidden) closeFilter();
});

// 片手モードのとき、コレクションの上に「今夜の一本」（気になるリストのいちばん新しい1本）を出す
function isOneHand() {
  return document.documentElement.dataset.ui === 'one';
}
function renderTonight() {
  const el = $('#tonight');
  if (!el) return;
  const w = isOneHand() ? [...state.wishes].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0] : null;
  el.hidden = !w;
  if (!w) return;
  const sub = [w.brewery, w.pref, w.shop].filter(Boolean).join(' ・ ');
  el.innerHTML = `<small>今夜の一本（気になるリストから）</small><b>${esc(displayName(w))}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`;
}
$('#tonight').onclick = () => go('wish');

function renderList() {
  let list = filtered();
  renderActiveFilters();
  // 絞り込み中は「表示中 / 全体」を出す
  $('#count').textContent = list.length === state.records.length
    ? `${state.records.length} ${profile.unit}`
    : `${list.length} / ${state.records.length} ${profile.unit}`;

  // 並べ替えはどの表示でも共通（リストの見出し・並べ替えの欄のどちらからでも変えられる）
  list = sortRecords(list, state.sort, viewHelpers());
  syncSortUI();

  renderCollection(list);
  renderTonight();

  const empty = $('#empty');
  empty.hidden = list.length > 0;
  empty.innerHTML = state.records.length
    ? talk('条件に合うお酒が見つからへんかった…。絞り込みを変えてみてね。', 'surprised', 'center')
    : `${EMPTY_SHELF}${talk('最初の一本、待ってるよ。<br>下の <b>撮影</b> からラベルを撮ってみてね。', 'sleepy', 'center')}
       <div class="resume">
         <p class="muted small">以前の記録をバックアップしてある場合は、そのファイルを読み込むと続きから再開できます。</p>
         <label class="btn">${icon('upload')}バックアップから再開<input type="file" class="vh restore-input" accept=".txt,.json,text/plain,application/json"></label>
       </div>`;
  updateCompareBar();
  updateBackupBanner();
}

// 表示モードごとに描き分ける
const TYPE_ORDER = new Map(profile.types.map((t, i) => [t, i]));
const viewHelpers = () => ({
  esc, thumbUrl, displayName, stars, avgRating, lastDate, shortPref, icon,
  typeOrder: (t) => TYPE_ORDER.get(t) ?? 999, // 種類は格付け順（純米大吟醸 → 普通酒）
  prefOrder: (p) => (PREFS.includes(p) ? PREFS.indexOf(p) : 99), // 産地は北から南
  compareMode: state.compareMode, compareSel: state.compareSel,
});

function renderCollection(list) {
  const mode = state.viewMode;
  const host = $('#grid');
  host.className = `collection mode-${mode}${state.compareMode ? ' selecting' : ''}`;
  $$('#viewmode [data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  const h = viewHelpers();
  state.flowCtl = null;
  if (!list.length) host.innerHTML = '';
  else if (mode === 'list') host.innerHTML = tableHtml(list, h, state.sort);
  else if (mode === 'flow') {
    host.innerHTML = flowHtml(list, h);
    setupFlow(list);
  } else host.innerHTML = cellarHtml(list, h, cellarCols(host.clientWidth || window.innerWidth));
}

function setupFlow(list) {
  const start = Math.max(0, list.findIndex((r) => r.id === state.flowId));
  state.flowCtl = attachFlow($('#grid'), start, (i) => {
    const r = list[i];
    const n = r.tastings?.length || 0;
    const avg = avgRating(r);
    state.flowId = r.id;
    $('#flow-bg').src = thumbUrl(r);
    $('#flow-pos').textContent = `${i + 1} / ${list.length}`;
    $('#flow-info').innerHTML = `
      ${r.type ? `<p class="eyebrow">${esc(r.type)}</p>` : ''}
      <h3>${esc(displayName(r))}</h3>
      <p class="muted small">${esc([r.brewery, r.pref].filter(Boolean).join(' ／ ')) || (r.quick ? '詳細未入力' : '&nbsp;')}</p>
      <p class="flow-rate">${stars(avg)}<span>${avg ? avg.toFixed(1) : '—'}</span><span class="muted">${n}回</span></p>
      <button type="button" class="btn primary" data-id="${esc(r.id)}">詳しく見る${icon('arrow-right')}</button>`;
  });
}

let cellarResize = 0;
window.addEventListener('resize', () => {
  if (state.viewMode !== 'cellar') return;
  clearTimeout(cellarResize);
  cellarResize = setTimeout(renderList, 150);
});

function updateCompareBar() {
  const bar = $('#compare-bar');
  bar.hidden = !state.compareMode;
  const n = state.compareSel.size;
  $('#compare-count').textContent = n ? `${n}本を選択中（2〜4本）` : '比べるお酒を2〜4本選んでください';
  $('#compare-go').disabled = n < 2;
}

$('#grid').onclick = (e) => {
  // リストの見出し：同じ列なら昇順・降順を入れ替え、別の列ならその項目のふだんの向きから
  const sortBtn = e.target.closest('[data-sort]');
  if (sortBtn) {
    const key = sortBtn.dataset.sort;
    setSort(state.sort.key === key ? { key, dir: state.sort.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: sortDef(key).dir });
    return;
  }
  if (e.target.closest('[data-flow]')) return;
  const card = e.target.closest('[data-id]');
  if (!card) return;
  // フロー：中央以外をタップしたら、まず中央へ寄せる
  if (card.classList.contains('flow-item') && state.flowCtl && !state.flowCtl.isCenter(card)) {
    state.flowCtl.scrollToIndex(Number(card.dataset.i));
    return;
  }
  const id = card.dataset.id;
  if (state.compareMode) {
    if (state.compareSel.has(id)) state.compareSel.delete(id);
    else if (state.compareSel.size < 4) state.compareSel.add(id);
    else toast('比べられるのは4本までです');
    renderList();
    return;
  }
  openDetailFrom(card, id);
};

/** 瓶をタップしたら、瓶から徳利へ注いで詳細へ（表のときはそのまま） */
function openDetailFrom(card, id) {
  state.detailId = id;
  const bottle = card.querySelector('.bottle');
  const r = findRec(id);
  if (!bottle || !r) return go('detail');
  buzz(8);
  pourTransition(bottle, bottleHtml(r, viewHelpers(), { tag: false }), () => {
    if (!$('#view-list').hidden) go('detail'); // 演出中に戻る操作をしたら開かない
  }, { milky: !!glassFor(r).milky });
}
$('#grid').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('tr[data-id]')) e.target.click();
});
$('#viewmode').onclick = (e) => {
  const b = e.target.closest('[data-mode]');
  if (!b) return;
  state.viewMode = b.dataset.mode;
  store.set('viewMode', state.viewMode);
  // 比べるの選択はリストでだけできるので、ほかの表示にしたら解除する
  if (state.viewMode !== 'list' && state.compareMode) $('#compare-mode').click();
  renderList();
};
$('#q').oninput = renderList;
function setSort(sort) {
  state.sort = sort;
  state.flowId = null; // 並べ替えたら、フローは先頭から
  store.set('sort', sort);
  renderList();
}
function syncSortUI() {
  const def = sortDef(state.sort.key);
  $('#sort-key').value = def.key;
  const asc = state.sort.dir === 'asc';
  // 「昇順／降順」より伝わりやすいよう、項目に合わせた言葉にする
  const label = def.words[asc ? 0 : 1];
  $('#sort-dir').innerHTML = `${icon(asc ? 'sort-asc' : 'sort-desc')}<span>${label}</span>`;
  $('#sort-dir').setAttribute('aria-label', `並べ替えの向き：${label}`);
}
$('#sort-key').onchange = (e) => setSort({ key: e.target.value, dir: sortDef(e.target.value).dir });
$('#sort-dir').onclick = () => setSort({ ...state.sort, dir: state.sort.dir === 'asc' ? 'desc' : 'asc' });
$('#compare-mode').onclick = (e) => {
  state.compareMode = !state.compareMode;
  // 比べるときは、選びやすいリスト表示に切り替える
  if (state.compareMode && state.viewMode !== 'list') state.viewMode = 'list';
  if (!state.compareMode) state.compareSel.clear();
  e.currentTarget.setAttribute('aria-pressed', state.compareMode);
  renderList();
};
$('#compare-go').onclick = () => go('compare');

// 瓶や行を長押し：お気に入り・比べる・削除をその場で
function closeQuickMenu() {
  $('#quick-menu')?.remove();
}
longPress($('#grid'), '[data-id]', (el, x, y) => {
  const r = findRec(el.dataset.id);
  if (!r || state.compareMode) return;
  buzz(15);
  closeQuickMenu();
  const m = document.createElement('div');
  m.id = 'quick-menu';
  m.className = 'quick-menu';
  m.setAttribute('role', 'menu');
  m.innerHTML = `<p class="qm-title">${esc(displayName(r))}</p>
    <button type="button" role="menuitem" data-q="fav">${icon('heart')}${r.fav ? 'お気に入りから外す' : 'お気に入りにする'}</button>
    <button type="button" role="menuitem" data-q="compare">${icon('compare')}ほかのお酒と比べる</button>
    <button type="button" role="menuitem" data-q="retaste">${icon('refill')}また飲んだ</button>
    <button type="button" role="menuitem" class="danger" data-q="del">${icon('trash')}削除</button>`;
  document.body.appendChild(m);
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, x - w / 2))}px`;
  m.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, y - h - 12))}px`;
  m.onclick = async (e) => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    closeQuickMenu();
    const q = b.dataset.q;
    if (q === 'fav') {
      if (!r.fav) petals(x, y);
      await db.put({ ...r, fav: !r.fav });
      await reload();
      toast(r.fav ? 'お気に入りから外しました' : 'お気に入りにしました');
    } else if (q === 'compare') {
      state.compareSel = new Set([r.id]);
      if (!state.compareMode) $('#compare-mode').click();
      else renderList();
    } else if (q === 'retaste') openForm('tasting', r.id);
    else if (q === 'del' && await ask(`「${displayName(r)}」と飲んだ記録をすべて削除しますか？`, '削除する')) {
      await db.del(r.id);
      await reload();
      toast('削除しました');
    }
  };
});
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#quick-menu')) closeQuickMenu();
}, true);
window.addEventListener('scroll', closeQuickMenu, { passive: true });

// 詳細・比較・フォームは、画面の左端から右へなぞると戻る
for (const v of ['detail', 'compare', 'wish', 'settings', 'stats']) swipeBack($('#view-' + v), () => history.back());

// ---------------------------------------------------------------- camera
// 撮影はアプリ内のカメラ映像を最優先で起動する。使えない環境では「カメラで撮る／写真フォルダから選ぶ」の2択を出す
async function openCamera() {
  const msg = $('#cam-msg');
  msg.textContent = 'カメラを起動中…';
  msg.classList.remove('choice');
  $('.cam-controls').hidden = false;
  $('#shutter').disabled = true;
  $('#torch').hidden = true;
  try {
    // 許可ダイアログが出ないまま待ち続ける環境があるため、一定時間で諦めて2択を出す
    await Promise.race([
      cam.start($('#video')),
      new Promise((_, reject) => setTimeout(() => reject(new Error('camera timeout')), 5000)),
    ]);
    msg.textContent = '';
    $('#shutter').disabled = false;
    $('#torch').hidden = !cam.hasTorch();
  } catch (err) {
    console.warn(err);
    cam.stop();
    showCaptureChoice(err?.name === 'NotAllowedError');
  }
}

function showCaptureChoice(denied) {
  const msg = $('#cam-msg');
  msg.classList.add('choice');
  // 下の小さなボタンと同じ内容になるので隠す
  $('.cam-controls').hidden = true;
  msg.innerHTML = `
    <b>${denied ? 'カメラの使用が許可されていません' : 'ここではカメラ映像を表示できません'}</b>
    <span>撮り方を選んでください</span>
    <label class="btn primary big">${icon('camera')}カメラで撮る<input type="file" accept="image/*" capture="environment" class="vh"></label>
    <label class="btn big">${icon('image')}写真フォルダから選ぶ<input type="file" accept="image/*" class="vh"></label>
    <small>「カメラで撮る」で何も起きない場合は、先にスマホのカメラで撮ってから「写真フォルダから選ぶ」を使ってください。${denied ? '<br>アプリ内でカメラを使うには、ブラウザの設定でこのサイトのカメラを「許可」にしてください。' : ''}</small>`;
  $$('input', msg).forEach((i) => (i.onchange = onFile));
}

// カメラもファイル選択も使えない環境でも一連の流れを試せるよう、斜めに写ったラベル風の画像を描く
const SAMPLE_MATRIX = [0.92, 0.06, -0.05, 0.95, 220, 180];
function sampleImage() {
  const c = im.canvasOf(1200, 1600);
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 1200, 1600);
  bg.addColorStop(0, '#5b4a3a');
  bg.addColorStop(1, '#2e241c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 1600);
  ctx.save();
  ctx.setTransform(...SAMPLE_MATRIX);
  ctx.fillStyle = '#e9dfc6';
  ctx.fillRect(0, 0, 760, 1120);
  ctx.strokeStyle = '#b8892f';
  ctx.lineWidth = 10;
  ctx.strokeRect(30, 30, 700, 1060);
  ctx.fillStyle = '#1d1a16';
  ctx.textAlign = 'center';
  ctx.font = 'bold 230px serif';
  ctx.fillText('獺', 380, 360);
  ctx.fillText('祭', 380, 610);
  ctx.font = 'bold 64px serif';
  ctx.fillText('純米大吟醸', 380, 760);
  ctx.font = '40px sans-serif';
  ctx.fillText('精米歩合23% アルコール分16度', 380, 880);
  ctx.fillText('旭酒造 山口県', 380, 950);
  ctx.fillStyle = '#a3262a';
  ctx.fillRect(560, 90, 110, 110);
  ctx.restore();
  return c;
}
$('#sample-btn').onclick = () => {
  const d = startDraft(sampleImage(), 0.06);
  if (!d.autoFound) {
    const m = new DOMMatrix(SAMPLE_MATRIX);
    d.quad = [[0, 0], [760, 0], [760, 1120], [0, 1120]].map(([x, y]) => {
      const p = m.transformPoint({ x, y });
      return [p.x, p.y];
    });
    drawQuad();
  }
};

$('#shutter').onclick = () => {
  buzz(20);
  const frame = cam.capture($('#video'));
  startDraft(im.scaleDown(frame, 2400), 0.12);
};
$('#torch').onclick = () => cam.toggleTorch().catch(() => toast('ライトを切り替えられません'));

async function onFile(e) {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  busy(true, '画像を読み込み中…');
  try {
    startDraft(await im.blobToCanvas(f), 0.06);
  } catch (err) {
    toast(err.message);
  } finally {
    busy(false);
  }
}
$('#file-pick').onchange = onFile;
$('#file-cam').onchange = onFile;

function defaultQuad(w, h, i) {
  return [[w * i, h * i], [w * (1 - i), h * i], [w * (1 - i), h * (1 - i)], [w * i, h * (1 - i)]];
}

function autoQuad(src) {
  try {
    return detectLabel(src);
  } catch (err) {
    console.warn(err);
    return null;
  }
}

function startDraft(src, inset) {
  state.form = { mode: 'new', bottleId: null, tastingId: null };
  const found = autoQuad(src);
  state.draft = {
    src, inset, rot: 0, warped: null, blob: null, thumb: null,
    quad: found || defaultQuad(src.width, src.height, inset),
    autoFound: !!found,
  };
  $('#adj-auto').checked = true;
  $('#adj-sharp').checked = false;
  $('#adj-bright').value = 0;
  $('#adj-contrast').value = 0;
  $('#adj-sat').value = 0;
  go('crop');
  return state.draft;
}

// ---------------------------------------------------------------- crop (四隅)
const cropSvg = $('#crop-svg');
let dragIndex = -1;

function renderCrop() {
  const { src, autoFound } = state.draft;
  const c = $('#crop-canvas');
  c.width = src.width;
  c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0);
  cropSvg.setAttribute('viewBox', `0 0 ${src.width} ${src.height}`);
  $('#crop-hint').textContent = autoFound
    ? 'ラベルを自動で見つけました。ずれていたら丸い点をドラッグして直してください。'
    : 'ラベルを自動で見つけられませんでした。丸い点をドラッグして、ラベルの角に合わせてください。';
  drawQuad();
}

function drawQuad() {
  const { src, quad } = state.draft;
  const W = src.width, H = src.height;
  const r = Math.max(W, H) * 0.02;
  const pts = quad.map((p) => p.join(',')).join(' ');
  cropSvg.innerHTML = `
    <path class="mask" fill-rule="evenodd" d="M0 0H${W}V${H}H0Z M${quad.map((p) => p.join(' ')).join(' L')}Z"/>
    <polygon class="quad" points="${pts}" style="stroke-width:${r * 0.3}"/>
    ${quad.map((p, i) => `<circle class="handle${i === dragIndex ? ' active' : ''}" cx="${p[0]}" cy="${p[1]}" r="${r}" style="stroke-width:${r * 0.3}"/>`).join('')}`;
}

function svgPoint(e) {
  const pt = cropSvg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  return pt.matrixTransform(cropSvg.getScreenCTM().inverse());
}

function drawLoupe(p) {
  const loupe = $('#loupe');
  const { src } = state.draft;
  const size = Math.max(src.width, src.height) * 0.08;
  const ctx = loupe.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 120, 120);
  ctx.drawImage(src, p.x - size / 2, p.y - size / 2, size, size, 0, 0, 120, 120);
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(60, 0); ctx.lineTo(60, 120); ctx.moveTo(0, 60); ctx.lineTo(120, 60);
  ctx.stroke();
  // 指で隠れないよう、触っている側と反対の上隅に表示
  loupe.classList.toggle('right', p.x < src.width / 2);
  loupe.hidden = false;
}

cropSvg.addEventListener('pointerdown', (e) => {
  const p = svgPoint(e);
  const { quad, src } = state.draft;
  let best = -1, bestD = Infinity;
  quad.forEach((q, i) => {
    const d = Math.hypot(q[0] - p.x, q[1] - p.y);
    if (d < bestD) { bestD = d; best = i; }
  });
  if (bestD > Math.max(src.width, src.height) * 0.15) return;
  dragIndex = best;
  cropSvg.setPointerCapture(e.pointerId);
  drawQuad();
  drawLoupe(p);
});
cropSvg.addEventListener('pointermove', (e) => {
  if (dragIndex < 0) return;
  const p = svgPoint(e);
  const { src, quad } = state.draft;
  quad[dragIndex] = [Math.min(src.width, Math.max(0, p.x)), Math.min(src.height, Math.max(0, p.y))];
  drawQuad();
  drawLoupe(p);
});
const endDrag = () => {
  dragIndex = -1;
  $('#loupe').hidden = true;
  if (state.draft) drawQuad();
};
cropSvg.addEventListener('pointerup', endDrag);
cropSvg.addEventListener('pointercancel', endDrag);

$('#crop-auto').onclick = () => {
  const d = state.draft;
  const found = autoQuad(d.src);
  if (!found) {
    toast('自動で見つけられませんでした。点を動かして合わせてください');
    return;
  }
  d.quad = found;
  d.autoFound = true;
  renderCrop();
};
// 片手モード：四隅（自動）と色（自動補正）をそのまま使って、記録まで一気に進む
$('#crop-express').onclick = async () => {
  await $('#crop-next').onclick();
  if (state.draft?.warped && document.body.dataset.view === 'adjust') await $('#adj-next').onclick();
};
$('#crop-full').onclick = () => {
  const d = state.draft;
  d.quad = defaultQuad(d.src.width, d.src.height, 0);
  drawQuad();
};
$('#crop-next').onclick = async () => {
  const d = state.draft;
  if (!im.isConvex(d.quad)) {
    toast('四隅が交差しています。左上→右上→右下→左下の順に合わせてください');
    return;
  }
  busy(true, '台形補正中…');
  await nextFrame();
  try {
    d.warped = im.warp(d.src, d.quad, 1800);
    go('adjust');
  } catch (err) {
    toast(err.message);
  } finally {
    busy(false);
  }
};

// ---------------------------------------------------------------- adjust (色)
const adjOpts = () => ({
  auto: $('#adj-auto').checked,
  sharpen: $('#adj-sharp').checked,
  bright: +$('#adj-bright').value,
  contrast: +$('#adj-contrast').value,
  sat: +$('#adj-sat').value,
});

function processImage(base, o) {
  const c = im.clone(base);
  if (o.auto) im.autoLevels(c);
  im.adjust(c, o.bright, o.contrast, o.sat);
  if (o.sharpen) im.sharpen(c);
  return c;
}

function paint(canvas, img) {
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext('2d').drawImage(img, 0, 0);
}

let adjRaf = 0;
function renderAdjust() {
  const d = state.draft;
  d.previewBase = im.scaleDown(im.rotate(d.warped, d.rot), 900);
  drawAdjustPreview();
}
function drawAdjustPreview() {
  cancelAnimationFrame(adjRaf);
  adjRaf = requestAnimationFrame(() => paint($('#adj-canvas'), processImage(state.draft.previewBase, adjOpts())));
}

['#adj-auto', '#adj-sharp', '#adj-bright', '#adj-contrast', '#adj-sat'].forEach((s) => ($(s).oninput = drawAdjustPreview));
$('#adj-rotate').onclick = () => {
  state.draft.rot = (state.draft.rot + 1) % 4;
  renderAdjust();
};
$('#adj-back').onclick = () => history.back();
const origBtn = $('#adj-orig');
origBtn.onpointerdown = () => paint($('#adj-canvas'), state.draft.previewBase);
origBtn.onpointerup = origBtn.onpointerleave = origBtn.onpointercancel = drawAdjustPreview;

$('#adj-next').onclick = async () => {
  const d = state.draft;
  busy(true, '仕上げ中…');
  await nextFrame();
  try {
    const full = processImage(im.rotate(d.warped, d.rot), adjOpts());
    d.blob = await compress(full, IMAGE);
    d.thumb = await compress(full, THUMB);
    // 文字読み取りは細部が要るので、保存しない高画質版をこの記録の間だけ持っておく
    d.ocrBlob = await im.toBlob(im.scaleDown(full, 1800), 'image/jpeg', 0.85);
    if (state.addPhotoTo) await addPhotoToRecord(d);
    else openForm(state.captureFor === 'wish' ? 'wish' : 'new');
  } finally {
    busy(false);
  }
};

// ---------------------------------------------------------------- form
function buildForm() {
  $('#brand-list').innerHTML = lookup.brandNames().map((n) => `<option value="${esc(n)}">`).join('');
  $('#type-list').innerHTML = profile.types.map((t) => `<option value="${t}">`).join('');
  $('#rice-list').innerHTML = profile.rices.map((t) => `<option value="${t}">`).join('');
  $('#f-pref').innerHTML = '<option value="">—</option>' +
    [...PREFS, ...OTHER_ORIGINS].map((p) => `<option>${p}</option>`).join('');
  $('#rating').innerHTML = [1, 2, 3, 4, 5].map((v) => `<button type="button" data-v="${v}" aria-label="評価 ${v}"><i></i></button>`).join('');
  $('#temps').innerHTML = profile.temps.map((t) => `<label class="chip"><input type="checkbox" value="${t}">${t}</label>`).join('');
  $('#taste').innerHTML = AXES.map((a) => `
    <label class="slider">${a.label}<input type="range" min="0" max="5" step="1" value="3" data-key="${a.key}"><output>3</output></label>`).join('');

  $('#rating').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const v = +b.dataset.v;
    setRating(+$('#rating').dataset.value === v ? 0 : v);
  };
  $('#taste').oninput = (e) => {
    if (e.target.type === 'range') e.target.nextElementSibling.textContent = e.target.value;
  };
  $('#f-taste-on').onchange = syncTasteOn;
  $$('#f-name, #f-brewery, #f-type, #f-rice, #f-place, #f-pairing, #f-notes')
    .forEach((el) => el.addEventListener('focus', () => (state.lastField = el)));

  $('#tag-chips').onclick = (e) => {
    const chip = e.target.closest('[data-tag]');
    if (!chip) return;
    const t = chip.dataset.tag;
    if (state.formTags.has(t)) state.formTags.delete(t);
    else state.formTags.add(t);
    renderTagChips();
  };
  $('#f-tag-new').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    addTypedTags();
  });
  $('#f-tag-new').addEventListener('blur', addTypedTags);
}

function addTypedTags() {
  const input = $('#f-tag-new');
  for (const t of input.value.split(/[,、\s#]+/).map((s) => s.trim()).filter(Boolean)) state.formTags.add(t.slice(0, 20));
  input.value = '';
  renderTagChips();
}

function renderTagChips() {
  const tags = [...new Set([...profile.tagPresets, ...allTags(), ...state.formTags])];
  $('#tag-chips').innerHTML = tags.map((t) =>
    `<button type="button" class="chip" data-tag="${esc(t)}" aria-pressed="${state.formTags.has(t)}">#${esc(t)}</button>`).join('');
}

function syncTasteOn() {
  const on = $('#f-taste-on').checked;
  $$('#taste input').forEach((i) => (i.disabled = !on));
  $('#taste').classList.toggle('off', !on);
}

function setRating(v) {
  $('#rating').dataset.value = v;
  $$('#rating button').forEach((b) => b.classList.toggle('on', +b.dataset.v <= v));
}

/** mode: 'new'（写真から新規）| 'bottle'（お酒の情報を編集）| 'tasting'（飲んだ記録の追加・編集） */
/** mode: 'new' | 'bottle' | 'tasting' | 'wish'（気になる酒を追加）| 'wish-edit'（気になる酒を編集） */
function openForm(mode, bottleId = null, tastingId = null) {
  state.form = { mode, bottleId, tastingId };
  const isWish = mode === 'wish' || mode === 'wish-edit';
  const promoted = mode === 'new' && state.promoteWish ? findWish(state.promoteWish) : null;
  const r = mode === 'wish-edit' ? findWish(bottleId) : bottleId ? findRec(bottleId) : promoted || {};
  const t = tastingId ? (r.tastings || []).find((x) => x.id === tastingId) : null;

  $('#form').reset();
  $('#bottle-fields').hidden = mode === 'tasting';
  $('#tasting-fields').hidden = mode === 'bottle' || isWish;
  $('#wish-fields').hidden = !isWish;
  $('#f-fav-wrap').hidden = isWish;
  $('#form-quick').hidden = mode !== 'new';
  // 片手モードでは、新しい記録と飲み直しを「評価・飲み方・保存」だけの短い形で開く
  const brief = isOneHand() && (mode === 'new' || (mode === 'tasting' && !tastingId));
  document.body.dataset.brief = brief ? 'on' : '';
  $('#tasting-head').hidden = mode === 'tasting';
  $('#form-title').textContent = {
    new: promoted ? '飲んだ記録にする' : '記録する',
    bottle: 'お酒の情報を編集',
    tasting: tastingId ? '飲んだ記録を編集' : `「${displayName(r)}」を飲み直す`,
    wish: '気になる酒に追加',
    'wish-edit': '気になる酒を編集',
  }[mode];

  if (mode !== 'tasting') {
    if (state.formUrl) URL.revokeObjectURL(state.formUrl);
    const img = mode === 'new' || mode === 'wish' ? state.draft?.blob : r.image;
    state.formUrl = img ? URL.createObjectURL(img) : null;
    $('#form-img').hidden = !img;
    $('.ocr').hidden = !img;
    if (img) $('#form-img').src = state.formUrl;
    $('#f-wish-shop').value = r.shop || '';
    $('#f-wish-note').value = r.note || '';
    setAmakara(r.smv, r.acidity);
    $('#f-name').value = r.name || '';
    $('#f-brewery').value = r.brewery || '';
    $('#f-type').value = r.type || '';
    $('#f-pref').value = r.pref || '';
    $('#f-rice').value = r.rice || '';
    $('#f-polish').value = r.polish ?? '';
    $('#f-abv').value = r.abv ?? '';
    $('#f-price').value = r.price ?? '';
    $('#f-fav').checked = !!r.fav;
    state.formTags = new Set(r.tags || []);
    renderTagChips();
    $('#ocr-out').innerHTML = '';
    $('#ocr-status').textContent = '';
    $('#wiki-out').innerHTML = '';
    setAssist('');
    $$('#form .autofilled').forEach((el) => el.classList.remove('autofilled'));
    updateAssistLinks();
  }

  if (mode !== 'bottle') {
    // 飲み直しは前回の飲み方・味わいを初期値にすると入力が楽
    const base = t || (mode === 'tasting' ? latest(r) : null);
    $('#f-date').value = t?.date || today();
    $('#f-place').value = t?.place || '';
    $('#f-pairing').value = t?.pairing || '';
    $('#f-notes').value = t?.notes || '';
    setRating(t?.rating || 0);
    $$('#temps input').forEach((i) => (i.checked = (t?.temps || []).includes(i.value)));
    $('#f-taste-on').checked = t ? !!t.taste : true;
    $$('#taste input').forEach((i) => {
      i.value = base?.taste?.[i.dataset.key] ?? 3;
      i.nextElementSibling.textContent = i.value;
    });
    // 短い形では味わいは入れない（「くわしく書く」を押すと戻る）
    if (brief) $('#f-taste-on').checked = false;
    syncTasteOn();
  }
  state.lastField = $('#f-name');
  go('form');
}

const num = (s) => (s.value === '' ? null : +s.value);

function readBottle() {
  addTypedTags();
  return {
    name: $('#f-name').value.trim(),
    brewery: $('#f-brewery').value.trim(),
    type: $('#f-type').value.trim(),
    pref: $('#f-pref').value,
    rice: $('#f-rice').value.trim(),
    polish: num($('#f-polish')),
    abv: num($('#f-abv')),
    price: num($('#f-price')),
    fav: $('#f-fav').checked,
    tags: [...state.formTags],
    smv: $('#f-smv').dataset.set ? +$('#f-smv').value : null,
    acidity: $('#f-acid').dataset.set ? +$('#f-acid').value : null,
  };
}

// 日本酒度・酸度：スライダーを触るまでは「未入力」
function setAmakara(smv, acidity) {
  const set = (el, out, v, fmt) => {
    if (v === null || v === undefined || v === '') {
      delete el.dataset.set;
      out.textContent = '未入力';
    } else {
      el.value = v;
      el.dataset.set = '1';
      out.textContent = fmt(+el.value);
    }
  };
  set($('#f-smv'), $('#o-smv'), smv, fmtSmv);
  set($('#f-acid'), $('#o-acid'), acidity, (v) => v.toFixed(1));
}
const fmtSmv = (v) => (v > 0 ? `+${v}` : v === 0 ? '±0' : String(v));
$('#f-smv').addEventListener('input', (e) => {
  e.target.dataset.set = '1';
  $('#o-smv').textContent = fmtSmv(+e.target.value);
});
$('#f-acid').addEventListener('input', (e) => {
  e.target.dataset.set = '1';
  $('#o-acid').textContent = (+e.target.value).toFixed(1);
});
$('#amakara-clear').onclick = () => setAmakara(null, null);

function readTasting() {
  return {
    date: $('#f-date').value || today(),
    place: $('#f-place').value.trim(),
    pairing: $('#f-pairing').value.trim(),
    notes: $('#f-notes').value.trim(),
    rating: +($('#rating').dataset.value || 0),
    temps: $$('#temps input:checked').map((i) => i.value),
    taste: $('#f-taste-on').checked ? Object.fromEntries($$('#taste input').map((i) => [i.dataset.key, +i.value])) : null,
  };
}

async function saveWish() {
  const { mode, bottleId } = state.form;
  const now = Date.now();
  const b = readBottle();
  delete b.fav;
  if (!b.name && !state.draft?.blob && mode === 'wish') {
    toast('銘柄を入力するか、ラベルを撮ってください');
    $('#f-name').focus();
    return;
  }
  const old = mode === 'wish-edit' ? findWish(bottleId) : null;
  let image = old?.image, thumb = old?.thumb;
  if (!old) {
    if (state.draft?.blob) ({ blob: image, thumb } = state.draft);
    else ({ image, thumb } = await drawLabel({ name: b.name, brewery: b.brewery, pref: b.pref, type: b.type }));
  }
  const w = {
    ...(old || { id: uid(), createdAt: now }), ...b, image, thumb, updatedAt: now,
    shop: $('#f-wish-shop').value.trim(), note: $('#f-wish-note').value.trim(),
  };
  try {
    await db.wish.put(w);
  } catch (err) {
    console.error(err);
    toast('保存に失敗しました（空き容量を確認してください）');
    return;
  }
  state.draft = null;
  state.captureFor = 'record';
  await reloadWishes();
  toast(old ? '更新しました' : '気になる酒に追加しました');
  history.replaceState({ view: 'wish' }, '', '#wish');
  go('wish', false);
}

async function saveForm(quick) {
  const { mode, bottleId, tastingId } = state.form;
  if (mode === 'wish' || mode === 'wish-edit') return saveWish();
  const now = Date.now();
  let rec;
  if (mode === 'new') {
    const b = readBottle();
    if (!quick && !b.name) {
      toast('銘柄を入力してください（急ぐときは「さっと保存」）');
      $('#f-name').focus();
      return;
    }
    rec = {
      id: uid(), createdAt: now, updatedAt: now, image: state.draft.blob, thumb: state.draft.thumb,
      ...b, quick: !b.name, tastings: [{ id: uid(), createdAt: now, ...readTasting() }],
    };
  } else if (mode === 'bottle') {
    const b = readBottle();
    rec = { ...findRec(bottleId), ...b, quick: !b.name, updatedAt: now };
  } else {
    const old = findRec(bottleId);
    const t = readTasting();
    const tastings = tastingId
      ? old.tastings.map((x) => (x.id === tastingId ? { ...x, ...t } : x))
      : [...old.tastings, { id: uid(), createdAt: now, ...t }];
    rec = { ...old, tastings, updatedAt: now };
  }

  const before = earnedBadges(state.records);
  const lvBefore = levelOf(state.records.length).level;
  try {
    await db.put(rec);
  } catch (err) {
    console.error(err);
    toast('保存に失敗しました（空き容量を確認してください）');
    return;
  }
  lookup.learn(rec);
  state.draft = null;
  // 気になる酒から移したときは、気になるリストから外す（記録とは混ぜない）
  let promotedName = '';
  if (mode === 'new' && state.promoteWish) {
    promotedName = displayName(findWish(state.promoteWish) || {});
    await db.wish.del(state.promoteWish);
    state.promoteWish = null;
    await reloadWishes();
  }
  await reload();
  const gained = earnedBadges(state.records).filter((b) => !before.includes(b));
  const done = { new: quick && rec.quick ? 'さっと保存しました。詳細は後から入力できます' : '記録しました', bottle: '更新しました', tasting: tastingId ? '更新しました' : '飲み直しを記録しました' }[mode];
  buzz(gained.length ? [20, 60, 30] : 15);
  if (mode === 'new' || (mode === 'tasting' && !tastingId)) stampFx(mode === 'new' ? '記録' : '再会');
  const lvNow = levelOf(state.records.length);
  const newShape = SHAPES.find((x) => x.need > 0 && x.need === state.records.length && mode === 'new');
  if (newShape) setTimeout(() => toast(`新しい徳利の形「${newShape.name}」が選べるようになりました（設定 → 徳利の形）`), 2800);
  if (lvNow.level > lvBefore && !gained.length) {
    setTimeout(() => toast(`Lv${lvNow.level}「${lvNow.title}」になったよ！ とっくりちゃんが「${lvNow.latest.name}」を着られるようになりました`), 1400);
  }
  if (gained.length) celebrate(gained);
  else toast(promotedName ? `「${promotedName}」を気になるリストから記録に移しました` : done);
  state.detailId = rec.id;
  state.form = { mode: 'new', bottleId: null, tastingId: null };
  history.replaceState({ view: 'list' }, '', '#list');
  go('detail');
}

$('#form').onsubmit = (e) => {
  e.preventDefault();
  saveForm(false);
};
$('#form-quick').onclick = () => saveForm(true);
// 片手モード：短い形のまま保存（新しい記録は銘柄なしでも保存でき、詳細はあとから）
$('#form-one').onclick = () => saveForm(state.form.mode === 'new');
$('#form-more').onclick = () => {
  document.body.dataset.brief = '';
  $('#f-taste-on').checked = true;
  syncTasteOn();
  buzz(8);
};
$('#form-cancel').onclick = () => history.back();

// ---------------------------------------------------------------- OCR（任意・ネット接続時のみ）
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error('文字読み取りの部品を読み込めません（オフライン、または通信が制限された環境です）'));
    document.head.appendChild(s);
  });
}

/** 読み取り前の下ごしらえ：白黒化・コントラスト調整・小さい画像の拡大 */
async function prepareForOcr(blob) {
  const src = await im.blobToCanvas(blob, 2000);
  const scale = Math.max(1, 1400 / Math.max(src.width, src.height));
  const c = im.canvasOf(Math.round(src.width * scale), Math.round(src.height * scale));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  im.adjust(c, 0, 0, -100);
  im.autoLevels(c);
  im.adjust(c, 0, 25, 0);
  return c;
}

async function readLabelText(blob, onStatus) {
  if (!window.Tesseract) await loadScript(TESSERACT_URL);
  const image = await prepareForOcr(blob);
  // 縦書きと横書きの両方で読み、銘柄や項目がより多く見つかった方を使う
  let best = null;
  for (const [lang, label] of [['jpn_vert', '縦書き'], ['jpn', '横書き']]) {
    onStatus(`${label}で読み取りの準備中…（初回は辞書のダウンロードに時間がかかります）`);
    const worker = await window.Tesseract.createWorker(lang, 1, {
      logger: (m) => {
        if (m.status === 'recognizing text') onStatus(`${label}で読み取り中… ${Math.round(m.progress * 100)}%`);
      },
    });
    const { data } = await worker.recognize(image);
    await worker.terminate();
    const score = lookup.textScore(data.text) * 10 + (data.confidence || 0);
    if (!best || score > best.score) best = { text: data.text, score, label };
  }
  return best;
}

$('#ocr-btn').onclick = async () => {
  const status = $('#ocr-status');
  const btn = $('#ocr-btn');
  const source = state.form.mode === 'new' ? (state.draft?.ocrBlob || state.draft?.blob) : findRec(state.form.bottleId)?.image;
  if (!source) return;
  btn.disabled = true;
  try {
    const best = await readLabelText(source, (msg) => (status.textContent = msg));
    const lines = [...new Set(best.text.split(/\n+/).map((s) => s.replace(/\s+/g, '')).filter((s) => s.length >= 2))];
    $('#ocr-out').innerHTML = lines.map((l) => `<button type="button" class="chip">${esc(l)}</button>`).join('');
    const brand = lookup.findBrandInText(best.text);
    const filled = applyFields({ ...(brand || {}), ...lookup.parseLabelText(best.text) });
    status.textContent = `${best.label}として読み取りました。` +
      (filled.length ? `ラベルから入力：${filled.join('・')}。` : '') +
      (lines.length ? '候補をタップすると、最後に選んだ入力欄（初期は銘柄）に入ります。' : '文字を検出できませんでした。手入力してください。');
    updateAssistLinks();
  } catch (err) {
    console.warn(err);
    status.textContent = err.message || '読み取りに失敗しました';
  } finally {
    btn.disabled = false;
  }
};
$('#ocr-out').onclick = (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  const field = state.lastField || $('#f-name');
  field.value = field.value ? field.value + ' ' + chip.textContent : chip.textContent;
  field.focus();
};

// ---------------------------------------------------------------- 自動入力（AIなし：辞書・ルール解析・Wikipedia）
const FIELD_MAP = {
  name: ['#f-name', '銘柄'], brewery: ['#f-brewery', '酒蔵'], type: ['#f-type', '種類'], pref: ['#f-pref', '産地'],
  rice: ['#f-rice', '原料米'], polish: ['#f-polish', '精米歩合'], abv: ['#f-abv', '度数'],
  smv: ['#f-smv', '日本酒度'], acidity: ['#f-acid', '酸度'],
};

/** 空いている欄だけを埋め、埋めた項目名を返す（ユーザーの入力は上書きしない） */
function applyFields(data) {
  const filled = [];
  for (const [key, [sel, label]] of Object.entries(FIELD_MAP)) {
    const v = data[key];
    if (v === undefined || v === null || v === '') continue;
    const el = $(sel);
    if (key === 'smv' || key === 'acidity') {
      // スライダーは「未入力」のときだけ埋める
      if (el.dataset.set) continue;
      const cur = (sel2) => ($(sel2).dataset.set ? +$(sel2).value : null);
      if (key === 'smv') setAmakara(v, cur('#f-acid'));
      else setAmakara(cur('#f-smv'), v);
      el.classList.add('autofilled');
      filled.push(label);
      continue;
    }
    if (el.value !== '') continue;
    el.value = v;
    if (el.value !== String(v)) continue; // 選択肢にない値
    el.classList.add('autofilled');
    filled.push(label);
  }
  return filled;
}

function updateAssistLinks() {
  const name = $('#f-name').value.trim();
  const g = $('#google-link');
  g.href = lookup.googleUrl(name);
  g.classList.toggle('disabled', !name);
  $('#wiki-btn').disabled = !name;
}

function setAssist(msg) {
  $('#assist-status').textContent = msg;
}

$('#f-name').addEventListener('input', updateAssistLinks);
$('#f-name').addEventListener('change', () => {
  const brand = lookup.findBrand($('#f-name').value);
  if (!brand) return;
  const filled = applyFields({ brewery: brand.brewery, pref: brand.pref, type: brand.type });
  const from = brand.source === 'mine' ? 'あなたの記録から' : '内蔵辞書から';
  setAssist(filled.length
    ? `${from}入力：${filled.join('・')}${brand.source === 'mine' ? '' : '（参考データです。違っていたら直してください）'}`
    : `${from}：${brand.name}（${[brand.brewery, brand.pref].filter(Boolean).join('・')}）`);
});
$('#form').addEventListener('input', (e) => e.target.classList?.remove('autofilled'));

$('#wiki-btn').onclick = async () => {
  const name = $('#f-name').value.trim();
  if (!name) return;
  const out = $('#wiki-out');
  const btn = $('#wiki-btn');
  btn.disabled = true;
  setAssist('Wikipedia を検索中…');
  out.innerHTML = '';
  try {
    const page = await lookup.searchWikipedia(name);
    if (!page) {
      setAssist('見つかりませんでした。「Googleで検索」も試してください。');
      return;
    }
    const parsed = lookup.parseLabelText(page.extract);
    delete parsed.polish; // 記事の数値は特定の商品のものとは限らない
    delete parsed.abv;
    const found = Object.keys(parsed).map((k) => FIELD_MAP[k]?.[1]).filter(Boolean);
    setAssist('');
    out.innerHTML = `
      <div class="wiki-card">
        <b>${esc(page.title)}</b>
        <p>${esc(page.extract.slice(0, 220))}${page.extract.length > 220 ? '…' : ''}</p>
        <small class="muted">出典：<a href="${esc(page.url)}" target="_blank" rel="noopener">Wikipedia</a>（同名の別の記事の場合があります）</small>
        ${found.length ? `<button type="button" class="btn primary" id="wiki-apply">読み取れた項目を反映（${esc(found.join('・'))}）</button>` : '<small class="muted">自動で反映できる項目はありませんでした</small>'}
      </div>`;
    $('#wiki-apply')?.addEventListener('click', () => {
      const filled = applyFields(parsed);
      setAssist(filled.length ? `Wikipedia から入力：${filled.join('・')}` : '空いている欄がないため、反映しませんでした');
      out.innerHTML = '';
    });
  } catch (err) {
    console.warn(err);
    setAssist('ネット検索できませんでした（オフライン、または通信が制限された環境です）。「Googleで検索」を使ってください。');
  } finally {
    btn.disabled = !$('#f-name').value.trim();
  }
};

// ---------------------------------------------------------------- 気になる酒（飲んだ記録とは別）
function renderWish() {
  const ws = [...state.wishes].sort((a, b) => b.createdAt - a.createdAt);
  $('#wish').innerHTML = `
    <div class="wish-head">
      <h2 class="step">気になる酒 <small>${ws.length}本</small></h2>
      <p class="muted small">お店や旅先で見かけたお酒のメモです。飲んだ記録とは別に保存され、一覧や酒歴の集計には入りません。飲んだら「飲んだ！記録にする」で移せます。</p>
      <div class="row">
        <button type="button" class="btn primary" data-wish="capture">${icon('camera')}ラベルを撮って追加</button>
        <button type="button" class="btn" data-wish="manual">${icon('edit')}名前だけで追加</button>
      </div>
    </div>
    ${ws.length ? `<div class="wish-list">${ws.map((w) => `
      <article class="wish-card">
        <img src="${wishThumbUrl(w)}" alt="">
        <div class="wish-body">
          <b>${esc(w.name || '名称未入力')}</b>
          <small>${esc([w.brewery, w.pref && shortPref(w.pref), w.type].filter(Boolean).join(' · '))}</small>
          <small class="muted">${esc([w.shop, isoDate(new Date(w.createdAt))].filter(Boolean).join(' ／ '))}${w.price != null ? ` ／ ${w.price.toLocaleString()}円` : ''}</small>
          ${w.note ? `<p>${esc(w.note)}</p>` : ''}
          <div class="row tight">
            <button type="button" class="btn primary" data-wish="drink" data-id="${esc(w.id)}">${icon('refill')}飲んだ！記録にする</button>
            <button type="button" class="link" data-wish="edit" data-id="${esc(w.id)}">編集</button>
            <button type="button" class="link danger" data-wish="del" data-id="${esc(w.id)}">削除</button>
          </div>
        </div>
      </article>`).join('')}</div>`
    : EMPTY_SHOP + talk('気になるお酒を見つけたら、ラベルを撮っておいてね。飲んだら記録に移せるよ。', 'wink', 'center')}`;
}

$('#wish').onclick = async (e) => {
  const b = e.target.closest('[data-wish]');
  if (!b) return;
  const act = b.dataset.wish;
  const w = b.dataset.id ? findWish(b.dataset.id) : null;
  if (act === 'capture') {
    state.captureFor = 'wish';
    state.promoteWish = null;
    go('capture');
  } else if (act === 'manual') {
    state.captureFor = 'wish';
    state.draft = null;
    openForm('wish');
  } else if (act === 'edit' && w) openForm('wish-edit', w.id);
  else if (act === 'drink' && w) {
    // 気になる酒の写真と情報を使って、飲んだ記録のフォームを開く
    state.captureFor = 'record';
    state.promoteWish = w.id;
    state.draft = { blob: w.image, thumb: w.thumb, ocrBlob: w.image };
    openForm('new');
  } else if (act === 'del' && w && await ask(`「${w.name || '名称未入力'}」を気になるリストから削除しますか？`, '削除する')) {
    await db.wish.del(w.id);
    await reloadWishes();
    renderWish();
  }
};

// ---------------------------------------------------------------- 設定
function renderSettings() {
  renderBackupStatus();
  const rs = state.records;
  navigator.storage?.estimate?.().then(({ usage, quota }) => {
    const photos = rs.reduce((n, r) => n + (r.image?.size || 0) + (r.thumb?.size || 0) + (r.photos || []).reduce((m, ph) => m + (ph.image?.size || 0) + (ph.thumb?.size || 0), 0), 0);
    const per = rs.length ? Math.round(photos / rs.length / 1024) : 0;
    $('#storage').textContent = `写真 ${rs.length}本ぶん ${(photos / 1048576).toFixed(1)}MB（1本あたり約${per}KB）／ 使用量 ${(usage / 1048576).toFixed(1)}MB・上限の目安 ${(quota / 1048576).toFixed(0)}MB。` +
      '写真と記録はこの端末のブラウザの中だけに保存され、ほかの人やサーバーには送られません。機種変更やブラウザのデータ削除に備えて、ときどきバックアップしてください。';
  }).catch(() => {});
}

// ---------------------------------------------------------------- 味わいチャート
const SERIES = ['var(--accent)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];

function radar(series, size = 260, cls = '') {
  const n = AXES.length, cx = size / 2, cy = size / 2, R = size / 2 - 36;
  const pt = (i, v) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * (R * v) / 5, cy + Math.sin(a) * (R * v) / 5];
  };
  const poly = (vals) => vals.map((v, i) => pt(i, v).map((x) => x.toFixed(1)).join(',')).join(' ');
  const rings = [1, 2, 3, 4, 5].map((v) => `<polygon class="ring" points="${poly(Array(n).fill(v))}"/>`).join('');
  const axes = AXES.map((_, i) => {
    const [x, y] = pt(i, 5);
    return `<line class="axis" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`;
  }).join('');
  const labels = AXES.map((a, i) => {
    const [x, y] = pt(i, 6.3);
    return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle">${a.label}</text>`;
  }).join('');
  const shapes = series.map((taste, k) => {
    const vals = AXES.map((a) => taste?.[a.key] ?? 0);
    const color = SERIES[k % SERIES.length];
    return `<polygon class="data" points="${poly(vals)}" style="stroke:${color};fill:${color}"/>`;
  }).join('');
  return `<svg viewBox="0 0 ${size} ${size}" class="radar ${cls}" role="img" aria-label="味わいチャート">
    ${rings}${axes}${shapes}${labels}</svg>`;
}

// ---------------------------------------------------------------- detail
const PHOTO_KIND = { front: '表ラベル', back: '裏ラベル', bottle: '瓶全体', other: 'そのほか' };
const detailPhotos = (r) => [{ id: 'main', kind: 'front', image: r.image }, ...(r.photos || [])];
const amakaraPoints = () => state.records.filter((x) => x.smv != null && x.acidity != null)
  .map((x) => ({ id: x.id, name: displayName(x), smv: x.smv, acidity: x.acidity, color: glassFor(x).body }));

function renderDetail() {
  const r = findRec(state.detailId);
  if (state.detailUrl) URL.revokeObjectURL(state.detailUrl);
  state.detailUrl = URL.createObjectURL(r.image);
  for (const u of state.detailUrls) URL.revokeObjectURL(u);
  const photos = detailPhotos(r);
  state.detailUrls = photos.map((ph, i) => (i === 0 ? state.detailUrl : URL.createObjectURL(ph.image)));
  const pairings = suggestPairings(r, { avgTaste: avgTaste(r.tastings || [], AXES), isWarm: profile.isWarm, isCold: profile.isCold });
  const similar = state.records.length > 1 ? similarBottles(r, state.records, (x) => avgTaste(x.tastings || [], AXES)) : [];
  const hasAk = r.smv != null && r.acidity != null;
  const tastings = sortedTastings(r);
  const last = tastings[0];
  const avg = avgRating(r);
  const spec = [
    ['種類', r.type], ['産地', r.pref], ['原料米', r.rice],
    ['精米歩合', r.polish != null ? r.polish + '%' : ''], ['度数', r.abv != null ? r.abv + '%' : ''],
    ['日本酒度', r.smv != null ? fmtSmv(r.smv) : ''], ['酸度', r.acidity != null ? r.acidity.toFixed(1) : ''],
    ['価格', r.price != null ? r.price.toLocaleString() + '円' : ''],
  ].filter(([, v]) => v);

  $('#detail').innerHTML = `
    <div class="photo-wrap">
      <div class="photo-strip" id="photo-strip">
        ${photos.map((ph, i) => `<figure class="detail-photo" data-i="${i}"><img class="detail-img" src="${state.detailUrls[i]}" alt="${esc(displayName(r))}の${PHOTO_KIND[ph.kind] || '写真'}"><figcaption>${PHOTO_KIND[ph.kind] || '写真'}</figcaption></figure>`).join('')}
      </div>
      ${photos.length > 1 ? `<div class="photo-dots" id="photo-dots">${photos.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div>` : ''}
    </div>
    <div class="photo-actions">
      <button type="button" class="link" data-act="add-photo">${icon('camera')}写真を追加</button>
      <button type="button" class="link" data-act="ocr-photo">${icon('search')}この写真から読み取る</button>
      <button type="button" class="link danger" data-act="del-photo" id="del-photo" hidden>この写真を削除</button>
    </div>
    <div class="photo-kinds" id="photo-kinds" hidden>
      <span class="muted small">どの写真を足しますか？</span>
      <button type="button" class="chip" data-act="add-photo-kind" data-kind="back">裏ラベル</button>
      <button type="button" class="chip" data-act="add-photo-kind" data-kind="bottle">瓶全体</button>
      <button type="button" class="chip" data-act="add-photo-kind" data-kind="other">そのほか</button>
    </div>
    <p class="muted small" id="photo-ocr-status"></p>
    <header class="detail-head">
      ${r.type ? `<p class="eyebrow">${esc(r.type)}</p>` : ''}
      <h2>${esc(displayName(r))}</h2>
      <p class="maker">${esc([r.brewery, r.pref].filter(Boolean).join(' ／ ')) || '&nbsp;'}</p>
      <div class="detail-rate">
        ${stars(avg)}<span class="num">${avg ? avg.toFixed(1) : '—'}</span>
        <span class="muted">${tastings.length}回</span>
        ${r.fav ? `<span class="fav-inline" title="お気に入り">${icon('heart')}</span>` : ''}
      </div>
      ${(r.tags || []).length ? `<div class="chips">${r.tags.map((t) => `<span class="chip static">#${esc(t)}</span>`).join('')}</div>` : ''}
    </header>
    ${r.quick ? `<div class="todo-box"><span>${icon('bolt')}さっと保存した記録です。銘柄などを入力しておきましょう。</span><button class="btn primary" data-act="edit">詳細を入力</button></div>` : ''}
    <div class="actions">
      <button class="btn primary" data-act="retaste">${icon('refill')}飲み直しを記録</button>
      <button class="btn" data-act="card">${icon('frame')}カード画像</button>
    </div>
    <div id="card-preview"></div>

    ${spec.length ? `<section class="block">
      <h3 class="sub-head">裏ラベル</h3>
      <dl class="spec">${spec.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    </section>` : ''}

    ${hasAk ? `<section class="block">
      <h3 class="sub-head">甘辛マップ <small>${esc(amakaraWords(r.smv, r.acidity))}</small></h3>
      ${amakaraSvg(amakaraPoints(), { highlight: r.id, small: true, esc })}
    </section>` : ''}

    ${last?.taste ? `<section class="block">
      <h3 class="sub-head">味わい <small>${esc(last.date)}</small></h3>
      ${radar([last.taste])}
    </section>` : ''}

    <section class="block">
      <h3 class="sub-head">合いそうな肴</h3>
      <ul class="pairings">
        ${pairings.map((x) => `<li><b>${esc(x.name)}</b><p>${esc(x.why)}</p>${x.notes.length ? `<div class="chips">${x.notes.map((n) => `<span class="chip static">${esc(n)}</span>`).join('')}</div>` : ''}</li>`).join('')}
      </ul>
      <p class="muted small">味わい・飲んだ温度・種類から選んだ目安です。${r.tastings?.some((t) => t.taste) ? '' : '味わいを記録すると、より合ったものを選べます。'}</p>
    </section>

    ${similar.length ? `<section class="block">
      <h3 class="sub-head">似ているお酒 <small>あなたの記録から</small></h3>
      <div class="similar">
        ${similar.map(({ r: x, pct }) => `<button type="button" class="similar-item" data-act="open" data-id="${esc(x.id)}">
          <img src="${thumbUrl(x)}" alt=""><b>${esc(displayName(x))}</b><small>${esc(x.type || '')}</small><span class="sim-pct">${pct}%</span></button>`).join('')}
      </div>
    </section>` : ''}

    <section class="block">
      <h3 class="sub-head">飲んだ記録 <small>${tastings.length}</small></h3>
      <ol class="timeline">
        ${tastings.map((t) => `
          <li>
            <div class="t-head"><time>${esc(t.date)}</time>${stars(t.rating)}</div>
            ${(t.temps || []).length ? `<div class="chips">${t.temps.map((x) => `<span class="chip static">${esc(x)}</span>`).join('')}</div>` : ''}
            ${t.place || t.pairing ? `<p class="muted small">${esc([t.place, t.pairing && '肴：' + t.pairing].filter(Boolean).join('　'))}</p>` : ''}
            ${t.notes ? `<p class="t-notes">${esc(t.notes)}</p>` : ''}
            <div class="t-actions">
              <button class="link" data-act="edit-t" data-t="${esc(t.id)}">編集</button>
              ${tastings.length > 1 ? `<button class="link danger" data-act="del-t" data-t="${esc(t.id)}">削除</button>` : ''}
            </div>
          </li>`).join('')}
      </ol>
    </section>

    <div class="actions quiet">
      <button class="btn" data-act="fav" aria-pressed="${!!r.fav}">${icon('heart')}${r.fav ? 'お気に入り中' : 'お気に入り'}</button>
      <button class="btn" data-act="share">${icon('send')}シェア</button>
      <button class="btn" data-act="edit">${icon('edit')}お酒の情報</button>
      <button class="btn danger" data-act="del">${icon('trash')}削除</button>
    </div>`;
}

$('#detail').onclick = async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const r = findRec(state.detailId);
  if (act === 'edit') openForm('bottle', r.id);
  else if (act === 'retaste') openForm('tasting', r.id);
  else if (act === 'edit-t') openForm('tasting', r.id, el.dataset.t);
  else if (act === 'del-t') {
    if (!(await ask('この飲んだ記録を削除しますか？', '削除する'))) return;
    await db.put({ ...r, tastings: r.tastings.filter((t) => t.id !== el.dataset.t), updatedAt: Date.now() });
    await reload();
    renderDetail();
  } else if (act === 'fav') {
    if (!r.fav) {
      const b = el.getBoundingClientRect();
      petals(b.left + b.width / 2, b.top + b.height / 2);
      buzz([10, 40, 10]);
    }
    await db.put({ ...r, fav: !r.fav });
    await reload();
    renderDetail();
  } else if (act === 'share') shareRecord(r);
  else if (act === 'card') showCard(r);
  else if (act === 'card-share') shareCard(r);
  else if (act === 'card-save') saveCard(r);
  else if (act === 'open') {
    state.detailId = el.dataset.id;
    go('detail');
  } else if (act === 'add-photo') $('#photo-kinds').hidden = !$('#photo-kinds').hidden;
  else if (act === 'add-photo-kind') {
    state.addPhotoTo = { id: r.id, kind: el.dataset.kind };
    state.captureFor = 'record';
    state.promoteWish = null;
    go('capture');
  } else if (act === 'del-photo') {
    const i = state.detailPhotoIndex;
    if (i < 1 || !(await ask('この写真を削除しますか？', '削除する'))) return;
    await db.put({ ...r, photos: r.photos.filter((_, j) => j !== i - 1), updatedAt: Date.now() });
    state.detailPhotoIndex = 0;
    await reload();
    renderDetail();
  } else if (act === 'ocr-photo') readPhotoIntoRecord(r);
  else if (act === 'del' && await ask(`「${displayName(r)}」と飲んだ記録をすべて削除しますか？`, '削除する')) {
    await db.del(r.id);
    await reload();
    toast('削除しました');
    history.replaceState({ view: 'list' }, '', '#list');
    go('list', false);
  }
};

// 写真をめくったら、点と「削除」ボタンを合わせる
document.addEventListener('scroll', (e) => {
  if (e.target?.id !== 'photo-strip') return;
  const strip = e.target;
  const i = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
  if (i === state.detailPhotoIndex) return;
  state.detailPhotoIndex = i;
  $$('#photo-dots i').forEach((d, j) => d.classList.toggle('on', j === i));
  $('#del-photo').hidden = i < 1;
}, true);

/** 詳細から写真を足す：撮影 → 四隅 → 色補正のあと、ここで記録に加える */
async function addPhotoToRecord(d) {
  const { id, kind } = state.addPhotoTo;
  state.addPhotoTo = null;
  const r = findRec(id);
  if (!r) return go('list');
  const photos = [...(r.photos || []), { id: uid(), kind, image: d.blob, thumb: d.thumb, createdAt: Date.now() }];
  await db.put({ ...r, photos, updatedAt: Date.now() });
  state.draft = null;
  await reload();
  state.detailId = id;
  history.replaceState({ view: 'list' }, '', '#list');
  go('detail');
  // 足した写真を表示する
  requestAnimationFrame(() => {
    const strip = $('#photo-strip');
    if (strip) strip.scrollLeft = strip.clientWidth * photos.length;
  });
  toast(`${PHOTO_KIND[kind]}の写真を追加しました`);
}

/** 今見ている写真の文字を読み、空いている項目だけを記録に入れる */
async function readPhotoIntoRecord(r) {
  const ph = detailPhotos(r)[state.detailPhotoIndex] || detailPhotos(r)[0];
  const status = $('#photo-ocr-status');
  try {
    const best = await readLabelText(ph.image, (msg) => (status.textContent = msg));
    const found = { ...(lookup.findBrandInText(best.text) || {}), ...lookup.parseLabelText(best.text) };
    const labels = { brewery: '酒蔵', type: '種類', pref: '産地', rice: '原料米', polish: '精米歩合', abv: '度数', smv: '日本酒度', acidity: '酸度' };
    const patch = {};
    for (const [k, label] of Object.entries(labels)) {
      if (found[k] !== undefined && found[k] !== '' && (r[k] === undefined || r[k] === null || r[k] === '')) patch[k] = found[k];
    }
    if (!Object.keys(patch).length) {
      status.textContent = '新しく入れられる項目は見つかりませんでした（空いている項目だけを埋めます）。';
      return;
    }
    await db.put({ ...r, ...patch, updatedAt: Date.now() });
    await reload();
    renderDetail();
    $('#photo-ocr-status').textContent = `写真から入力：${Object.keys(patch).map((k) => labels[k]).join('・')}`;
  } catch (err) {
    console.warn(err);
    status.textContent = err.message || '読み取りに失敗しました';
  }
}

async function shareRecord(r) {
  const t = latest(r);
  const text = `${displayName(r)}${r.brewery ? `（${r.brewery}）` : ''} ${starsText(avgRating(r))}\n${t?.notes || ''}\n#${profile.appName}`.trim();
  const file = new File([r.image], `${displayName(r)}.jpg`, { type: 'image/jpeg' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: displayName(r), text });
    else if (navigator.share) await navigator.share({ title: displayName(r), text });
    else {
      await navigator.clipboard.writeText(text);
      toast('テキストをコピーしました');
    }
  } catch (err) {
    if (err.name !== 'AbortError') toast('シェアできませんでした');
  }
}

let cardBlob = null;
async function showCard(r) {
  busy(true, 'カード画像を作成中…');
  try {
    cardBlob = await makeCard(r, profile);
    if (state.cardUrl) URL.revokeObjectURL(state.cardUrl);
    state.cardUrl = URL.createObjectURL(cardBlob);
    $('#card-preview').innerHTML = `
      <figure class="card-figure">
        <img src="${state.cardUrl}" alt="シェア用のカード画像">
        <figcaption class="row center">
          <button class="btn primary" data-act="card-share">${icon('send')}カードをシェア</button>
          <button class="btn" data-act="card-save">${icon('download')}画像を保存</button>
        </figcaption>
      </figure>`;
  } catch (err) {
    console.error(err);
    toast('カード画像を作れませんでした');
  } finally {
    busy(false);
  }
}

const cardName = (r) => `${displayName(r)}-${today()}.png`;

async function shareCard(r) {
  if (!cardBlob) return;
  const file = new File([cardBlob], cardName(r), { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: displayName(r) });
    else await saveCard(r);
  } catch (err) {
    if (err.name !== 'AbortError') toast('シェアできませんでした。「画像を保存」を使ってください');
  }
}

async function saveFile(blob, filename) {
  // claude.ai の Artifact 上ではページから直接ダウンロードできないため downloads 機能を使う
  const downloads = window.claude?.use ? await window.claude.use('downloads').catch(() => null) : null;
  if (downloads) {
    await downloads.save({ filename, data: blob }).catch((err) => {
      if (err?.code !== 'declined') toast('保存できませんでした');
    });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const saveCard = (r) => cardBlob && saveFile(cardBlob, cardName(r));

// ---------------------------------------------------------------- 飲み比べ
function renderCompare() {
  const rs = [...state.compareSel].map(findRec).filter(Boolean);
  const tastes = rs.map((r) => avgTaste(r.tastings || [], AXES));
  const rows = [
    ['種類', (r) => r.type || '—'],
    ['産地', (r) => r.pref || '—'],
    ['原料米', (r) => r.rice || '—'],
    ['精米歩合', (r) => (r.polish != null ? r.polish + '%' : '—')],
    ['度数', (r) => (r.abv != null ? r.abv + '%' : '—')],
    ['平均評価', (r) => (avgRating(r) ? avgRating(r).toFixed(1) + ' / 5' : '—')],
    ['飲んだ回数', (r) => `${r.tastings.length}回`],
    ['最後に飲んだ日', (r) => lastDate(r)],
    ['飲み方', (r) => [...new Set(r.tastings.flatMap((t) => t.temps || []))].join('、') || '—'],
  ];
  $('#compare').innerHTML = `
    <div class="legend">${rs.map((r, i) => `<span><i style="background:${SERIES[i]}"></i>${esc(displayName(r))}</span>`).join('')}</div>
    ${tastes.some(Boolean) ? radar(tastes, 300, 'compare-radar') : '<p class="muted small">味わいの記録がまだありません。</p>'}
    <p class="muted small center">味わいは、それぞれの飲んだ記録の平均です。</p>
    <div class="table-wrap">
      <table class="cmp">
        <thead><tr><th></th>${rs.map((r, i) => `<th><i style="background:${SERIES[i]}"></i>${esc(displayName(r))}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(([k, f]) => `<tr><th>${k}</th>${rs.map((r) => `<td>${esc(f(r))}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
    <div class="row"><button class="btn" id="compare-done">${icon('arrow-left')}選び直す</button></div>`;
  $('#compare-done').onclick = () => history.back();
}

// ---------------------------------------------------------------- 酒歴（統計）
function tasteProfile(tastings) {
  const liked = tastings.filter((t) => (t.rating || 0) >= 4 && t.taste);
  if (!liked.length) return null;
  const avg = avgTaste(liked, AXES);
  const top = [...AXES].sort((a, b) => avg[b.key] - avg[a.key])[0].key;
  const spread = Math.max(...Object.values(avg)) - Math.min(...Object.values(avg));
  return { avg, label: profile.tasteTypes[spread < 0.8 ? 'balance' : top], n: liked.length };
}

function prefMap(counts) {
  const cell = 30, gap = 3;
  const cols = 13, rows = 12;
  const level = (n) => (!n ? 0 : n === 1 ? 1 : n <= 3 ? 2 : 3);
  const tiles = Object.entries(PREF_TILES).map(([p, [x, y]]) => {
    const n = counts[p] || 0;
    const big = p === '北海道';
    const w = big ? cell * 2 + gap : cell, h = big ? cell * 2 + gap : cell;
    const px = x * (cell + gap) - (big ? cell + gap : 0), py = y * (cell + gap);
    return `<g class="tile lv${level(n)}" data-pref="${p}" tabindex="0" role="button" aria-label="${p} ${n}本">
      <rect x="${px}" y="${py}" width="${w}" height="${h}" rx="5"/>
      <text x="${px + w / 2}" y="${py + h / 2}" text-anchor="middle" dominant-baseline="central">${shortPref(p).slice(0, 3)}</text>
      ${n ? `<title>${p}：${n}本</title>` : ''}
    </g>`;
  }).join('');
  return `<svg class="japan" viewBox="-2 -2 ${cols * (cell + gap) + 4} ${rows * (cell + gap) + 4}" role="img" aria-label="飲んだお酒の都道府県地図">${tiles}</svg>
    <div class="map-legend"><span><i class="lv0"></i>まだ</span><span><i class="lv1"></i>1本</span><span><i class="lv2"></i>2〜3本</span><span><i class="lv3"></i>4本以上</span></div>
    <p class="muted small">県をタップすると、その県のお酒だけを一覧で表示します。</p>`;
}

function yearReview(year) {
  const ts = allTastings(state.records).filter((t) => (t.date || '').startsWith(String(year)));
  if (!ts.length) return `<p class="muted small">${year}年の記録はまだありません。</p>`;
  const bottles = [...new Set(ts.map((t) => t.bottle))];
  const prefs = new Set(bottles.map((b) => b.pref).filter((p) => PREFS.includes(p)));
  const months = Array.from({ length: 12 }, (_, i) => ts.filter((t) => +t.date.slice(5, 7) === i + 1).length);
  const maxM = Math.max(1, ...months);
  const best = [...ts].filter((t) => t.rating).sort((a, b) => b.rating - a.rating || b.date.localeCompare(a.date))[0];
  const tempCount = {};
  for (const t of ts) for (const x of t.temps || []) tempCount[x] = (tempCount[x] || 0) + 1;
  const favTemp = Object.entries(tempCount).sort((a, b) => b[1] - a[1])[0];
  const prof = tasteProfile(ts);
  return `
    <div class="kpis small">
      <div class="kpi"><b>${ts.length}</b><span>飲んだ回数</span></div>
      <div class="kpi"><b>${bottles.length}</b><span>銘柄</span></div>
      <div class="kpi"><b>${prefs.size}</b><span>都道府県</span></div>
    </div>
    <div class="months" role="img" aria-label="月ごとの飲んだ回数">
      ${months.map((n, i) => `<div class="m"><i style="height:${(n / maxM) * 100}%"></i><b>${n || ''}</b><span>${i + 1}</span></div>`).join('')}
    </div>
    <ul class="review-list">
      ${best ? `<li>いちばん好きだった一本：<b>${esc(displayName(best.bottle))}</b> ${stars(best.rating)}</li>` : ''}
      ${favTemp ? `<li>よく飲んだ温度：<b>${esc(favTemp[0])}</b>（${favTemp[1]}回）</li>` : ''}
      ${prof ? `<li>この年の好み：<b>${esc(prof.label)}</b></li>` : ''}
    </ul>`;
}

function seasonPanel(ts) {
  const s = currentSeason();
  const m = new Date().getMonth() + 1;
  const inSeason = ts.filter((t) => seasonOf(t.date) === s && (t.date || '').slice(0, 4) >= String(new Date().getFullYear() - (m <= 2 ? 1 : 0)));
  const seasonal = inSeason.filter((t) => isSeasonalTasting(t, t.bottle));
  return `<div class="panel season" style="--season:${s.color}">
    <h3>季節の酒 <small>${s.name}</small></h3>
    <div class="season-card">
      <span class="season-kanji">${s.name}</span>
      <div><b>${s.title}</b><p class="muted small">${s.desc}</p></div>
    </div>
    <div class="season-strip" aria-label="季節の流れ">
      ${Array.from({ length: 12 }, (_, i) => {
        const ss = SEASONS.find((x) => x.months.includes(i + 1));
        return `<span class="${i + 1 === m ? 'now' : ''}" style="--c:${ss.color}" title="${i + 1}月 ${ss.title}">${i + 1}</span>`;
      }).join('')}
    </div>
    ${talk(seasonal.length
      ? `この季節らしいお酒を ${seasonal.length} 本も記録してるね。いい季節の過ごし方！`
      : `いまは「${s.title}」の季節。見かけたら飲んでみてね。タグに「${s.title.split('・')[0]}」を付けると季節の落款がもらえるよ。`, 'wink')}
  </div>`;
}

async function showPoster(year) {
  const ts = allTastings(state.records).filter((t) => (t.date || '').startsWith(String(year)));
  if (!ts.length) return;
  busy(true, 'ポスターを作っています…');
  try {
    const bottles = [...new Map([...ts].sort((a, b) => b.date.localeCompare(a.date)).map((t) => [t.bottle.id, t.bottle])).values()];
    const best = [...ts].filter((t) => t.rating).sort((a, b) => b.rating - a.rating || b.date.localeCompare(a.date))[0];
    const blob = await makePoster(year, bottles, {
      tastings: ts.length,
      prefs: new Set(bottles.map((b) => b.pref).filter((p) => PREFS.includes(p))).size,
      best: best ? displayName(best.bottle) : '',
      label: tasteProfile(ts)?.label || '',
    }, displayName);
    const url = URL.createObjectURL(blob);
    $('#poster-preview').innerHTML = `<figure class="card-figure"><img src="${url}" alt="${year}年のポスター">
      <figcaption class="row center">
        <button class="btn primary" id="poster-share">${icon('send')}シェア</button>
        <button class="btn" id="poster-save">${icon('download')}画像を保存</button>
      </figcaption></figure>`;
    const name = `sake-label-book-${year}.png`;
    $('#poster-save').onclick = () => saveFile(blob, name);
    $('#poster-share').onclick = async () => {
      const file = new File([blob], name, { type: 'image/png' });
      try {
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `${year}年の酒ラベル帳` });
        else await saveFile(blob, name);
      } catch (err) {
        if (err.name !== 'AbortError') toast('シェアできませんでした。「画像を保存」を使ってください');
      }
    };
  } catch (err) {
    console.error(err);
    toast('ポスターを作れませんでした');
  } finally {
    busy(false);
  }
}

function renderStats() {
  const rs = state.records;
  const ts = allTastings(rs);
  const prefCounts = {};
  for (const r of rs) if (PREFS.includes(r.pref)) prefCounts[r.pref] = (prefCounts[r.pref] || 0) + 1;
  const visited = Object.keys(prefCounts).length;
  const rated = ts.filter((t) => t.rating);
  const avg = rated.length ? (rated.reduce((s, t) => s + t.rating, 0) / rated.length).toFixed(1) : '—';
  const gradeCounts = [...profile.grades, 'その他'].map((g) => [g, rs.filter((r) => (g === 'その他' ? !profile.grades.includes(r.type) : r.type === g)).length]).filter(([, n]) => n);
  const maxG = Math.max(1, ...gradeCounts.map(([, n]) => n));
  const top = [...rs].filter((r) => avgRating(r)).sort((a, b) => avgRating(b) - avgRating(a) || b.createdAt - a.createdAt).slice(0, 3);
  const prof = tasteProfile(ts);
  const ctx = badgeContext(rs);
  const years = [...new Set([new Date().getFullYear(), ...ts.map((t) => +(t.date || '').slice(0, 4)).filter(Boolean)])].sort((a, b) => b - a);
  if (!years.includes(state.reviewYear)) state.reviewYear = years[0];

  $('#stats').innerHTML = `
    <div class="kpis">
      <div class="kpi"><b data-count="${rs.length}">${rs.length}</b><span>銘柄</span></div>
      <div class="kpi"><b data-count="${ts.length}">${ts.length}</b><span>飲んだ回数</span></div>
      <div class="kpi"><b ${avg === '—' ? '' : `data-count="${avg}"`}>${avg}</b><span>平均評価</span></div>
      <div class="kpi"><b><span data-count="${visited}">${visited}</span><small>/47</small></b><span>都道府県</span></div>
    </div>

    ${(() => {
      const lv = levelOf(rs.length);
      const prev = lv.latest.need, next = lv.next?.need;
      const pct = next ? Math.round(((rs.length - prev) / (next - prev)) * 100) : 100;
      return `<div class="level-bar"><span class="level-badge">Lv${lv.level}</span><span class="level-name">${lv.title}</span>
        <span class="level-track"><i style="width:${pct}%"></i></span>
        <small>${lv.next ? `次の着せ替えまで あと${next - rs.length}銘柄` : '着せ替えコンプリート'}</small></div>`;
    })()}

    <div class="panel">
      <h3>今日の一本</h3>
      ${talk(rs.length ? 'お気に入りと高評価の中から、今日の一本を選んであげるね。' : '記録が増えたら、今日の一本を選んであげるね。', 'wink')}
      <button id="pick" class="btn primary" ${rs.length ? '' : 'disabled'}>${icon('dice')}おすすめを引く</button>
    </div>

    ${seasonPanel(ts)}

    <div class="panel">
      <div class="panel-head">
        <h3>ふりかえり</h3>
        <select id="review-year" aria-label="年">${years.map((y) => `<option value="${y}" ${y === state.reviewYear ? 'selected' : ''}>${y}年</option>`).join('')}</select>
      </div>
      ${yearReview(state.reviewYear)}
      <div class="row">
        <button type="button" class="btn" id="make-poster" ${ts.some((t) => (t.date || '').startsWith(String(state.reviewYear))) ? '' : 'disabled'}>${icon('frame')}${state.reviewYear}年のポスター</button>
        <button type="button" class="btn" id="export-csv" ${rs.length ? '' : 'disabled'}>${icon('download')}CSVで書き出す</button>
      </div>
      <div id="poster-preview"></div>
    </div>

    <div class="panel">
      <h3>甘辛マップ <small>${amakaraPoints().length} / ${rs.length}</small></h3>
      ${amakaraPoints().length
        ? `${amakaraSvg(amakaraPoints(), { esc })}<p class="muted small">点をタップすると、そのお酒を開きます。区切りの線（日本酒度+2・酸度1.4）は目安です。</p>`
        : talk('裏ラベルの「日本酒度」と「酸度」を入れると、ここに地図みたいに並べるよ。', 'normal')}
    </div>

    <div class="panel">
      <h3>都道府県めぐり <small>${visited} / 47</small></h3>
      ${prefMap(prefCounts)}
    </div>

    <div class="panel">
      <h3>あなたの好み</h3>
      ${prof
        ? `${talk(`あなたは <b>${esc(prof.label)}</b> やね！`, 'happy')}${radar([prof.avg], 240, 'small')}
           <p class="muted small">評価4以上の ${prof.n} 回の味わい平均から判定（簡易的な目安です）</p>`
        : talk('評価4以上の記録が増えたら、あなたの好みを当ててみせるよ。', 'normal')}
    </div>

    ${gradeCounts.length ? `<div class="panel"><h3>種類</h3>
      ${gradeCounts.map(([g, n]) => `<div class="bar"><span>${g}</span><i style="width:${(n / maxG) * 100}%"></i><b>${n}</b></div>`).join('')}</div>` : ''}

    ${top.length ? `<div class="panel"><h3>ベスト3</h3><ol class="best">
      ${top.map((r) => `<li data-id="${esc(r.id)}"><img src="${thumbUrl(r)}" alt=""><span><b>${esc(displayName(r))}</b><small class="stars">${stars(avgRating(r))}</small></span></li>`).join('')}</ol></div>` : ''}

    <div class="panel">
      <h3>落款 <small>${earnedBadges(rs).length} / ${profile.badges.length}</small></h3>
      <div class="badges">${profile.badges.map((b) => `<div class="badge${b.test(ctx) ? ' on' : ''}"><span class="stamp">${b.icon}</span><b>${b.name}</b><small>${b.desc}</small></div>`).join('')}</div>
    </div>`;

  $('#pick')?.addEventListener('click', () => {
    const pool = rs.filter((r) => r.fav || avgRating(r) >= 4);
    const list = pool.length ? pool : rs;
    state.detailId = list[Math.floor(Math.random() * list.length)].id;
    go('detail');
  });
  $$('#stats .amakara [data-id]').forEach((g) => (g.onclick = () => {
    state.detailId = g.dataset.id;
    go('detail');
  }));
  $('#make-poster')?.addEventListener('click', () => showPoster(state.reviewYear));
  $('#export-csv')?.addEventListener('click', () => saveFile(makeCsv(state.records, { displayName, isoDate }), `sake-label-book-${today()}.csv`));
  $('#review-year').onchange = (e) => {
    state.reviewYear = +e.target.value;
    renderStats();
  };
  $$('.best li').forEach((li) => (li.onclick = () => {
    state.detailId = li.dataset.id;
    go('detail');
  }));
  const openPref = (el) => {
    const p = el.closest('[data-pref]')?.dataset.pref;
    if (!p) return;
    if (!prefCounts[p]) {
      toast(`${p}のお酒はまだありません`);
      return;
    }
    state.filter = filters.emptyFilter();
    state.filter.pref.add(p);
    go('list');
  };
  $('.japan').addEventListener('click', (e) => openPref(e.target));
  $('.japan').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') openPref(e.target);
  });
  if (state.statsAnimate) countUp($('#stats .kpis'));
  state.statsAnimate = false;

}

// ---------------------------------------------------------------- 写真を軽くする（以前の高画質な写真を圧縮し直す）
$('#shrink').onclick = async () => {
  const heavy = state.records.filter((r) => (r.image?.size || 0) > 160 * 1024);
  if (!heavy.length) {
    toast('軽くできる写真はありません');
    return;
  }
  if (!(await ask(`${heavy.length}本の写真を圧縮し直します。画質は下がりますが、元に戻せません。よろしいですか？`, '軽くする'))) return;
  busy(true, '写真を軽くしています…');
  let saved = 0;
  try {
    for (const r of heavy) {
      const c = await im.blobToCanvas(r.image, 2400);
      const image = await compress(c, IMAGE);
      const thumb = await compress(c, THUMB);
      saved += r.image.size + (r.thumb?.size || 0) - image.size - thumb.size;
      await db.put({ ...r, image, thumb });
    }
    await reload();
    renderStats();
    toast(`${(saved / 1048576).toFixed(1)}MB 軽くしました`);
  } catch (err) {
    console.error(err);
    toast('途中で失敗しました。もう一度お試しください');
  } finally {
    busy(false);
  }
};

// ---------------------------------------------------------------- バックアップ（LINE などに送る）・再開
// Chrome の共有機能は .json を共有できないため、中身は JSON のまま .txt で書き出す
const BACKUP_APP = 'sake-label-book';
const BACKUP_REMIND_DAYS = 14;

const blobToDataUrl = (b) => new Promise((resolve) => {
  const fr = new FileReader();
  fr.onload = () => resolve(fr.result);
  fr.readAsDataURL(b);
});

const daysSince = (t) => Math.floor((Date.now() - t) / 86400000);
const lastBackup = () => store.get('lastBackup');   // { at, count, tastings }
const tastingCount = () => allTastings(state.records).length;

const packPhotos = async (photos) => Promise.all((photos || []).map(async (ph) => ({
  ...ph, image: await blobToDataUrl(ph.image), thumb: ph.thumb ? await blobToDataUrl(ph.thumb) : null,
})));
const unpackPhotos = async (photos) => Promise.all((photos || []).map(async (ph) => ({
  ...ph, image: await (await fetch(ph.image)).blob(), thumb: ph.thumb ? await (await fetch(ph.thumb)).blob() : null,
})));

async function buildBackup() {
  const out = [];
  for (const r of state.records) {
    out.push({ ...r, image: await blobToDataUrl(r.image), thumb: r.thumb ? await blobToDataUrl(r.thumb) : null, photos: await packPhotos(r.photos) });
  }
  const wishes = [];
  for (const w of state.wishes) wishes.push({ ...w, image: await blobToDataUrl(w.image), thumb: w.thumb ? await blobToDataUrl(w.thumb) : null });
  const json = JSON.stringify({
    app: BACKUP_APP, profile: profile.id, version: 3, exportedAt: new Date().toISOString(),
    count: out.length, records: out, wishes,
  });
  const name = `sake-backup-${today()}.txt`;
  return { file: new File([json], name, { type: 'text/plain' }), name };
}

function markBackedUp() {
  store.set('lastBackup', { at: Date.now(), count: state.records.length, tastings: tastingCount() });
  store.set('backupSnooze', 0);
  renderBackupStatus();
  updateBackupBanner();
}

async function backupShare() {
  if (!state.records.length) {
    toast('まだ記録がありません');
    return;
  }
  busy(true, 'バックアップを作成中…');
  let built;
  try {
    built = await buildBackup();
  } finally {
    busy(false);
  }
  const { file, name } = built;
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `${profile.appName}のバックアップ`, text: `${profile.appName}のバックアップ（${today()}・${state.records.length}本）` });
      markBackedUp();
      toast('バックアップを送りました。LINE で届いたか確認してください');
    } catch (err) {
      if (err.name !== 'AbortError') {
        toast('共有できませんでした。ファイルに保存します');
        await saveFile(file, name);
        markBackedUp();
      }
    }
    return;
  }
  // 共有に対応していない環境ではファイルとして保存し、LINE で添付してもらう
  await saveFile(file, name);
  markBackedUp();
  toast('ファイルに保存しました。LINE のトークで添付して送ってください');
}

async function backupSave() {
  if (!state.records.length) {
    toast('まだ記録がありません');
    return;
  }
  busy(true, 'バックアップを作成中…');
  try {
    const { file, name } = await buildBackup();
    await saveFile(file, name);
    markBackedUp();
  } finally {
    busy(false);
  }
}

async function restoreFrom(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    toast('このファイルは読み込めません。酒ラベル帳のバックアップ（sake-backup-….txt）を選んでください');
    return;
  }
  if (!Array.isArray(data.records) || (data.app && data.app !== BACKUP_APP)) {
    toast('酒ラベル帳のバックアップではないようです');
    return;
  }
  const when = data.exportedAt ? new Date(data.exportedAt).toLocaleDateString('ja-JP') : '日付不明';
  const ok = await ask(`${when} のバックアップ（${data.records.length}本）から再開します。同じ記録は上書きされ、それ以外の記録はそのまま残ります。`, '再開する');
  if (!ok) return;
  busy(true, '記録を戻しています…');
  try {
    for (const r of data.records) {
      r.image = await (await fetch(r.image)).blob();
      r.thumb = r.thumb ? await (await fetch(r.thumb)).blob() : null;
      if (r.photos) r.photos = await unpackPhotos(r.photos);
      migrate(r);
      await db.put(r);
      lookup.learn(r);
    }
    for (const w of data.wishes || []) {
      w.image = await (await fetch(w.image)).blob();
      w.thumb = w.thumb ? await (await fetch(w.thumb)).blob() : null;
      await db.wish.put(w);
    }
    await reloadWishes();
    await reload();
    // 戻した直後の状態はバックアップ済みとみなす
    markBackedUp();
    toast(`${data.records.length}本の記録を戻しました。続きからどうぞ`);
    history.replaceState({ view: 'list' }, '', '#list');
    go('list', false);
  } catch (err) {
    console.error(err);
    toast('戻す途中で失敗しました。もう一度お試しください');
  } finally {
    busy(false);
  }
}

document.addEventListener('change', (e) => {
  if (!e.target.classList?.contains('restore-input')) return;
  const f = e.target.files[0];
  e.target.value = '';
  if (f) restoreFrom(f);
});
$('#backup-share').onclick = backupShare;
$('#backup-save').onclick = backupSave;
$('#banner-backup').onclick = backupShare;
$('#banner-later').onclick = () => {
  store.set('backupSnooze', Date.now());
  updateBackupBanner();
};

/** 一覧の上に出すお知らせ：未バックアップで3本以上、または前回から14日以上たって記録が増えたとき */
function backupNeed() {
  const n = state.records.length;
  if (!n) return null;
  const last = lastBackup();
  if (!last) return n >= 3 ? `まだバックアップしていません（${n}本）。LINE に送っておくと、スマホを替えても続きから使えます。` : null;
  const added = tastingCount() - (last.tastings || 0);
  const days = daysSince(last.at);
  if (days >= BACKUP_REMIND_DAYS && added > 0) return `前回のバックアップから${days}日たち、${added}件の記録が増えました。`;
  return null;
}

function updateBackupBanner() {
  const msg = backupNeed();
  const snoozed = daysSince(store.get('backupSnooze', 0) || 0) < 3;
  // テスト版ではバックアップを促さない
  $('#backup-banner').hidden = !msg || snoozed || !!window.SAKE_DEMO;
  $('#backup-banner-msg').textContent = msg || '';
}

async function renderBackupStatus() {
  const last = lastBackup();
  const persisted = await navigator.storage?.persisted?.().catch(() => false);
  const lines = [
    last
      ? `前回のバックアップ：${new Date(last.at).toLocaleDateString('ja-JP')}（${daysSince(last.at)}日前・${last.count}本）`
      : 'まだバックアップしていません',
    persisted
      ? '保護中：この端末のデータは、ブラウザに保護されています（容量不足などで自動的に消されにくい状態）'
      : '注意：この端末のデータは、容量不足や長期間使わないときにブラウザが消すことがあります。ホーム画面に追加して使い、ときどきバックアップしてください',
  ];
  $('#backup-status').innerHTML = lines.map((l, i) => `<span class="${i === 1 ? (persisted ? 'ok' : 'warn') : ''}">${esc(l)}</span>`).join('');
}

// ---------------------------------------------------------------- init
/** ほかのアプリの「共有」から届いた写真を、補正の画面に読み込む（Android の Chrome など） */
async function openShared() {
  try {
    const cache = await caches.open('shared');
    const res = await cache.match('shared-image');
    if (!res) return;
    const blob = await res.blob();
    await cache.delete('shared-image');
    state.captureFor = 'record';
    state.promoteWish = null;
    state.addPhotoTo = null;
    await onFile({ target: { files: [blob], value: '' } });
  } catch (err) {
    console.warn(err);
    toast('共有された写真を読み込めませんでした');
  }
}

// 見出し：上までスクロールしているときは大きく、あいさつ付き
const onScroll = () => document.body.classList.toggle('scrolled', window.scrollY > 24);
window.addEventListener('scroll', onScroll, { passive: true });
function refreshGreeting() {
  applyTimeOfDay();
  $('#greet').textContent = greeting();
}
setInterval(applyTimeOfDay, 10 * 60 * 1000);

// とっくりちゃんをタップすると、ぴょこっと跳ねてひとこと
document.addEventListener('click', (e) => {
  const m = e.target.closest('.mascot');
  if (!m || m.closest('#gate, .fx-pour')) return;
  m.classList.remove('boing');
  void m.offsetWidth;
  m.classList.add('boing');
  buzz(6);
  const bubble = m.closest('.talk')?.querySelector('.bubble');
  if (bubble) {
    bubble.dataset.orig ??= bubble.innerHTML;
    bubble.textContent = tapLine();
    clearTimeout(bubble._t);
    bubble._t = setTimeout(() => (bubble.innerHTML = bubble.dataset.orig), 4000);
  } else toast(tapLine());
});

(async function init() {
  refreshGreeting();
  state.viewMode = MODES.some((m) => m.id === store.get('viewMode')) ? store.get('viewMode') : DEFAULT_MODE;
  const savedSort = store.get('sort');
  if (savedSort && SORTS.some((x) => x.key === savedSort.key)) state.sort = savedSort;
  $('#sort-key').innerHTML = SORTS.map((x) => `<option value="${x.key}">${x.label}</option>`).join('');
  $('#viewmode').innerHTML = MODES.map((m) => `<button type="button" data-mode="${m.id}" aria-pressed="false">${icon(m.icon)}<span>${m.label}</span></button>`).join('');
  hydrateIcons();
  $('#gate-mascot').innerHTML = mascot('wink');
  applySettings();
  buildForm();
  // テスト版（別ページ）のときだけ、試し用の50本を入れる
  if (window.SAKE_DEMO) {
    const demo = await import('./demo.js');
    busy(true, 'テストデータを準備中…');
    await demo.seedDemo().catch((err) => console.error(err));
    busy(false);
    demo.decorateDemo({
      onReset: async () => {
        if (!(await ask('テストデータを最初の50本に戻します。テスト版で追加・変更した記録は消えます。', '入れ直す'))) return;
        busy(true, 'テストデータを準備中…');
        try {
          await demo.seedDemo({ force: true });
          await reloadWishes();
          await reload();
          toast('テストデータを入れ直しました');
          go('list');
        } finally {
          busy(false);
        }
      },
    });
  }
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  await loadChars();
  await reloadWishes();
  await reload();
  if (!(await db.isPersistent())) {
    $('#temp-banner').hidden = false;
    $('#temp-banner-msg').textContent = window.SAKE_DEMO
      ? 'この画面ではデータを端末に保存できないため、一時的に表示しています。ページを閉じると、追加・変更した内容は元に戻ります。'
      : 'この画面ではデータを端末に保存できません。記録はページを閉じると消えます。Chrome や Safari で開くか、ホーム画面に追加したアプリで使ってください。';
  }
  const start = location.hash.slice(1);
  history.replaceState({ view: 'list' }, '', '#list');
  go('list', false);
  // ホーム画面のショートカット（撮る・気になる・酒歴）や、ほかのアプリから共有された写真
  if (start === 'capture') $('.tab[data-view="capture"]').click();
  else if (start === 'wish' || start === 'stats') go(start);
  else if (start === 'shared') openShared();
  // テスト版は確認用なので、年齢確認と案内を出さない（酒歴の「使い方をもう一度見る」で見られる）
  if (!window.SAKE_DEMO && (store.get('age') !== 'ok' || !store.get('onboarded'))) showGate();
})().catch((err) => {
  // 起動に失敗しても真っ白にせず、理由と対処を出す
  console.error(err);
  busy(false);
  const empty = $('#empty');
  empty.hidden = false;
  empty.innerHTML = `<p class="empty-title">うまく起動できませんでした</p>
    <p class="muted small">ページを再読み込みしてください。直らない場合は、Chrome や Safari で開き直してください。</p>
    <p class="muted small">（${esc(err?.message || err)}）</p>`;
});
