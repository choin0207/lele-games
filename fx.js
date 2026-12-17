// Space background: picture + slowly turning galaxies / softly breathing nebulae (CSS, style.css)
// and a light canvas layer of twinkling stars. Static when the visitor asks for reduced motion,
// paused while the tab is hidden, fewer stars and 30 fps on phones to save battery.
(() => {
  const L = [ // layers cut from the same picture: name, left %, top %, width % of the 3:2 stage, class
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
  };
  bg.src = 'assets/images/bg-space.jpg?v=2';

  const cv = document.createElement('canvas');
  cv.id = 'fx'; cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const ctx = cv.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 700px)').matches;
  let W = 0, H = 0, stars = [], raf = 0, last = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(phone ? 50 : 110, W * H / 12000));
    stars = Array.from({ length: n }, () => ({
      x: rnd(0, W), y: rnd(0, H), r: rnd(.4, 1.5), vy: rnd(.01, .05),
      tw: rnd(0, 6.28), sp: rnd(700, 1600), hue: rnd(195, 225),
    }));
    draw(performance.now());
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    for (const s of stars) {
      const k = .5 + .5 * Math.sin(t / s.sp + s.tw);   // gentle twinkle
      ctx.fillStyle = `hsla(${s.hue},100%,88%,${.25 + .6 * k})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    }
  }

  function step(t) {
    raf = requestAnimationFrame(step);
    if (phone && t - last < 33) return;   // ~30 fps on phones
    last = t;
    for (const s of stars) { s.y -= s.vy; if (s.y < -3) { s.y = H + 3; s.x = rnd(0, W) } }
    draw(t);
  }

  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 150) });
  document.addEventListener('visibilitychange', () => {
    if (still) return;
    cancelAnimationFrame(raf);
    if (!document.hidden) raf = requestAnimationFrame(step);
  });
  resize();
  if (!still) raf = requestAnimationFrame(step);
})();
