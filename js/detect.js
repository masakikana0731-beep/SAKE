// ラベル四隅の自動検出（AIなし・画像処理のみ）
//  1) 縮小・グレースケール・ぼかし  2) 大津の方法で2値化（背景と逆の側をラベルとみなす）
//  3) 細いつながりを切る  4) 最大の領域を選ぶ  5) その領域の四隅（対角方向の端点）を取る
// 瓶の曲面や柄の多い背景では外れることがある。外れたら null を返し、呼び出し側で手動調整に任せる。

const WORK = 320;

function otsu(hist, total) {
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, th = 127;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; th = i; }
  }
  return th;
}

function boxBlur(src, w, h) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          s += src[yy * w + xx]; n++;
        }
      }
      out[y * w + x] = s / n;
    }
  }
  return out;
}

function morph(bin, w, h, erode) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = erode ? 1 : 0;
      for (let dy = -1; dy <= 1 && (erode ? v : !v); dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          const p = xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : bin[yy * w + xx];
          if (erode && !p) { v = 0; break; }
          if (!erode && p) { v = 1; break; }
        }
      }
      out[y * w + x] = v;
    }
  }
  return out;
}

const area = (q) => Math.abs(q.reduce((s, p, i) => {
  const n = q[(i + 1) % q.length];
  return s + p[0] * n[1] - n[0] * p[1];
}, 0)) / 2;

function convex(q) {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cr) < 1e-6) return false;
    if (sign && Math.sign(cr) !== sign) return false;
    sign = Math.sign(cr);
  }
  return true;
}

/** src: canvas。見つかれば [左上, 右上, 右下, 左下]（src の座標）、なければ null */
export function detectLabel(src) {
  const s = Math.min(1, WORK / Math.max(src.width, src.height));
  const w = Math.max(8, Math.round(src.width * s));
  const h = Math.max(8, Math.round(src.height * s));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const N = w * h;

  let gray = new Float32Array(N);
  for (let i = 0; i < N; i++) gray[i] = px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114;
  gray = boxBlur(boxBlur(gray, w, h), w, h);

  const hist = new Uint32Array(256);
  for (let i = 0; i < N; i++) hist[gray[i] | 0]++;
  const th = otsu(hist, N);

  let bin = new Uint8Array(N);
  for (let i = 0; i < N; i++) bin[i] = gray[i] > th ? 1 : 0;

  // 画像の縁は主に背景。縁の多数派と逆の側をラベル候補にする
  let edgeOn = 0, edgeN = 0;
  for (let x = 0; x < w; x++) { edgeOn += bin[x] + bin[(h - 1) * w + x]; edgeN += 2; }
  for (let y = 0; y < h; y++) { edgeOn += bin[y * w] + bin[y * w + w - 1]; edgeN += 2; }
  if (edgeOn / edgeN > 0.5) for (let i = 0; i < N; i++) bin[i] = 1 - bin[i];

  // 背景へ細くつながった部分を切り、文字の穴は埋める
  bin = morph(morph(bin, w, h, true), w, h, false);
  bin = morph(morph(bin, w, h, false), w, h, true);

  // 連結成分を調べ、最も大きく縁にあまり触れない領域を選ぶ
  const labels = new Int32Array(N);
  const queue = new Int32Array(N);
  let best = null;
  let next = 0;
  for (let start = 0; start < N; start++) {
    if (!bin[start] || labels[start]) continue;
    next++;
    let head = 0, tail = 0;
    queue[tail++] = start;
    labels[start] = next;
    let size = 0, touch = 0;
    let tl = [0, 0, Infinity], br = [0, 0, -Infinity], tr = [0, 0, -Infinity], bl = [0, 0, Infinity];
    while (head < tail) {
      const p = queue[head++];
      const x = p % w, y = (p / w) | 0;
      size++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touch++;
      if (x + y < tl[2]) tl = [x, y, x + y];
      if (x + y > br[2]) br = [x, y, x + y];
      if (x - y > tr[2]) tr = [x, y, x - y];
      if (x - y < bl[2]) bl = [x, y, x - y];
      if (x > 0 && bin[p - 1] && !labels[p - 1]) { labels[p - 1] = next; queue[tail++] = p - 1; }
      if (x < w - 1 && bin[p + 1] && !labels[p + 1]) { labels[p + 1] = next; queue[tail++] = p + 1; }
      if (y > 0 && bin[p - w] && !labels[p - w]) { labels[p - w] = next; queue[tail++] = p - w; }
      if (y < h - 1 && bin[p + w] && !labels[p + w]) { labels[p + w] = next; queue[tail++] = p + w; }
    }
    if (size < N * 0.06) continue;
    const touchRatio = touch / (2 * (w + h));
    const score = size * (1 - Math.min(1, touchRatio * 3));
    if (!best || score > best.score) best = { score, size, quad: [tl, tr, br, bl].map(([x, y]) => [x + 0.5, y + 0.5]) };
  }
  if (!best || best.score <= 0) return null;

  const q = best.quad;
  const a = area(q);
  // 四角形らしさの確認：領域の面積と四隅で囲んだ面積がほぼ一致すること
  if (!convex(q) || a < N * 0.08 || best.size / a < 0.72 || best.size / a > 1.3) return null;
  return q.map(([x, y]) => [Math.min(src.width, x / s), Math.min(src.height, y / s)]);
}
