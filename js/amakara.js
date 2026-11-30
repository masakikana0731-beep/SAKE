// 甘辛マップ：横軸＝日本酒度（左が甘口・右が辛口）、縦軸＝酸度（上が濃醇・下が淡麗）。
// 区切りの線（日本酒度+2・酸度1.4）は、よく使われる甘辛・濃淡の分け方を参考にした目安。
const X = { min: -10, max: 14, mid: 2 };
const Y = { min: 0.8, max: 2.4, mid: 1.4 };
const W = 340, H = 280, PAD = { l: 34, r: 14, t: 20, b: 34 };

const sx = (v) => PAD.l + ((Math.max(X.min, Math.min(X.max, v)) - X.min) / (X.max - X.min)) * (W - PAD.l - PAD.r);
const sy = (v) => H - PAD.b - ((Math.max(Y.min, Math.min(Y.max, v)) - Y.min) / (Y.max - Y.min)) * (H - PAD.t - PAD.b);

/**
 * points: [{ id, name, smv, acidity, color }]
 * opts: { highlight: id, small: bool, esc }
 */
export function amakaraSvg(points, { highlight = null, small = false, esc = (s) => s } = {}) {
  const x0 = sx(X.mid), y0 = sy(Y.mid);
  const ticksX = [-8, -4, 0, 4, 8, 12];
  const ticksY = [1.0, 1.4, 1.8, 2.2];
  const quad = (x, y, anchor, text) => `<text class="ak-quad" x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`;
  // 名前が重ならないよう、右・左・上・下の順に空いている場所を探して置く（置けなければ名前は出さない）
  const placed = [];
  const free = (b) => placed.every((q) => b.x2 < q.x1 || b.x1 > q.x2 || b.y2 < q.y1 || b.y1 > q.y2)
    && b.x1 >= PAD.l && b.x2 <= W - PAD.r && b.y1 >= PAD.t && b.y2 <= H - PAD.b;
  for (const p of points) placed.push({ x1: sx(p.smv) - 6, x2: sx(p.smv) + 6, y1: sy(p.acidity) - 6, y2: sy(p.acidity) + 6 });
  const order = [...points].sort((a, b) => (b.id === highlight) - (a.id === highlight));
  const labelPos = new Map();
  for (const p of order) {
    if (small && p.id !== highlight) continue;
    const cx = sx(p.smv), cy = sy(p.acidity), w = [...p.name].length * 10.5 + 2, h = 12;
    const tries = [
      { x: cx + 9, y: cy + 4, a: 'start', b: { x1: cx + 8, x2: cx + 8 + w, y1: cy - 6, y2: cy + 6 } },
      { x: cx - 9, y: cy + 4, a: 'end', b: { x1: cx - 8 - w, x2: cx - 8, y1: cy - 6, y2: cy + 6 } },
      { x: cx, y: cy - 10, a: 'middle', b: { x1: cx - w / 2, x2: cx + w / 2, y1: cy - 10 - h, y2: cy - 8 } },
      { x: cx, y: cy + 19, a: 'middle', b: { x1: cx - w / 2, x2: cx + w / 2, y1: cy + 8, y2: cy + 8 + h } },
    ];
    const hit = tries.find((t) => free(t.b));
    if (hit) {
      placed.push(hit.b);
      labelPos.set(p.id, hit);
    }
  }
  const dots = points.map((p) => {
    const on = p.id === highlight;
    const faint = highlight && !on;
    const lp = labelPos.get(p.id);
    return `<g class="ak-dot${on ? ' on' : ''}${faint ? ' faint' : ''}" data-id="${esc(p.id)}" tabindex="${small ? -1 : 0}" role="button" aria-label="${esc(p.name)} 日本酒度${p.smv} 酸度${p.acidity}">
      <circle cx="${sx(p.smv).toFixed(1)}" cy="${sy(p.acidity).toFixed(1)}" r="${on ? 7 : 5.5}" style="fill:${p.color}"/>
      ${lp ? `<text x="${lp.x.toFixed(1)}" y="${lp.y.toFixed(1)}" text-anchor="${lp.a}">${esc(p.name)}</text>` : ''}
    </g>`;
  }).join('');
  return `<svg class="amakara${small ? ' small' : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="甘辛マップ（日本酒度と酸度）">
    <rect class="ak-bg" x="${PAD.l}" y="${PAD.t}" width="${W - PAD.l - PAD.r}" height="${H - PAD.t - PAD.b}" rx="8"/>
    <rect class="ak-q q1" x="${PAD.l}" y="${PAD.t}" width="${x0 - PAD.l}" height="${y0 - PAD.t}"/>
    <rect class="ak-q q4" x="${x0}" y="${y0}" width="${W - PAD.r - x0}" height="${H - PAD.b - y0}"/>
    ${ticksX.map((t) => `<line class="ak-grid" x1="${sx(t)}" x2="${sx(t)}" y1="${PAD.t}" y2="${H - PAD.b}"/><text class="ak-tick" x="${sx(t)}" y="${H - PAD.b + 14}" text-anchor="middle">${t > 0 ? '+' + t : t}</text>`).join('')}
    ${ticksY.map((t) => `<line class="ak-grid" x1="${PAD.l}" x2="${W - PAD.r}" y1="${sy(t)}" y2="${sy(t)}"/><text class="ak-tick" x="${PAD.l - 5}" y="${sy(t) + 3}" text-anchor="end">${t.toFixed(1)}</text>`).join('')}
    <line class="ak-axis" x1="${x0}" x2="${x0}" y1="${PAD.t}" y2="${H - PAD.b}"/>
    <line class="ak-axis" x1="${PAD.l}" x2="${W - PAD.r}" y1="${y0}" y2="${y0}"/>
    ${quad(PAD.l + 8, PAD.t + 16, 'start', '濃醇・甘口')}
    ${quad(W - PAD.r - 8, PAD.t + 16, 'end', '濃醇・辛口')}
    ${quad(PAD.l + 8, H - PAD.b - 8, 'start', '淡麗・甘口')}
    ${quad(W - PAD.r - 8, H - PAD.b - 8, 'end', '淡麗・辛口')}
    <text class="ak-label" x="${(W + PAD.l - PAD.r) / 2}" y="${H - 4}" text-anchor="middle">← 甘口　日本酒度　辛口 →</text>
    <text class="ak-label" x="10" y="${(H - PAD.b + PAD.t) / 2}" text-anchor="middle" transform="rotate(-90 10 ${(H - PAD.b + PAD.t) / 2})">酸度（淡麗 → 濃醇）</text>
    ${dots}
  </svg>`;
}

/** 日本酒度・酸度から、甘辛・濃淡のことば */
export function amakaraWords(smv, acidity) {
  const sweet = smv < X.mid - 3 ? 'やや甘口' : smv < X.mid ? '中口（甘め）' : smv < X.mid + 4 ? '中口（辛め）' : '辛口';
  const body = acidity == null ? '' : acidity >= Y.mid + 0.2 ? '濃醇' : acidity <= Y.mid - 0.2 ? '淡麗' : '中庸';
  return [body, sweet].filter(Boolean).join('・');
}
