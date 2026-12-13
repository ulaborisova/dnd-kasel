/* Local lightning cursor. Canvas 2D only; no dependencies or click flashes. */
(() => {
  'use strict';
  const canvas = document.querySelector('.cursor-trail');
  if (!canvas) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  let ctx, frame = 0, previous = null, points = [], distance = 0;
  let width = 0, height = 0, lastPaint = 0;
  const life = 220, maxPoints = 62;
  const noise = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const allowed = () => mouse.matches && !reduced.matches && !document.hidden &&
    !document.documentElement.classList.contains('lightbox-open');

  function clear() {
    cancelAnimationFrame(frame); frame = 0; lastPaint = 0;
    points.length = 0; previous = null; distance = 0;
    if (ctx) ctx.clearRect(0, 0, width, height);
  }
  function resize() {
    if (!ctx) return;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    width = innerWidth; height = innerHeight;
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; clear();
  }
  function branch(point, angle, length, seed, depth = 0) {
    const path = [{ x: point.x, y: point.y }];
    const steps = Math.max(3, Math.ceil(length / 9));
    for (let i = 1; i <= steps; i++) {
      const progress = i / steps;
      const offset = (noise(seed + i * 3.7) - .5) * length * .25;
      path.push({ x: point.x + Math.cos(angle) * length * progress - Math.sin(angle) * offset,
        y: point.y + Math.sin(angle) * length * progress + Math.cos(angle) * offset });
    }
    const forks = [];
    if (!depth && length > 28) {
      const index = Math.floor(steps * .55);
      forks.push(branch(path[index], angle + (noise(seed) > .5 ? .65 : -.65), length * .38, seed + 61, 1));
    }
    return { path, forks };
  }
  function trace(path) {
    ctx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
  }
  function draw(now) {
    frame = 0;
    if (!allowed()) { clear(); return; }
    if (lastPaint && now - lastPaint < 15) { frame = requestAnimationFrame(draw); return; }
    lastPaint = now;
    points = points.filter(p => now - p.t < life);
    ctx.clearRect(0, 0, width, height);
    if (points.length < 2) { clear(); return; }
    const first = points[0], last = points[points.length - 1];
    const fade = Math.pow(Math.max(0, 1 - (now - last.t) / life), 1.7);
    // Fixed geometry gives fine lightning kinks without a flashing random redraw.
    const layers = [
      { width: 4.5, blur: 24, color: '147,130,255', alpha: .22 },
      { width: 1.8, blur: 11, color: '193,181,255', alpha: .65 },
      { width: .7, blur: 0, color: '242,235,255', alpha: 1 }
    ];
    for (const layer of layers) {
      const gradient = ctx.createLinearGradient(first.x, first.y, last.x + .01, last.y + .01);
      gradient.addColorStop(0, `rgba(${layer.color},0)`);
      gradient.addColorStop(.28, `rgba(${layer.color},${layer.alpha * .5})`);
      gradient.addColorStop(.7, `rgba(${layer.color},${layer.alpha})`);
      gradient.addColorStop(1, `rgba(${layer.color},${layer.alpha * .55})`);
      ctx.globalAlpha = fade; ctx.strokeStyle = gradient;
      ctx.shadowColor = `rgba(${layer.color},.75)`; ctx.shadowBlur = layer.blur;
      ctx.lineWidth = layer.width; ctx.beginPath(); trace(points); ctx.stroke();
      ctx.lineWidth = layer.width * .55; ctx.globalAlpha = fade * .58;
      ctx.beginPath();
      for (const point of points) if (point.branch) {
        trace(point.branch.path);
        for (const fork of point.branch.forks) trace(fork.path);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  }
  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !allowed()) return;
    if (!ctx) { ctx = canvas.getContext('2d'); if (!ctx) return; resize(); }
    const now = performance.now();
    if (!previous || now - previous.t > life) {
      clear(); previous = { x: event.clientX, y: event.clientY, t: now };
      points.push({ ...previous }); return;
    }
    const dx = event.clientX - previous.x, dy = event.clientY - previous.y;
    const length = Math.hypot(dx, dy);
    if (length < 2) return;
    const steps = Math.min(24, Math.max(1, Math.ceil(length / 7)));
    for (let i = 1; i <= steps; i++) {
      distance += length / steps;
      const bend = (noise(distance * .19) - .5) * 4.67 + Math.sin(distance * .065) * 1.67;
      const point = { x: previous.x + dx * i / steps - dy / length * bend,
        y: previous.y + dy * i / steps + dx / length * bend,
        t: previous.t + (now - previous.t) * i / steps };
      if (noise(distance * .31) > .86) {
        const side = noise(distance * .7) > .5 ? 1 : -1;
        point.branch = branch(point, Math.atan2(dy, dx) + Math.PI + side * (.55 + noise(distance) * .6),
          8 + noise(distance + 9) * 14, distance);
      }
      points.push(point);
    }
    if (points.length > maxPoints) points.splice(0, points.length - maxPoints);
    previous = { x: event.clientX, y: event.clientY, t: now };
    if (!frame) frame = requestAnimationFrame(draw);
  }, { passive: true });
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('blur', clear);
  document.documentElement.addEventListener('pointerleave', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  reduced.addEventListener('change', clear); mouse.addEventListener('change', clear);
  new MutationObserver(() => { if (!allowed()) clear(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
})();
