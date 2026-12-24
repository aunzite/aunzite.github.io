// Page extras: scrolling on to the next page, the gameplay clip, and the map you can look under.
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// Keep scrolling at the bottom of a page to go to the next one, or at the top to go back.
// The pages come from data-next and data-prev on <body>. The Next button fills up as you pull.
{
  const to = document.body.dataset, edge = d => d > 0 ? innerHeight + scrollY >= document.documentElement.scrollHeight - 2 : scrollY <= 0;
  const short = () => document.documentElement.scrollHeight <= innerHeight + 2; // nothing to scroll on this page
  const fill = n => document.body.style.setProperty('--pull', Math.max(0, Math.min(1, n)));
  let push = 0, last = 0, rested = true, gone = false, touch = null, calm = 0;
  const go = d => { const url = d > 0 ? to.next : to.prev; if (url && !gone) { gone = true; if (d > 0) fill(1); location.href = url; } };
  let ready = performance.now() + 700; // so one long scroll can't skip through several pages
  addEventListener('pageshow', () => { gone = false; push = 0; fill(0); last = performance.now(); rested = false; ready = last + 700; });
  addEventListener('wheel', e => {
    if (e.ctrlKey || !e.deltaY) return;
    const now = performance.now(), d = Math.sign(e.deltaY);
    if (now - last > 180) { rested = now > ready && edge(d); push = 0; } // a new scroll has to start at the edge
    last = now;
    if (!rested || !edge(d)) { push = 0; return; }
    if (push * d < 0) push = 0;
    push += e.deltaY * (e.deltaMode ? 30 : 1);
    if (Math.abs(push) > 90) return go(d);
    if (d > 0) { fill(push / 90); clearTimeout(calm); calm = setTimeout(() => gone || fill(0), 220); }
  }, { passive: true });
  addEventListener('touchstart', e => { touch = e.touches.length === 1 ? { y: e.touches[0].clientY, top: edge(-1), end: edge(1) } : null; }, { passive: true });
  addEventListener('touchmove', e => { if (touch && touch.end && to.next) fill((touch.y - e.touches[0].clientY) / 80); }, { passive: true });
  addEventListener('touchend', e => { if (!touch) return; const d = touch.y - e.changedTouches[0].clientY; if (d > 80 && touch.end) go(1); else { fill(0); if (d < -80 && touch.top && short()) go(-1); } }, { passive: true });
  addEventListener('touchcancel', () => fill(0), { passive: true });
  addEventListener('keydown', e => { if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('summary')) return; if (['ArrowDown', 'PageDown'].includes(e.key) && edge(1)) go(1); if (['ArrowUp', 'PageUp'].includes(e.key) && edge(-1)) go(-1); });
}

// Clips play only while you can see them. Their colours are painted small behind them and blurred, like ambient mode.
document.querySelectorAll('.leak video').forEach(v => {
  const fig = v.closest('.leak'), light = fig.querySelector('canvas'), x = light.getContext('2d'), b = fig.querySelector('button');
  let off = still, seen = false, timer = 0;
  const glow = () => { try { x.drawImage(v, 0, 0, light.width, light.height); } catch {} };
  const poster = new Image(); poster.onload = () => x.drawImage(poster, 0, 0, light.width, light.height); poster.src = v.poster;
  const set = () => { clearInterval(timer); if (seen && !off) { v.play().catch(() => {}); timer = setInterval(glow, 120); } else v.pause(); b.textContent = off ? 'Play' : 'Pause'; };
  b.hidden = false; b.onclick = () => { off = !off; set(); };
  new IntersectionObserver(e => { seen = e[0].isIntersecting; set(); }, { rootMargin: '120px' }).observe(v);
});

// The map: a round lens that shows the numbers the picture is made from
document.querySelectorAll('.map').forEach(box => {
  const c = box.querySelector('canvas'), x = c.getContext('2d'), rows = box.dataset.map.split(' '), W = rows[0].length, H = rows.length;
  const ink = { 2: '#e3b877', 9: '#6fb4ff', 8: '#7fae7c' };
  let px = .5, py = .2, tx = px, ty = py, seen = false, held = false, queued = false, last = 0, from = 0;
  const kick = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  function draw(ms) {
    queued = false; const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio), w = Math.round(r.width * d), h = Math.round(r.height * d); if (!w) return;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const dt = Math.min(.05, last ? (ms - last) / 1000 : .016); last = ms;
    if (!held && !still) { from += dt; tx = .5 + .24 * Math.sin(from * .33); ty = .28 - .1 * Math.cos(from * .47); } // wanders until you point at it
    const k = still ? 1 : 1 - Math.exp(-dt * (held ? 12 : 2)); px += (tx - px) * k; py += (ty - py) * k;
    const cx = px * w, cy = py * h, R = Math.max(74 * d, w * .15), cell = Math.max(17 * d, w / W * 1.7);
    x.clearRect(0, 0, w, h); x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fillStyle = '#06080c'; x.fill(); x.clip();
    x.font = `500 ${cell * .74}px "Hanken Grotesk",Arial,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const gx = px * W, gy = py * H, n = Math.ceil(R / cell) + 1;
    for (let j = Math.floor(gy) - n; j <= gy + n; j++) for (let i = Math.floor(gx) - n; i <= gx + n; i++) { const v = rows[j]?.[i]; if (v === undefined) continue; x.fillStyle = ink[v] || (v > '2' ? '#eef3f8' : '#7d9384'); x.fillText(v, cx + (i + .5 - gx) * cell, cy + (j + .5 - gy) * cell); }
    x.restore(); x.lineWidth = 1.5 * d; x.strokeStyle = '#eef3f8'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke();
    if (seen && !still) kick();
  }
  const move = e => { const r = c.getBoundingClientRect(); held = true; tx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); ty = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); kick(); };
  c.addEventListener('pointermove', move); c.addEventListener('pointerdown', move);
  c.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') { held = false; } });
  addEventListener('resize', kick);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; last = 0; if (seen) kick(); }).observe(c); document.fonts?.ready.then(kick);
});
