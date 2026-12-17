// Space particle background: drifting stars, near stars linked by faint lines,
// occasional shooting star. Light enough for phones; static when reduced motion is asked.
(() => {
  const cv = document.createElement('canvas');
  cv.id = 'fx'; cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const ctx = cv.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Background picture plus separate galaxy / nebula layers (cut from the same picture),
  // laid out on a 3:2 stage that covers the window like background-size:cover.
  const L = [ // name, left %, top %, width % of the stage, animation class
    ['nebula-tl', 0, 0, 29.95, 'neb a'], ['nebula-r', 72.27, 20.51, 23.44, 'neb b'],
    ['nebula-br', 67.06, 58.59, 32.94, 'neb c'],
    ['galaxy-tr', 83.2, 3.52, 17.97, 'gal a'], ['galaxy-bl', 0.2, 68.36, 23.44, 'gal b'],
  ];
  const bg = new Image();
  bg.onload = () => {
    const sp = document.createElement('div'); sp.id = 'space'; sp.setAttribute('aria-hidden', 'true');
    sp.innerHTML = '<div class="stage"><img class="base" src="' + bg.src + '" alt="">' + L.map(([n, l, t, w, c]) =>
      `<img class="${c}" src="assets/images/${n}.webp" alt="" style="left:${l}%;top:${t}%;width:${w}%">`).join('') + '</div>';
    document.body.prepend(sp);
    document.body.classList.add('has-bg');
  };
  bg.src = 'assets/images/bg-space.jpg?v=2';

  let W = 0, H = 0, dpr = 1, stars = [], shoot = null, mouse = null, raf = 0;
  const LINK = 120;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(160, W * H / 9000));
    stars = Array.from({ length: n }, () => ({
      x: rnd(0, W), y: rnd(0, H), r: rnd(.4, 1.8),
      vx: rnd(-.12, .12), vy: rnd(-.08, .08),
      tw: rnd(0, 6.28), hue: rnd(195, 230),
    }));
    if (still) draw(0);
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    // links between near stars (a "network" look)
    for (let i = 0; i < stars.length; i++) {
      const a = stars[i];
      for (let j = i + 1; j < stars.length; j++) {
        const b = stars[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 < LINK * LINK) {
          ctx.strokeStyle = `rgba(90,160,255,${(1 - Math.sqrt(d2) / LINK) * .22})`;
          ctx.lineWidth = .6;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }
    for (const s of stars) {
      const tw = .55 + .45 * Math.sin(t / 900 + s.tw);
      ctx.fillStyle = `hsla(${s.hue},100%,${75 + 20 * tw}%,${.5 + .5 * tw})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (s.r > 1.4 ? tw + .4 : 1), 0, 6.283); ctx.fill();
    }
    if (shoot) {
      const g = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 14, shoot.y - shoot.vy * 14);
      g.addColorStop(0, `rgba(200,235,255,${shoot.life})`); g.addColorStop(1, 'rgba(200,235,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x - shoot.vx * 14, shoot.y - shoot.vy * 14); ctx.stroke();
    }
  }

  function step(t) {
    for (const s of stars) {
      s.x += s.vx; s.y += s.vy;
      if (mouse) { // stars gently drift away from the pointer
        const dx = s.x - mouse.x, dy = s.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 10000 && d2 > 1) { s.x += dx / Math.sqrt(d2) * .6; s.y += dy / Math.sqrt(d2) * .6 }
      }
      if (s.x < -5) s.x = W + 5; else if (s.x > W + 5) s.x = -5;
      if (s.y < -5) s.y = H + 5; else if (s.y > H + 5) s.y = -5;
    }
    if (!shoot && Math.random() < .004) shoot = { x: rnd(W * .2, W), y: rnd(0, H * .4), vx: rnd(-9, -6), vy: rnd(3, 5), life: 1 };
    if (shoot) { shoot.x += shoot.vx; shoot.y += shoot.vy; shoot.life -= .02; if (shoot.life <= 0) shoot = null }
    draw(t);
    raf = requestAnimationFrame(step);
  }

  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 150) });
  addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY } }, { passive: true });
  addEventListener('pointerleave', () => { mouse = null });
  document.addEventListener('visibilitychange', () => {
    if (still) return;
    if (document.hidden) cancelAnimationFrame(raf); else raf = requestAnimationFrame(step);
  });
  resize();
  if (!still) raf = requestAnimationFrame(step);
})();
