// SNS に載せられる「カード画像」を作る（1080×1350, 縦長）
import { avgRating, latest, displayName } from './model.js';

const W = 1080, H = 1350;
const C = { bg: '#0e0e0d', panel: '#161614', line: '#3a3732', text: '#ecebe5', muted: '#918d84', gold: '#d44a32', ink: '#fff8f3' };
const FONT = '"Zen Kaku Gothic New", "Hiragino Sans", "Noto Sans JP", system-ui, sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
const SERIF = '"Zen Old Mincho", "Hiragino Mincho ProN", "Noto Serif JP", "Yu Mincho", serif';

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
  ctx.fillStyle = 'rgba(212,74,50,.18)';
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
  // 画面と同じ書体で描けるよう、使う文字のフォントを先に読み込む（失敗しても代わりの書体で描く）
  const sample = `${displayName(record)}${record.brewery || ''}${record.pref || ''}${record.type || ''}${profile.appName}香り甘み酸味旨味キレコク`;
  await Promise.all([
    document.fonts?.load(`900 76px "Zen Old Mincho"`, sample),
    document.fonts?.load(`500 34px "Zen Kaku Gothic New"`, sample + (latest(record)?.notes || '')),
    document.fonts?.load(`500 30px "IBM Plex Mono"`, '0123456789%./'),
  ]).catch(() => {});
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

  // 評価：5つの点
  const v = Math.round(avgRating(record) * 2) / 2;
  for (let i = 0; i < 5; i++) {
    const x = 74 + i * 40, y = 986;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = v > i ? C.gold : C.line;
    ctx.stroke();
    if (v >= i + 1) {
      ctx.fillStyle = C.gold;
      ctx.fill();
    } else if (v >= i + 0.5) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = C.gold;
      ctx.fillRect(x - 12, y - 12, 12, 24);
      ctx.restore();
    }
  }
  if (v) {
    ctx.fillStyle = C.text;
    ctx.font = `500 34px ${MONO}`;
    ctx.fillText(v.toFixed(1), 290, 998);
  }

  const spec = [
    record.polish != null ? `精米歩合 ${record.polish}%` : '',
    record.abv != null ? `度数 ${record.abv}%` : '',
    record.rice || '',
    (t?.temps || []).join('・'),
  ].filter(Boolean).join('　');
  ctx.fillStyle = C.muted;
  ctx.font = `400 28px ${MONO}`;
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
  // 落款
  ctx.save();
  ctx.translate(82, H - 52);
  ctx.rotate(-0.07);
  ctx.fillStyle = C.gold;
  ctx.fillRect(-22, -22, 44, 44);
  ctx.fillStyle = C.ink;
  ctx.font = `900 30px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('酒', 0, 2);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.text;
  ctx.font = `700 30px ${SERIF}`;
  ctx.fillText(profile.appName, 124, H - 41);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.muted;
  ctx.font = `400 26px ${MONO}`;
  ctx.fillText(t?.date || '', W - 60, H - 43);

  return await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}
