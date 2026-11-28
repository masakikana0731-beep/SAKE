// SNS に載せられる「カード画像」を作る（1080×1350, 縦長）
import { avgRating, latest, displayName } from './model.js';

const W = 1080, H = 1350;
const C = { bg: '#12151f', panel: '#1c2130', line: '#343b52', text: '#f3eee2', muted: '#9aa3b5', gold: '#d9a441' };
const FONT = '"Hiragino Sans", "Noto Sans JP", "Yu Gothic", system-ui, sans-serif';
const SERIF = '"Hiragino Mincho ProN", "Noto Serif JP", "Yu Mincho", serif';

async function loadBitmap(blob) {
  try {
    return await createImageBitmap(blob);
  } catch {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(blob);
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('画像を読み込めません')); };
      img.src = url;
    });
  }
}

function wrap(ctx, text, maxW, maxLines) {
  const lines = [];
  let cur = '';
  for (const ch of text.replace(/\s+/g, ' ')) {
    if (ctx.measureText(cur + ch).width > maxW) {
      lines.push(cur);
      cur = ch;
      if (lines.length === maxLines) break;
    } else cur += ch;
  }
  if (lines.length < maxLines && cur) lines.push(cur);
  if (lines.length === maxLines && ctx.measureText(text).width > maxW * maxLines) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
  }
  return lines;
}

function radar(ctx, cx, cy, R, axes, taste) {
  const n = axes.length;
  const pt = (i, v) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * R * v / 5, cy + Math.sin(a) * R * v / 5];
  };
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.line;
  for (let v = 1; v <= 5; v++) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) ctx[i ? 'lineTo' : 'moveTo'](...pt(i, v));
    ctx.closePath();
    ctx.stroke();
  }
  ctx.beginPath();
  axes.forEach((a, i) => ctx[i ? 'lineTo' : 'moveTo'](...pt(i, taste[a.key] ?? 0)));
  ctx.closePath();
  ctx.fillStyle = 'rgba(217,164,65,.35)';
  ctx.fill();
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = C.muted;
  ctx.font = `600 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  axes.forEach((a, i) => ctx.fillText(a.label, ...pt(i, 6.4)));
}

/** record（お酒1本）から PNG の Blob を作る */
export async function makeCard(record, profile) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  // ラベル写真（左）
  const bmp = await loadBitmap(record.image);
  const box = { x: 60, y: 60, w: 470, h: 700 };
  const s = Math.min(box.w / bmp.width, box.h / bmp.height);
  const iw = bmp.width * s, ih = bmp.height * s;
  ctx.fillStyle = '#000';
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.drawImage(bmp, box.x + (box.w - iw) / 2, box.y + (box.h - ih) / 2, iw, ih);

  // 味わい（右）
  const t = latest(record);
  radar(ctx, 800, 300, 170, profile.tasteAxes, t?.taste || {});

  // 名前・情報
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.text;
  ctx.font = `800 76px ${SERIF}`;
  const name = displayName(record);
  ctx.fillText(name.length > 12 ? name.slice(0, 12) + '…' : name, 60, 870);
  ctx.fillStyle = C.muted;
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText([record.brewery, record.pref, record.type].filter(Boolean).join('　'), 60, 925);

  const r = Math.round(avgRating(record));
  ctx.fillStyle = C.gold;
  ctx.font = `48px ${FONT}`;
  ctx.fillText('★'.repeat(r) + '☆'.repeat(5 - r), 60, 1000);

  const spec = [
    record.polish != null ? `精米歩合 ${record.polish}%` : '',
    record.abv != null ? `度数 ${record.abv}%` : '',
    record.rice || '',
    (t?.temps || []).join('・'),
  ].filter(Boolean).join('　');
  ctx.fillStyle = C.muted;
  ctx.font = `500 30px ${FONT}`;
  ctx.fillText(spec.length > 34 ? spec.slice(0, 34) + '…' : spec, 60, 1055);

  if (t?.notes) {
    ctx.fillStyle = C.text;
    ctx.font = `500 34px ${FONT}`;
    wrap(ctx, t.notes, W - 120, 3).forEach((line, i) => ctx.fillText(line, 60, 1125 + i * 48));
  }

  ctx.strokeStyle = C.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, H - 90);
  ctx.lineTo(W - 60, H - 90);
  ctx.stroke();
  ctx.fillStyle = C.gold;
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText(`#${profile.appName}`, 60, H - 45);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.muted;
  ctx.font = `500 28px ${FONT}`;
  ctx.fillText(t?.date || '', W - 60, H - 45);

  return await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}
