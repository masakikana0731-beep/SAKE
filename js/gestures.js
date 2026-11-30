// スマホらしい手の動き：左端から右へスワイプで戻る、長押しでメニュー、シートを下へ引いて閉じる

/** 画面の左端から右へなぞったら onBack（指に合わせて画面が少し動く） */
export function swipeBack(el, onBack, { edge = 28, threshold = 90 } = {}) {
  let start = null;
  el.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    start = t.clientX <= edge ? { x: t.clientX, y: t.clientY, dx: 0 } : null;
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (!start) return;
    const t = e.touches[0];
    start.dx = t.clientX - start.x;
    if (Math.abs(t.clientY - start.y) > 60) {
      start = null;
      el.style.transform = '';
      return;
    }
    if (start.dx > 0) el.style.transform = `translateX(${Math.min(start.dx, 160) * 0.6}px)`;
  }, { passive: true });
  el.addEventListener('touchend', () => {
    if (!start) return;
    const ok = start.dx > threshold;
    el.style.transition = 'transform .2s';
    el.style.transform = '';
    setTimeout(() => (el.style.transition = ''), 220);
    start = null;
    if (ok) onBack();
  });
}

/** selector に合う要素を長押ししたら onLong(要素, x, y)。直後の通常のタップは無視する */
export function longPress(container, selector, onLong, { ms = 480 } = {}) {
  let timer = 0, startPt = null, fired = false;
  const cancel = () => {
    clearTimeout(timer);
    startPt = null;
  };
  container.addEventListener('pointerdown', (e) => {
    const target = e.target.closest(selector);
    if (!target || e.button > 0) return;
    fired = false;
    startPt = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => {
      fired = true;
      onLong(target, startPt.x, startPt.y);
    }, ms);
  });
  container.addEventListener('pointermove', (e) => {
    if (startPt && Math.hypot(e.clientX - startPt.x, e.clientY - startPt.y) > 10) cancel();
  });
  container.addEventListener('pointerup', cancel);
  container.addEventListener('pointercancel', cancel);
  container.addEventListener('contextmenu', (e) => {
    if (e.target.closest(selector)) e.preventDefault(); // 長押しで出る OS のメニューを抑える
  });
  // 長押しのあとに来るクリックは捨てる
  container.addEventListener('click', (e) => {
    if (fired) {
      e.stopPropagation();
      e.preventDefault();
      fired = false;
    }
  }, true);
}

/** 下から出るシートを、見出し部分ごと下へ引いて閉じる */
export function dragToClose(box, handle, onClose) {
  let y0 = null, dy = 0;
  handle.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    y0 = e.clientY;
    dy = 0;
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('pointermove', (e) => {
    if (y0 === null) return;
    dy = Math.max(0, e.clientY - y0);
    box.style.transform = `translateY(${dy}px)`;
  });
  const end = () => {
    if (y0 === null) return;
    y0 = null;
    box.style.transition = 'transform .2s';
    box.style.transform = '';
    setTimeout(() => (box.style.transition = ''), 220);
    if (dy > 90) onClose();
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
}
