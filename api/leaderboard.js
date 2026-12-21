/**
 * Vercel Serverless Function: /api/leaderboard
 * Menyimpan & mengambil Papan Peringkat Digital CyberRoute lintas perangkat siswa.
 * Mendukung Upstash Redis / Vercel KV (via env var) dengan fallback in-memory tanpa dependensi npm.
 */
const LB_KEY = 'cyberroute:leaderboard:v1';

function getRedisConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return { url: url.replace(/\/$/, ''), token };
  return null;
}

async function redisCommand(cfg, args) {
  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(args)
  });
  if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
  const data = await res.json();
  if (data && data.error) throw new Error(data.error);
  return data ? data.result : null;
}

async function redisGet(cfg) {
  let result = await redisCommand(cfg, ['GET', LB_KEY]);
  if (!result) return [];
  try {
    let parsed = typeof result === 'string' ? JSON.parse(result) : result;
    if (typeof parsed === 'string') parsed = JSON.parse(parsed);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

async function redisSet(cfg, list) {
  await redisCommand(cfg, ['SET', LB_KEY, JSON.stringify(list)]);
}

function getMemoryList() {
  if (!Array.isArray(globalThis.__CYBERROUTE_LB__)) {
    globalThis.__CYBERROUTE_LB__ = [];
  }
  return globalThis.__CYBERROUTE_LB__;
}

function sanitizeEntry(body) {
  const name = String(body?.name || '').trim().slice(0, 32);
  if (!name) return null;
  const rank = String(body?.rank || 'Teknisi Magang').trim().slice(0, 40);
  const stars = Math.max(0, Math.min(12, Number(body?.stars) || 0));
  const badges = Math.max(0, Math.min(6, Number(body?.badges) || 0));
  const score = Math.max(0, Math.min(5000, Number(body?.score) || 0));
  return { name, rank, stars, badges, score, updatedAt: Date.now() };
}

function mergeUpsert(list, entry) {
  const next = list.map((item) => ({ ...item }));
  const existing = next.find((item) => String(item.name || '').toLowerCase() === entry.name.toLowerCase());
  if (existing) {
    existing.name = entry.name;
    existing.stars = Math.max(Number(existing.stars) || 0, entry.stars);
    existing.badges = Math.max(Number(existing.badges) || 0, entry.badges);
    if (entry.score >= (Number(existing.score) || 0)) {
      existing.score = entry.score;
      existing.rank = entry.rank;
    }
    existing.updatedAt = Date.now();
  } else {
    next.push(entry);
  }
  next.sort((a, b) => (b.score - a.score) || (b.stars - a.stars));
  return next.slice(0, 30);
}

async function readRequestBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      try { return JSON.parse(req.body); } catch (_) { return {}; }
    }
    return req.body;
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (_) { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const cfg = getRedisConfig();

  if (req.method === 'GET') {
    try {
      const entries = cfg ? await redisGet(cfg) : getMemoryList();
      return res.status(200).json({ ok: true, mode: cfg ? 'cloud' : 'memory', entries });
    } catch (err) {
      return res.status(200).json({
        ok: true,
        mode: 'memory',
        warning: err && err.message ? err.message : 'Redis error',
        entries: getMemoryList()
      });
    }
  }

  if (req.method === 'POST') {
    const body = await readRequestBody(req);

    const entry = sanitizeEntry(body);
    if (!entry) {
      return res.status(400).json({ ok: false, error: 'Nama siswa wajib diisi.' });
    }

    try {
      const current = cfg ? await redisGet(cfg) : getMemoryList();
      const updated = mergeUpsert(current, entry);
      if (cfg) {
        await redisSet(cfg, updated);
      } else {
        globalThis.__CYBERROUTE_LB__ = updated;
      }
      return res.status(200).json({ ok: true, mode: cfg ? 'cloud' : 'memory', entries: updated });
    } catch (err) {
      const updated = mergeUpsert(getMemoryList(), entry);
      globalThis.__CYBERROUTE_LB__ = updated;
      return res.status(200).json({
        ok: true,
        mode: 'memory',
        warning: err && err.message ? err.message : 'Redis error',
        entries: updated
      });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
};
