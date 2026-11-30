// 写真のないお酒のための「それらしいラベル」を描く（縦書きの銘柄名・特定名称・酒蔵）
// テスト版の試し用データと、写真なしで追加した「気になる酒」で使う。
export async function drawLabel({ name = '', brewery = '', pref = '', type = '', bg = '#f4f1ea', ink = '#1d1d1d' } = {}) {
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
