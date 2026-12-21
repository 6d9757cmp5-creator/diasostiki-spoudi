/**
 * U1 / R4-02: the home «cardiogram». A simple line, one heartbeat per chapter of the course. The pulse runs from the
 * first beat to the chapter being read, at a steady 70 per minute, and starts again at once, with no pause. Chapters
 * already closed stay soft blue, the rest grey. It stands still only when the device asks for less motion.
 * Drawn the same way as the approved sample («Δείγματα εμφάνισης/teliki-emfanisi.html»).
 */
const gauss = (x, c, w) => Math.exp(-((x - c) ** 2) / (2 * w * w));
// One schematic beat, 0..1 in time.
export const beat = (t) => 0.14 * gauss(t, 0.13, 0.029) - 0.13 * gauss(t, 0.277, 0.008) + 1.12 * gauss(t, 0.3, 0.011) - 0.27 * gauss(t, 0.325, 0.011) + 0.29 * gauss(t, 0.535, 0.055);

const BPM = 70;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-lite');

export function drawTrace(canvas, { done, all }, time) {
  const ratio = globalThis.devicePixelRatio || 1;
  const W = Math.round(canvas.clientWidth * ratio), H = Math.round(canvas.clientHeight * ratio);
  if (!W || !H) return;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const cur = Math.min(done + 1, all);
  const head = still() ? cur : (time * BPM / 60) % cur;
  const style = getComputedStyle(document.documentElement);
  const blue = style.getPropertyValue('--accent').trim() || '#0071e3';
  const grey = style.getPropertyValue('--muted').trim() || '#6e6e73';
  const step = W / all;
  const y = (u) => H * 0.76 - beat(u % 1) * H * 0.6;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.lineJoin = ctx.lineCap = 'round';
  const line = (a, b, color, alpha, width) => {
    ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width * ratio;
    ctx.beginPath(); ctx.moveTo(a * step, y(a));
    for (let u = a; u < b; u += 0.01) ctx.lineTo(u * step, y(u));
    ctx.lineTo(b * step, y(b)); ctx.stroke();
  };
  if (cur < all) line(cur, all, grey, 0.4, 1.4);
  line(0, cur, blue, 0.35, 1.4);
  if (still()) line(0, cur, blue, 1, 2);
  else {
    for (let i = 0; i < 60; i++) {
      const from = head - (i + 1) * 0.05, to = head - i * 0.05, alpha = 1 - i / 60;
      if (to <= 0) line(Math.max(0, from + cur), to + cur, blue, alpha, 2); else line(Math.max(0, from), to, blue, alpha, 2);
    }
  }
  const x = Math.max(3 * ratio, Math.min(head * step, W - 4 * ratio));
  const kick = still() ? 0 : Math.exp(-(((head % 1) - 0.3) ** 2) / 0.004);
  ctx.fillStyle = blue; ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(x, y(head), (2.8 + 1.6 * kick) * ratio, 0, 7); ctx.fill();
}

// Keeps drawing while the canvas is on screen and the page is visible; call again with new numbers to change it.
export function mountTrace(canvas, numbers) {
  let stop = false, last = performance.now(), clock = 0;
  const frame = (now) => {
    if (stop || !canvas.isConnected) return;
    clock += Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (!document.hidden && canvas.offsetParent) drawTrace(canvas, numbers, clock);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return () => { stop = true; };
}
