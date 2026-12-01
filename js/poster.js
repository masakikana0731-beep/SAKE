// 1年のふりかえりポスター画像（1080×1920）と、表計算ソフト用の CSV
import { tokkuriSvg, customImage } from './mascot.js';

const W = 1080, H = 1920;
const C = { bg: '#121110', paper: '#1b1917', line: '#3a3530', text: '#f1ede6', muted: '#9b958c', accent: '#e2604a', ink: '#fff8f3' };
const MINCHO = '"Zen Old Mincho", "Hiragino Mincho ProN", "Yu Mincho", serif';
const MARU = '"Zen Maru Gothic", "Hiragino Sans", "Noto Sans JP", sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';

async function bitmap(blob) {
  try {
    return await createImageBitmap(blob);
  } catch {
    return null;
  }
}

function urlImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function svgImage(svg) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  } catch {
    return null;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/**
 * year: 西暦、bottles: その年に飲んだお酒（新しい順）、summary: { tastings, prefs, best, favTemp, label }
 */
export async function makePoster(year, bottles, summary, nameOf) {
  await Promise.all([
    document.fonts?.load(`900 120px "Zen Old Mincho"`, `${year}酒ラベル帳${bottles.map(nameOf).join('')}`),
    document.fonts?.load(`700 40px "Zen Maru Gothic"`, '今年飲んだお酒銘柄回都道府県いちばん好きだった一本よく飲んだ温度好み'),
    document.fonts?.load(`500 40px "IBM Plex Mono"`, '0123456789/'),
  ]).catch(() => {});
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  // ほのかな灯り
  const glow = ctx.createRadialGradient(W / 2, 0, 50, W / 2, 0, 900);
  glow.addColorStop(0, 'rgba(255,214,160,.16)');
  glow.addColorStop(1, 'rgba(255,214,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 見出し
  ctx.fillStyle = C.accent;
  ctx.font = `500 34px ${MONO}`;
  ctx.fillText('SAKE LABEL BOOK', 80, 130);
  ctx.fillStyle = C.text;
  ctx.font = `900 150px ${MINCHO}`;
  ctx.fillText(String(year), 72, 290);
  ctx.font = `700 52px ${MARU}`;
  ctx.fillText('今年飲んだお酒', 80, 370);

  // 数字
  const kpis = [[bottles.length, '銘柄'], [summary.tastings, '回'], [summary.prefs, '都道府県']];
  kpis.forEach(([n, label], i) => {
    const x = 80 + i * 320;
    ctx.fillStyle = C.text;
    ctx.font = `500 88px ${MONO}`;
    ctx.fillText(String(n), x, 500);
    const nw = ctx.measureText(String(n)).width; // 数字の幅は数字の書体で測る
    ctx.fillStyle = C.muted;
    ctx.font = `500 30px ${MARU}`;
    ctx.fillText(label, x + nw + 12, 500);
  });

  // ラベルの並び（最大30本）
  const cols = 5, cellW = 172, cellH = 229, gap = 16, top = 570;
  const shown = bottles.slice(0, 30);
  for (let i = 0; i < shown.length; i++) {
    const b = shown[i];
    const x = 80 + (i % cols) * (cellW + gap), y = top + Math.floor(i / cols) * (cellH + gap);
    const bmp = await bitmap(b.thumb || b.image);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect?.(x, y, cellW, cellH, 14) ?? ctx.rect(x, y, cellW, cellH);
    ctx.clip();
    ctx.fillStyle = C.paper;
    ctx.fillRect(x, y, cellW, cellH);
    if (bmp) {
      const s = Math.max(cellW / bmp.width, cellH / bmp.height);
      ctx.drawImage(bmp, x + (cellW - bmp.width * s) / 2, y + (cellH - bmp.height * s) / 2, bmp.width * s, bmp.height * s);
    }
    ctx.restore();
  }
  if (bottles.length > shown.length) {
    ctx.fillStyle = C.muted;
    ctx.font = `500 30px ${MARU}`;
    ctx.fillText(`ほか ${bottles.length - shown.length} 本`, 80, top + 6 * (cellH + gap) + 10);
  }

  // まとめ（並べたラベルのすぐ下から）
  const rowsUsed = Math.max(1, Math.ceil(shown.length / cols));
  let y = Math.min(1560, top + rowsUsed * (cellH + gap) + (bottles.length > shown.length ? 120 : 90));
  const line = (label, value) => {
    ctx.fillStyle = C.muted;
    ctx.font = `500 30px ${MARU}`;
    ctx.fillText(label, 80, y);
    ctx.fillStyle = C.text;
    ctx.font = `700 40px ${MINCHO}`;
    ctx.fillText(value, 80, y + 52);
    y += 112;
  };
  if (summary.best) line('いちばん好きだった一本', summary.best);
  if (summary.label) line('この年の好み', summary.label);

  // とっくりちゃんと落款
  const ci = customImage('cheers');
  const m = ci ? await urlImage(ci) : await svgImage(tokkuriSvg('cheers'));
  if (m) {
    const s = Math.min(250 / m.width, 330 / m.height);
    ctx.drawImage(m, W - 80 - m.width * s, H - 140 - m.height * s, m.width * s, m.height * s);
  }
  ctx.save();
  ctx.translate(W - 120, 120);
  ctx.rotate(-0.07);
  ctx.fillStyle = C.accent;
  ctx.fillRect(-40, -40, 80, 80);
  ctx.fillStyle = C.ink;
  ctx.font = `900 54px ${MINCHO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('酒', 0, 4);
  ctx.restore();
  ctx.fillStyle = C.muted;
  ctx.font = `500 26px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('#酒ラベル帳', 80, H - 70);

  return await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}

/** 飲んだ記録1件を1行にした CSV（Excel で文字化けしないよう BOM 付き） */
export function makeCsv(records, { displayName, isoDate }) {
  const head = ['銘柄', '酒蔵', '種類', '産地', '原料米', '精米歩合', '度数', '日本酒度', '酸度', '価格', 'タグ', 'お気に入り',
    '飲んだ日', '評価', '飲み方', '場所', '料理', 'メモ', '香り', '甘み', '酸味', '旨味', 'キレ', 'コク', '登録日'];
  const q = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [head];
  for (const r of records) {
    for (const t of r.tastings || []) {
      const tt = t.taste || {};
      rows.push([
        displayName(r), r.brewery, r.type, r.pref, r.rice, r.polish, r.abv, r.smv, r.acidity, r.price, (r.tags || []).join(' '), r.fav ? '○' : '',
        t.date, t.rating || '', (t.temps || []).join(' '), t.place, t.pairing, t.notes,
        tt.aroma, tt.sweet, tt.acid, tt.umami, tt.dry, tt.body, isoDate(new Date(r.createdAt)),
      ]);
    }
  }
  return new Blob(['﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' });
}
