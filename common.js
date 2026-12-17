// Shared helpers for index.html and admin.html
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }
};
const CFG = window.SITE_CONFIG || {};
const configured = () => /^https:\/\//.test(CFG.url || '') && !!CFG.key;

// Minimal Supabase REST client (PostgREST + GoTrue), no library needed
async function api(path, { method = 'GET', body, token, prefer } = {}) {
  const h = { apikey: CFG.key, 'Content-Type': 'application/json' };
  if (token) h.Authorization = 'Bearer ' + token;
  if (prefer) h.Prefer = prefer;
  const r = await fetch(CFG.url.replace(/\/$/, '') + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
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
// game picture: claude.ai preview or any https image the admin linked
const thumbUrl = u => /^https:\/\/[^\s"'<>]+$/.test(u || '') ? u : '';
// crop = { x, y: focus point in %, z: zoom 1-4 } -> style for a square <img> with object-fit:cover
function cropStyle(c) {
  const n = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d;
  const x = n(c?.x, 0, 100, 50), y = n(c?.y, 0, 100, 50), z = n(c?.z, 1, 4, 1);
  return `object-position:${x}% ${y}%;transform-origin:${x}% ${y}%;transform:scale(${z})`;
}
const fmtTime = t => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
