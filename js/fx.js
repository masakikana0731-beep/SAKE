// 動きの演出と手触り：振動、瓶から徳利に注ぐ画面遷移、落款を押す・桜が舞う・数字のカウントアップ

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 軽い振動（対応端末のみ。iPhone のブラウザは対応していない見込み） */
export function buzz(pattern = 12) {
  try {
    navigator.vibrate?.(pattern);
  } catch {}
}

// 白磁に藍の線の徳利（注がれる側）
const TOKKURI = `<svg viewBox="0 0 120 170" class="fx-tokkuri" aria-hidden="true">
  <defs>
    <clipPath id="fx-tk-clip"><path d="M50 22h20v18c0 10 34 22 34 62 0 34-20 58-44 58S16 136 16 102c0-40 34-52 34-62Z"/></clipPath>
    <linearGradient id="fx-tk-body" x1="0" x2="1">
      <stop offset="0" stop-color="#d9d6cf"/><stop offset=".3" stop-color="#fbfaf6"/><stop offset=".75" stop-color="#ece9e2"/><stop offset="1" stop-color="#c9c5bc"/>
    </linearGradient>
  </defs>
  <path d="M50 22h20v18c0 10 34 22 34 62 0 34-20 58-44 58S16 136 16 102c0-40 34-52 34-62Z" fill="url(#fx-tk-body)"/>
  <g clip-path="url(#fx-tk-clip)"><rect class="fx-tk-sake" x="0" y="170" width="120" height="170" fill="#f1dfa0" opacity=".85"/></g>
  <path d="M46 16h28a3 3 0 0 1 0 6H46a3 3 0 0 1 0-6Z" fill="#f4f2ec"/>
  <path d="M22 96c12 6 64 6 76 0M24 108c12 6 60 6 72 0" stroke="#2f4f86" stroke-width="2.2" fill="none" opacity=".75"/>
  <path d="M50 22h20v18c0 10 34 22 34 62 0 34-20 58-44 58S16 136 16 102c0-40 34-52 34-62Z" fill="none" stroke="#1b1917" stroke-opacity=".25"/>
</svg>`;

/**
 * 一覧の瓶から徳利へ注ぎ、透けて詳細画面へ。
 * fromEl: タップした瓶の要素（.bottle）、bottleHtml: 演出用に描く瓶、onMid: 画面を切り替える関数
 */
