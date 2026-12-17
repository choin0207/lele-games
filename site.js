// Public-site chrome and player features: header/footer, anonymous stats,
// recent games, favourites, simple local achievements, game cards.
// Everything personal stays in this browser (localStorage); nothing needs an account.

// ---- anonymous ids (random, stored only in this browser) ----
let device = ls.get('ll-device', '');
if (!device) { device = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); ls.set('ll-device', device) }
const isMobile = matchMedia('(pointer:coarse)').matches || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
const mine = ls.get('ll-mine', { likes: {}, stars: {} });
const SETTINGS = {};

function track(kind, game = '') {
  if (!configured()) return;
  api('/rest/v1/rpc/track', { method: 'POST', body: { p_kind: kind, p_game: game, p_visitor: device, p_device: isMobile ? 'mobile' : 'desktop' } }).catch(() => {});
}

// ---- recent / favourites / achievements ----
const local = {
  recent: () => ls.get('ll-recent', []),
  favs: () => ls.get('ll-favs', []),
  isFav: id => local.favs().includes(id),
  played(id) {
    ls.set('ll-recent', [id, ...local.recent().filter(x => x !== id)].slice(0, 12));
    const seen = new Set(ls.get('ll-seen', [])); seen.add(id); ls.set('ll-seen', [...seen]);
    award('first_play'); if (seen.size >= 5) award('explore5'); if (seen.size >= 10) award('explore10');
  },
  toggleFav(id) {
    const f = local.favs(), on = !f.includes(id);
    ls.set('ll-favs', on ? [id, ...f] : f.filter(x => x !== id));
    if (on) { award('first_fav'); track('fav', id) }
    return on;
  },
};
const BADGES = {
  first_play: ['🚀', '第一次遊玩'], explore5: ['🧭', '探索五款遊戲'], explore10: ['🌌', '探索十款遊戲'],
  first_fav: ['⭐', '第一次收藏'], first_vote: ['🗳️', '第一次參加投票'],
};
function award(k) {
  const got = ls.get('ll-badges', {});
  if (got[k]) return;
  got[k] = Date.now(); ls.set('ll-badges', got);
  toast(`獲得成就 ${BADGES[k][0]} ${BADGES[k][1]}`);
}
function toast(t) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el) }
  el.textContent = t; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---- game helpers ----
const DAY = 864e5;
const isNew = g => g.released_at && Date.now() - new Date(g.released_at) < 14 * DAY;
const isUpdated = g => g.updated_at && Date.now() - new Date(g.updated_at) < 30 * DAY;
const fitsDevice = g => !isMobile || g.devices?.includes('mobile');
function play(g) { local.played(g.id); track('play', g.id) }
function pickRandom(games) {
  const ok = games.filter(fitsDevice);
  const pool = ok.length ? ok : games;
  return pool[Math.floor(Math.random() * pool.length)];
}

function pic(g, cls = 'cv') {
  return thumbUrl(g.thumb)
    ? `<img class="${cls}" src="${esc(thumbUrl(g.thumb))}" style="${cropStyle(g.crop)}" alt="${esc(g.title)} 遊戲畫面" loading="lazy" decoding="async">`
    : `<span class="${cls} noimg" aria-hidden="true">${esc(g.icon || '🎮')}</span>`;
}
function badges(g) {
  return (isNew(g) ? '<span class="bd new">NEW</span>' : '') + (!isNew(g) && isUpdated(g) ? '<span class="bd upd">UPDATE</span>' : '');
}
// 16:9 card used in shelves
function card(g, extra = '') {
  const cats = (g.categories || []).slice(0, 2).map(c => CATS[c]).filter(Boolean).join(' · ');
  return `<a class="card" href="${gamePath(g.id)}">
    <div class="ph">${pic(g)}${badges(g)}</div>
    <div class="cb"><b class="ct">${esc(g.title)}</b>
      <span class="cm">${cats ? esc(cats) : '未分類'}${extra}</span></div></a>`;
}
// square tile used by the "all games" wall
function tile(g) {
  return `<a class="tile${thumbUrl(g.thumb) ? ' pic' : ''}" href="${gamePath(g.id)}">
    ${pic(g, 'tp')}${badges(g)}
    <span class="tt">${esc(g.title)}</span>
    <span class="ts"><span>♥ ${g.likes}</span><span>★ ${g.raters ? (+g.avg_stars).toFixed(1) : '—'}</span><span>▶ ${g.plays ?? 0}</span></span></a>`;
}

// ---- header / footer (same on every public page) ----
function chrome(active) {
  const nav = [['index.html', '首頁', 'home'], ['index.html#all', '全部遊戲', 'all'], ['news.html', '最新消息', 'news'],
    ['news.html#diary', '樂樂的開發日記', 'diary'], ['about.html', '關於樂樂', 'about']];
  const h = document.createElement('header'); h.className = 'top';
  h.innerHTML = `<div class="in">
    <a class="brand" href="index.html"><img src="assets/images/logo.webp" alt="" width="40" height="40"><span><b>樂樂遊戲館</b><small>Lele Games</small></span></a>
    <button class="menu" aria-expanded="false" aria-controls="nav" aria-label="選單">☰</button>
    <nav id="nav" aria-label="主要選單">${nav.map(([u, t, k]) => `<a href="${u}"${k === active ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
      <a href="index.html#search" class="srch" aria-label="搜尋遊戲">🔍 搜尋</a>
      <a href="support.html" class="donate" hidden>💛 支持樂樂</a></nav></div>`;
  document.body.prepend(h);
  const btn = h.querySelector('.menu');
  btn.addEventListener('click', () => { const o = h.classList.toggle('open'); btn.setAttribute('aria-expanded', o) });
  h.querySelector('nav').addEventListener('click', e => { if (e.target.closest('a')) { h.classList.remove('open'); btn.setAttribute('aria-expanded', 'false') } });
  const f = document.createElement('footer'); f.className = 'foot';
  f.innerHTML = `<div class="in"><p>樂樂遊戲館 Lele Games · 小小創意，大大冒險！</p>
    <p>所有遊戲都免費。按讚、評分以每台裝置計算；留言與建議會先經過爸媽審核。</p>
    <p><a href="privacy.html">隱私權說明</a> · <a href="index.html#suggest">聯絡爸媽</a> · <a href="admin.html">管理</a></p></div>`;
  document.body.append(f);
}

async function loadSettings() {
  if (!configured()) return SETTINGS;
  try {
    for (const r of await api('/rest/v1/settings?select=key,value')) SETTINGS[r.key] = r.value;
  } catch {}
  // the support link appears only when the parents switched donations on AND set a payment page
  const on = SETTINGS.enableDonation === true && /^https:\/\//.test(SETTINGS.donationUrl || '');
  document.querySelectorAll('.donate').forEach(a => a.hidden = !on);
  return SETTINGS;
}

function siteStart(active) {
  chrome(active);
  loadSettings();
  track('visit');
}
