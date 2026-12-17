// Shared helpers for every page (public pages and admin.html)
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }
};
const CFG = window.SITE_CONFIG || {};
const configured = () => /^https:\/\//.test(CFG.url || '') && !!CFG.key;
const SITE_URL = 'https://choin0207.github.io/lele-games/';

// Minimal Supabase REST client (PostgREST + GoTrue), no library needed.
// raw: { body, headers } sends a binary body (used for cover uploads).
async function api(path, { method = 'GET', body, token, prefer, raw } = {}) {
  const h = { apikey: CFG.key };
  if (!raw) h['Content-Type'] = 'application/json';
  if (token) h.Authorization = 'Bearer ' + token;
  if (prefer) h.Prefer = prefer;
  const r = await fetch(CFG.url.replace(/\/$/, '') + path, {
    method, headers: raw ? { ...h, ...raw.headers } : h,
    body: raw ? raw.body : body === undefined ? undefined : JSON.stringify(body),
  });
  const txt = await r.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null } catch { data = txt }
  if (!r.ok) {
    const e = new Error((data && (data.message || data.msg || data.error_description || data.error)) || ('HTTP ' + r.status));
    e.status = r.status;
    throw e;
  }
  return data;
}

// Accepts https://claude.ai/artifact/<id> and https://claude.ai/code/artifact/<id>
function parseGameUrl(u) {
  const m = String(u).trim().match(/^https:\/\/claude\.ai\/(code\/)?artifact\/([A-Za-z0-9_-]{6,64})/);
  return m ? { id: m[2], url: 'https://claude.ai/' + (m[1] || '') + 'artifact/' + m[2] } : null;
}
const safeUrl = u => /^https:\/\//.test(u || '') ? u : '#';
// game picture: claude.ai preview or any https image the admin linked / uploaded
const thumbUrl = u => /^https:\/\/[^\s"'<>]+$/.test(u || '') ? u : '';
// crop = { x, y: focus point in %, z: zoom 1-4 } -> style for an <img> with object-fit:cover
function cropStyle(c) {
  const n = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d;
  const x = n(c?.x, 0, 100, 50), y = n(c?.y, 0, 100, 50), z = n(c?.z, 1, 4, 1);
  return `object-position:${x}% ${y}%;transform-origin:${x}% ${y}%;transform:scale(${z})`;
}
const fmtTime = t => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const fmtDate = t => t ? new Date(t).toLocaleDateString('zh-TW', { year: 'numeric', month: 'numeric', day: 'numeric' }) : '';

// labels shared by the site and the admin page
const CATS = { action: '動作', adventure: '冒險', puzzle: '益智', shooter: '射擊', racing: '競速', casual: '休閒', two_player: '雙人', other: '其他' };
const DEVS = { mobile: '手機可玩', desktop: '電腦可玩' };
const DIFF = { easy: '簡單', normal: '普通', hard: '困難' };
const POST_CATS = { release: '新遊戲發布', update: '遊戲更新', wip: '開發中的作品', thoughts: '創作心得', idea_adopted: '玩家建議採納', challenge: '趣味挑戰' };
const SUG_CATS = { new_game: '我想玩新的遊戲', bug: '我發現遊戲有問題', gameplay: '我有新的玩法', cheer: '我想鼓勵樂樂', contact: '聯絡爸媽', other: '其他' };
const IDEA_STATUS = { received: '已收到', considering: '考慮中', making: '製作中', done: '已完成' };
const gamePath = id => 'g/' + encodeURIComponent(id) + '/';
