// worker/index.js: the world leaderboard for the Tetris game. A Cloudflare Worker + a D1 (SQLite) database.
//   GET  /scores?mode=marathon[&day=2026-12-18]   -> { scores: [{ name, value }, ...] }   top 10, one entry per name
//   POST /score  { mode, name, value, day }        -> { ok: true, rank }
// Scores come from the player's browser, so a determined person can fake one. This is for fun between friends,
// not for prizes. The checks below only keep out silly values, spam and markup in names.

// 'high' = bigger is better (points, survival time). 'low' = smaller is better (sprint / cheese race time in ms).
const MODES = {
  marathon: { best: 'high', max: 50000000 },
  hard: { best: 'high', max: 50000000 },
  ultra: { best: 'high', max: 5000000 },
  daily: { best: 'high', max: 5000000 },
  weekly: { best: 'high', max: 5000000 },
  blitz: { best: 'high', max: 5000000 },
  invisible: { best: 'high', max: 50000000 },
  flip: { best: 'high', max: 50000000 },
  survival: { best: 'high', max: 86400000 },          // ms survived
  sprint: { best: 'low', min: 8000, max: 3600000 },    // ms to clear 40 lines (nobody does it faster than 8 s)
  cheese: { best: 'low', min: 8000, max: 3600000 },
};
import { makeSim, parseReplay, runReplay, verifyModes } from './verify.js';
let simCache = null;
const RATE_LIMIT = { count: 6, seconds: 60 };   // per player (by a hash of the address)

const json = (obj, status, env) => new Response(status === 204 ? null : JSON.stringify(obj), {
  status: status || 200,
  headers: {
    'content-type': 'application/json',
    'access-control-allow-origin': (env && env.ALLOW_ORIGIN) || '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'cache-control': 'no-store',
  },
});

export function cleanName(n) {
  const s = String(n == null ? '' : n).replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 10);
  return s || 'Player';
}
// the daily board is named by date; accept today's date in any time zone (yesterday .. tomorrow, UTC)
export function validDay(day, now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const t = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(t)) return false;
  return Math.abs(t - Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate())) <= 86400000;
}
// the weekly board is named by ISO week, like "2026-W51"; accept this week and its neighbours
export function weekOf(ms) {
  const d = new Date(ms), t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y = t.getUTCFullYear();
  return y + '-W' + String(Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7)).padStart(2, '0');
}
export function validWeek(w, now) {
  return /^\d{4}-W\d{2}$/.test(w) && [-7, 0, 7].some((k) => weekOf(now + k * 86400000) === w);
}
export function checkScore(body, now) {
  if (!body || typeof body !== 'object') return { error: 'bad request' };
  const m = MODES[body.mode];
  if (!Object.prototype.hasOwnProperty.call(MODES, String(body.mode)) || !m) return { error: 'unknown mode' };
  const value = body.value;
  if (!Number.isInteger(value) || value < (m.min || 1) || value > m.max) return { error: 'value out of range' };
  let day = '';
  if (body.mode === 'daily') { day = String(body.day || ''); if (!validDay(day, now)) return { error: 'wrong day' }; }
  if (body.mode === 'weekly') { day = String(body.day || ''); if (!validWeek(day, now)) return { error: 'wrong week' }; }
  return { mode: body.mode, value, day, name: cleanName(body.name), best: m.best };
}
async function hashIp(ip, env) {
  const data = new TextEncoder().encode((env.SALT || 'tetris') + '|' + ip);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const agg = (best) => (best === 'low' ? 'MIN' : 'MAX');

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return json({}, 204, env);
    try {
      if (req.method === 'GET' && url.pathname === '/scores') {
        const mode = url.searchParams.get('mode') || '';
        if (!Object.prototype.hasOwnProperty.call(MODES, mode)) return json({ error: 'unknown mode' }, 400, env);
        const day = mode === 'daily' || mode === 'weekly' ? url.searchParams.get('day') || '' : '';
        if (mode === 'daily' && !validDay(day, Date.now())) return json({ error: 'wrong day' }, 400, env);
        if (mode === 'weekly' && !validWeek(day, Date.now())) return json({ error: 'wrong week' }, 400, env);
        const best = MODES[mode].best;
        const rows = await env.DB.prepare(
          `SELECT name, ${agg(best)}(value) AS value FROM scores WHERE mode = ?1 AND day = ?2 GROUP BY name ORDER BY value ${best === 'low' ? 'ASC' : 'DESC'} LIMIT 10`
        ).bind(mode, day).all();
        return json({ scores: rows.results.map((r) => ({ name: r.name, value: r.value })) }, 200, env);
      }
      if (req.method === 'POST' && url.pathname === '/score') {
        const text = await req.text();
        const verify = env.VERIFY === '1';   // set VERIFY = "1" in wrangler.toml to re-play every score (see README)
        if (text.length > (verify ? 250000 : 1000)) return json({ error: 'too big' }, 413, env);
        let body;
        try { body = JSON.parse(text); } catch (e) { return json({ error: 'bad json' }, 400, env); }
        const now = Date.now();
        const c = checkScore(body, now);
        if (c.error) return json({ error: c.error }, 400, env);
        if (verify && verifyModes.includes(c.mode)) {
          const r = typeof body.replay === 'string' ? parseReplay(body.replay) : null;
          if (!r || r.mode !== c.mode) return json({ error: 'replay needed' }, 400, env);
          simCache = simCache || makeSim();
          if (c.mode === 'daily' && r.s1 !== simCache.seedFromText(c.day)) return json({ error: 'wrong daily seed' }, 400, env);
          if (c.mode === 'weekly' && r.s1 !== simCache.seedFromText('week-' + c.day)) return json({ error: 'wrong weekly seed' }, 400, env);
          const res = runReplay(r, simCache, c.day);
          if (res.error || res.value !== c.value) return json({ error: 'replay does not match the score' }, 400, env);
        }
        const ip = await hashIp(req.headers.get('cf-connecting-ip') || 'unknown', env);
        const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE ip = ?1 AND created > ?2').bind(ip, now - RATE_LIMIT.seconds * 1000).first();
        if (recent && recent.n >= RATE_LIMIT.count) return json({ error: 'slow down' }, 429, env);
        await env.DB.prepare('INSERT INTO scores (mode, day, name, value, ip, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(c.mode, c.day, c.name, c.value, ip, now).run();
        const cmp = c.best === 'low' ? '<' : '>';
        const r = await env.DB.prepare(
          `SELECT COUNT(*) AS n FROM (SELECT name, ${agg(c.best)}(value) AS v FROM scores WHERE mode = ?1 AND day = ?2 GROUP BY name) WHERE v ${cmp} (SELECT ${agg(c.best)}(value) FROM scores WHERE mode = ?1 AND day = ?2 AND name = ?3)`
        ).bind(c.mode, c.day, c.name).first();
        return json({ ok: true, rank: (r ? r.n : 0) + 1 }, 200, env);
      }
      return json({ error: 'not found' }, 404, env);
    } catch (e) {
      return json({ error: 'server error' }, 500, env);
    }
  },
};