export async function pourTransition(fromEl, bottleHtml, onMid, { milky = false } = {}) {
  if (reduced() || !fromEl || !document.body.animate) {
    onMid();
    return;
  }
  const r = fromEl.getBoundingClientRect();
  const vw = innerWidth, vh = innerHeight;
  const ov = document.createElement('div');
  ov.className = 'fx-pour';
  ov.innerHTML = `<div class="fx-veil"></div><div class="fx-bottle">${bottleHtml}</div><div class="fx-stream"></div><div class="fx-tk">${TOKKURI}</div>`;
  document.body.appendChild(ov);
  const veil = ov.querySelector('.fx-veil');
  const bottle = ov.querySelector('.fx-bottle');
  const stream = ov.querySelector('.fx-stream');
  const tk = ov.querySelector('.fx-tk');
  const sakeRect = ov.querySelector('.fx-tk-sake');
  if (milky) sakeRect.setAttribute('fill', '#f6f3ec');

  // 瓶は元の位置・大きさから始める
  Object.assign(bottle.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  // 徳利の位置（画面のやや下）
  const tkW = Math.min(150, vw * 0.36), tkH = tkW * (170 / 120);
  const tkX = vw * 0.34 - tkW / 2, tkY = vh * 0.62 - tkH / 2;
  Object.assign(tk.style, { left: `${tkX}px`, top: `${tkY}px`, width: `${tkW}px`, height: `${tkH}px` });
  // 傾けた瓶の口が徳利の口の上に来るように、瓶の行き先を決める
  const bh = Math.min(vh * 0.3, vw * 0.62, 240);
  const angle = -112; // 度（左へ傾けて注ぐ）
  const rad = (angle * Math.PI) / 180;
  const mouthLocal = { x: 0, y: -bh / 2 }; // 瓶の中心から口まで
  const mouthRot = { x: mouthLocal.x * Math.cos(rad) - mouthLocal.y * Math.sin(rad), y: mouthLocal.x * Math.sin(rad) + mouthLocal.y * Math.cos(rad) };
  const tkMouth = { x: tkX + tkW / 2, y: tkY + tkH * 0.11 };
  const lift = Math.min(150, vh * 0.2);
  const center = { x: tkMouth.x - mouthRot.x, y: tkMouth.y - lift - mouthRot.y };
  const dx = center.x - (r.left + r.width / 2), dy = center.y - (r.top + r.height / 2);
  const scale = bh / r.height;

  let skipped = false;
  const skip = () => { skipped = true; };
  ov.addEventListener('pointerdown', skip, { once: true });

  const anims = [];
  const run = (el, kf, opt) => {
    const a = el.animate(kf, { fill: 'forwards', easing: 'cubic-bezier(.3,.7,.2,1)', ...opt });
    anims.push(a);
    return a.finished.catch(() => {});
  };
  run(veil, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
  run(tk, [{ opacity: 0, transform: 'translateY(30px) scale(.85)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 120 });
  await run(bottle, [
    { transform: 'none' },
    { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(-20deg)`, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(${angle}deg)` },
  ], { duration: 620 });
  if (!skipped) {
    // 口から徳利へ流れ落ちる
    Object.assign(stream.style, { left: `${tkMouth.x - 2}px`, top: `${tkMouth.y - lift}px`, height: `${lift}px` });
    if (milky) stream.style.background = 'linear-gradient(#fbf9f4, #efe9dd)';
    run(stream, [{ transform: 'scaleY(0)', opacity: 1 }, { transform: 'scaleY(1)', opacity: 1 }], { duration: 160, easing: 'ease-in' });
    await run(sakeRect, [{ transform: 'translateY(0)' }, { transform: 'translateY(-118px)' }], { duration: 560, delay: 100, easing: 'ease-out' });
    run(stream, [{ opacity: 1 }, { opacity: 0 }], { duration: 160 });
    run(bottle, [{ opacity: 1 }, { opacity: 0 }], { duration: 220 });
  }
  // 徳利が透けながら詳細画面へ
  onMid();
  await Promise.all([
    run(tk, [{ opacity: 1, transform: 'none', filter: 'blur(0)' }, { opacity: 0, transform: 'scale(1.35)', filter: 'blur(8px)' }], { duration: skipped ? 160 : 420 }),
    run(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: skipped ? 180 : 460 }),
    run(bottle, [{ opacity: 0 }], { duration: 120 }),
  ]);
  ov.remove();
}

/** 保存したときに落款をポンと押す */
export function stampFx(text = '記録') {
  if (reduced()) return;
  const el = document.createElement('div');
  el.className = 'fx-stamp';
  el.innerHTML = `<span>${text}</span>`;
  document.body.appendChild(el);
  el.addEventListener('animationend', () => el.remove(), { once: true });
}

/** お気に入りにしたとき、押した場所から桜の花びらが舞う */
export function petals(x, y, n = 14) {
  if (reduced()) return;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = 'fx-petal';
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.6;
    const dist = 50 + Math.random() * 70;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    document.body.appendChild(p);
    p.animate([
      { transform: 'translate(-50%, -50%) rotate(0) scale(.6)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * dist}px), calc(-50% + ${Math.sin(a) * dist + 60}px)) rotate(${200 + Math.random() * 200}deg) scale(1)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.finally(() => p.remove());
  }
}

/** 数字を 0 から数え上げる（小数点つきの数字にも対応） */
export function countUp(root) {
  if (reduced()) return;
  root.querySelectorAll('[data-count]').forEach((el) => {
    const target = parseFloat(el.dataset.count);
    if (!isFinite(target)) return;
    const dec = (el.dataset.count.split('.')[1] || '').length;
    const t0 = performance.now(), dur = 700;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = (target * (1 - (1 - k) ** 3)).toFixed(dec);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
