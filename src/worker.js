/**
 * Duo Space — Cloudflare Worker
 * Handles custom slug publishing (/api/pages), template management (/api/templates),
 * and live view routes (/s/:slug).
 */

const SLUG_REGEX = /^[a-z0-9-]{3,40}$/;
const OWNER_TG_CHAT_ID = '8390366629';
const GRACE_PERIOD_MS = 7 * 24 * 60 * 60 * 1000;

function isForeverFreeTemplate(tplId) {
  const id = String(tplId || '').toLowerCase();
  return id === 'pricelist' || id === 'receipt' || id.startsWith('rnk-');
}

const DEFAULT_SETTINGS = {
  ownerHandle: '@bujajg',
  channelHandle: '@kurapzka',
  channelUrl: 'https://t.me/kurapzka',
  requireJoin: false,
  qrisImage: '',
  donateText: 'Makasih banyak sudah support Duo Space! Scan QRIS di bawah ini ya ✨',
  galleryCategories: ['Bucin', 'Birthday', 'Price List', 'RNK'],
  tgBotToken: '',
};

const D1_CHUNK_SIZE = 1500000;

async function storeGet(env, key) {
  if (env.DUO_DB) {
    try {
      const row = await env.DUO_DB.prepare('SELECT value FROM duo_kv_store WHERE key = ?').bind(key).first();
      if (row && typeof row.value === 'string') {
        if (row.value.startsWith('{"__duoChunked":true')) {
          const meta = JSON.parse(row.value);
          const parts = [];
          for (let i = 0; i < (meta.count || 0); i++) {
            const c = await env.DUO_DB.prepare('SELECT value FROM duo_kv_store WHERE key = ?')
              .bind(`${key}::chunk:${i}`)
              .first();
            if (!c) return null;
            parts.push(c.value);
          }
          return parts.join('');
        }
        return row.value;
      }
    } catch {}
  }
  if (env.DUO_PAGES) {
    try {
      return await env.DUO_PAGES.get(key);
    } catch {}
  }
  return null;
}

async function storePut(env, key, value) {
  if (!env.DUO_DB) {
    if (env.DUO_PAGES) return env.DUO_PAGES.put(key, value);
    throw new Error('Database binding DUO_DB tidak ditemukan.');
  }
  const now = new Date().toISOString();
  const str = String(value);
  await env.DUO_DB.prepare('DELETE FROM duo_kv_store WHERE key LIKE ?').bind(`${key}::chunk:%`).run();
  if (str.length <= D1_CHUNK_SIZE) {
    await env.DUO_DB.prepare(
      'INSERT OR REPLACE INTO duo_kv_store (key, value, updated_at) VALUES (?, ?, ?)'
    )
      .bind(key, str, now)
      .run();
    return;
  }
  const count = Math.ceil(str.length / D1_CHUNK_SIZE);
  const stmts = [
    env.DUO_DB.prepare('INSERT OR REPLACE INTO duo_kv_store (key, value, updated_at) VALUES (?, ?, ?)').bind(
      key,
      JSON.stringify({ __duoChunked: true, count }),
      now
    ),
  ];
  for (let i = 0; i < count; i++) {
    const chunk = str.slice(i * D1_CHUNK_SIZE, (i + 1) * D1_CHUNK_SIZE);
    stmts.push(
      env.DUO_DB.prepare('INSERT OR REPLACE INTO duo_kv_store (key, value, updated_at) VALUES (?, ?, ?)').bind(
        `${key}::chunk:${i}`,
        chunk,
        now
      )
    );
  }
  await env.DUO_DB.batch(stmts);
}

async function storeDelete(env, key) {
  if (env.DUO_DB) {
    await env.DUO_DB.prepare('DELETE FROM duo_kv_store WHERE key = ? OR key LIKE ?')
      .bind(key, `${key}::chunk:%`)
      .run();
  }
  if (env.DUO_PAGES) {
    try {
      await env.DUO_PAGES.delete(key);
    } catch {}
  }
}

async function storeListKeys(env, prefix) {
  const keySet = new Set();
  if (env.DUO_DB) {
    try {
      const res = await env.DUO_DB.prepare(
        "SELECT key FROM duo_kv_store WHERE key LIKE ? AND key NOT LIKE '%::chunk:%'"
      )
        .bind(`${prefix}%`)
        .all();
      for (const row of res.results || []) {
        if (row.key) keySet.add(row.key);
      }
    } catch {}
  }
  if (env.DUO_PAGES) {
    try {
      let cursor = undefined;
      for (let i = 0; i < 5; i++) {
        const listed = await env.DUO_PAGES.list({ prefix, limit: 1000, cursor });
        for (const k of listed.keys || []) keySet.add(k.name);
        if (listed.list_complete || !listed.cursor) break;
        cursor = listed.cursor;
      }
    } catch {}
  }
  return Array.from(keySet);
}

async function getSiteSettings(env) {
  const raw = await storeGet(env, 'site:settings');
  if (!raw) return DEFAULT_SETTINGS;
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function makeWatermarkHtml(settings) {
  const owner = String(settings.ownerHandle || '@bujajg').replace(/</g, '&lt;');
  const ch = String(settings.channelHandle || '').replace(/</g, '&lt;');
  const chUrl = String(settings.channelUrl || 'https://t.me/bujajg').replace(/"/g, '&quot;');
  const ownerClean = owner.replace(/^@/, '');
  return `<div style="position:fixed;bottom:10px;left:12px;z-index:9998;background:rgba(255,255,255,0.9);backdrop-filter:blur(6px);border:1.5px solid #1a1a1a;border-radius:999px;padding:3px 10px;font-family:sans-serif;font-size:10px;font-weight:700;color:#1a1a1a;box-shadow:2px 2px 0 rgba(26,26,26,0.25);display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;max-width:calc(100vw - 24px);">
  <a href="https://bujajg.my.id/" target="_blank" rel="noopener noreferrer" style="color:#1a1a1a;text-decoration:none;">Buat web skrg: <span style="color:#e05286;">bujajg.my.id</span></a>
  <span>•</span>
  <span>by <a href="https://t.me/${ownerClean}" target="_blank" rel="noopener noreferrer" style="color:#e05286;text-decoration:none;">${owner}</a></span>
  ${ch ? `<span>•</span><a href="${chUrl}" target="_blank" rel="noopener noreferrer" style="color:#1a1a1a;text-decoration:none;">${ch}</a>` : ''}
</div>`;
}

const BUILTIN_TEMPLATES = [
  {
    id: 'y2k',
    name: 'Y2K Love Page',
    category: 'Bucin',
    description: 'Pink Nokia phone (Photo & Chat), 10 Flip Cards, Spinning CD, Love Meter & Guestbook.',
    isBuiltin: true,
    coverImage: '',
  },
  {
    id: 'keychain',
    name: 'Our Little Keychain',
    category: 'Bucin',
    description: 'Pastel split-heart acrylic keychain with Snap Together, music box, mood & coupons.',
    isBuiltin: true,
    staticFile: '/templates/keychain.html',
    coverImage: '',
  },
  {
    id: 'zine',
    name: 'Our Cozy Zine',
    category: 'Bucin',
    description: 'Cream grid editorial diary with sticky sidebar, Messenger chat, bucket list & quiz.',
    isBuiltin: true,
    staticFile: '/templates/zine.html',
    coverImage: '',
  },
  {
    id: 'mine',
    name: 'Will You Be Mine? ✦',
    category: 'Bucin',
    description: 'Pink house with peeking cat, scrapbook stickers, dodging NO button & confetti.',
    isBuiltin: true,
    staticFile: '/templates/mine.html',
    coverImage: '',
  },
  {
    id: 'puzzle',
    name: 'Missing Puzzle Zine',
    category: 'Bucin',
    description: 'Interactive 2x2 jigsaw scrapbook zine with soft lo-fi synth CD player & folded letter.',
    isBuiltin: true,
    staticFile: '/templates/puzzle.html',
    coverImage: '',
  },
  {
    id: 'love-tv',
    name: 'Our Love TV (8-Bit)',
    category: 'Bucin',
    description: 'Retro pastel pink 8-bit CRT TV with 4 live channels: Intro, Slideshow, Breaking News, & Love Quiz.',
    isBuiltin: true,
    staticFile: '/templates/love-tv.html',
    coverImage: '',
  },
  {
    id: 'iphone-imessage',
    name: 'iPhone iMessage Simulator',
    category: 'Bucin',
    description: 'Interactive iPhone Lock Screen, Passcode, Lagu Kita, Polaroid Memories, FaceTime & iMessage chat story.',
    isBuiltin: true,
    staticFile: '/templates/iphone-imessage.html',
    coverImage: '',
  },
  {
    id: 'pricelist',
    name: 'Bujajg Price List',
    category: 'Price List',
    description: 'Masonry postage-stamp price list with soap bubbles, category filters, search & click-to-copy.',
    isBuiltin: true,
    staticFile: '/templates/pricelist.html',
    coverImage: '',
  },
  {
    id: 'receipt',
    name: 'Picnic Receipt Price List',
    category: 'Price List',
    description: 'Retro picnic grass & serrated paper receipt price list with soap bubbles & click-to-copy.',
    isBuiltin: true,
    staticFile: '/templates/receipt.html',
    coverImage: '',
  },
  {
    id: 'bday-scrapbook',
    name: 'Birthday Scrapbook Calendar',
    category: 'Birthday',
    description: 'Interactive spiral calendar, blowable birthday cake candles, and scrapbook zine.',
    isBuiltin: true,
    staticFile: '/templates/bday-scrapbook.html',
    coverImage: '',
  },
  {
    id: 'bday-zine',
    name: 'Birthday Film Zine',
    category: 'Birthday',
    description: 'Y2K birthday film strip zine with wish cards, photo gallery, and playful confetti.',
    isBuiltin: true,
    staticFile: '/templates/bday-zine.html',
    coverImage: '',
  },
  {
    id: 'rnk-scrapbook',
    name: 'From. RNK Reviewer Scrapbook',
    category: 'RNK',
    description: 'Cozy Y2K reviewer scrapbook with intro card, rating badges, and editable review notes.',
    isBuiltin: true,
    staticFile: '/templates/rnk-scrapbook.html',
    coverImage: '',
  },
  {
    id: 'rnk-hotpink',
    name: 'RNK Hot Pink Magazine',
    category: 'RNK',
    description: 'Iconic hot pink Y2K reviewer magazine layout with bold typography and product cards.',
    isBuiltin: true,
    staticFile: '/templates/rnk-hotpink.html',
    coverImage: '',
  },
  {
    id: 'rnk-collage',
    name: 'RNK Pastel Collage Y2K',
    category: 'RNK',
    description: 'Pastel pink & sky blue Y2K reviewer collage with stickers, photo frames, and review tags.',
    isBuiltin: true,
    staticFile: '/templates/rnk-collage.html',
    coverImage: '',
  },
];

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    },
  });
}

function notFoundPage(slug) {
  const safeSlug = slug.replace(/[^a-z0-9-]/gi, '');
  return new Response(
    `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Archive Not Found</title>
  <style>
    body {
      margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
      background: #ff3e9d; color: #1a1a1a; font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      text-align: center; padding: 24px;
    }
    .box {
      max-width: 400px; background: #fff5fa; border: 3px solid #1a1a1a;
      box-shadow: 6px 6px 0 #1a1a1a; border-radius: 18px; padding: 32px 24px;
    }
    h1 { font-weight: 800; font-size: 22px; margin: 0 0 8px; }
    p { color: #444; font-size: 14px; margin: 0 0 20px; }
    a {
      display: inline-block; background: #ccff00; color: #1a1a1a; border: 2px solid #1a1a1a;
      box-shadow: 3px 3px 0 #1a1a1a; text-decoration: none;
      padding: 10px 18px; border-radius: 999px; font-size: 13px; font-weight: 700;
    }
  </style>
</head>
<body>
  <div class="box">
    <h1>/s/${safeSlug} not found</h1>
    <p>This archive hasn't been created yet or the link is incorrect.</p>
    <a href="/">Create Your Own</a>
  </div>
</body>
</html>`,
    { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

async function getTemplatesList(env) {
  const raw = await storeGet(env, 'templates:list');
  if (!raw) {
    return BUILTIN_TEMPLATES;
  }
  try {
    const list = JSON.parse(raw);
    for (const b of BUILTIN_TEMPLATES) {
      const existing = list.find((t) => t.id === b.id);
      if (!existing) {
        list.push(b);
      } else if (!existing.category) {
        existing.category = b.category;
      }
    }
    return list;
  } catch {
    return BUILTIN_TEMPLATES;
  }
}

function checkAdminPin(pin, env) {
  const expected = String(env.ADMIN_PIN || '').trim();
  const given = String(pin || '').trim();
  if (!expected || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  }
  return diff === 0;
}

function isSafeExternalUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || '').trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '0.0.0.0' ||
      h === '[::1]' ||
      h.startsWith('127.') ||
      h.startsWith('10.') ||
      h.startsWith('192.168.') ||
      h.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
      h.endsWith('.local') ||
      h.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function checkRateLimit(env, bucketKey, maxHits, windowMs) {
  if (!env.DUO_DB) return { blocked: false };
  try {
    const raw = await storeGet(env, bucketKey);
    const now = Date.now();
    const rec = raw ? JSON.parse(raw) : { count: 0, resetAt: now + windowMs };
    if (now > (rec.resetAt || 0)) {
      return { blocked: false, count: 0, resetAt: now + windowMs };
    }
    return { blocked: rec.count >= maxHits, count: rec.count, resetAt: rec.resetAt };
  } catch {
    return { blocked: false };
  }
}

async function bumpRateLimit(env, bucketKey, windowMs) {
  if (!env.DUO_DB) return;
  try {
    const now = Date.now();
    const raw = await storeGet(env, bucketKey);
    let rec = raw ? JSON.parse(raw) : { count: 0, resetAt: now + windowMs };
    if (now > (rec.resetAt || 0)) rec = { count: 0, resetAt: now + windowMs };
    rec.count = (rec.count || 0) + 1;
    await storePut(env, bucketKey, JSON.stringify(rec));
  } catch {}
}

async function verifyAdminWithLimit(request, env, pin) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const key = `rl:adm:${ip}`;
  const rl = await checkRateLimit(env, key, 5, 15 * 60 * 1000);
  if (rl.blocked) return { ok: false, locked: true };
  if (!checkAdminPin(pin, env)) {
    await bumpRateLimit(env, key, 15 * 60 * 1000);
    return { ok: false, locked: false };
  }
  return { ok: true, locked: false };
}

async function hmacSignText(secret, text) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(String(secret || 'duo-fallback-key')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(text));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function createHumanChallenge(env) {
  const a = 2 + Math.floor(Math.random() * 8);
  const b = 1 + Math.floor(Math.random() * 9);
  const exp = Date.now() + 5 * 60 * 1000;
  const nonce = crypto.randomUUID().slice(0, 8);
  const answer = String(a + b);
  const secret = env.TURNSTILE_SECRET || env.ADMIN_PIN || 'duo-human-key';
  const sig = await hmacSignText(secret, `${nonce}:${exp}:${answer}`);
  return {
    question: `${a} + ${b} = ?`,
    token: `${nonce}.${exp}.${sig}`,
  };
}

async function verifyHumanChallenge(env, token, answer) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) return false;
    const [nonce, expStr, sig] = parts;
    const exp = Number(expStr);
    if (!exp || Date.now() > exp) return false;
    const cleanAns = String(answer || '').trim();
    if (!cleanAns) return false;
    const secret = env.TURNSTILE_SECRET || env.ADMIN_PIN || 'duo-human-key';
    const expectedSig = await hmacSignText(secret, `${nonce}:${expStr}:${cleanAns}`);
    if (sig.length !== expectedSig.length) return false;
    let diff = 0;
    for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
    if (diff !== 0) return false;
    const usedKey = `used_nonce:${nonce}`;
    if (await storeGet(env, usedKey)) return false;
    await storePut(env, usedKey, String(exp));
    return true;
  } catch {
    return false;
  }
}

async function requireAdmin(request, env, pin) {
  const chk = await verifyAdminWithLimit(request, env, pin);
  if (chk.locked) {
    return jsonResponse({ error: 'Terlalu banyak percobaan salah. Coba lagi 15 menit lagi.' }, 429);
  }
  if (!chk.ok) {
    return jsonResponse({ error: 'Password salah.' }, 401);
  }
  return null;
}

async function verifyTelegramInitData(initData, botToken) {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) return null;
    params.delete('hash');
    const entries = Array.from(params.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join('\n');
    const enc = new TextEncoder();
    const secretKey = await crypto.subtle.importKey(
      'raw',
      enc.encode('WebAppData'),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const secret = await crypto.subtle.sign('HMAC', secretKey, enc.encode(botToken));
    const checkKey = await crypto.subtle.importKey(
      'raw',
      secret,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const sig = await crypto.subtle.sign('HMAC', checkKey, enc.encode(dataCheckString));
    const hex = Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    if (hex !== hash) return null;
    const userJson = params.get('user');
    return userJson ? JSON.parse(userJson) : null;
  } catch {
    return null;
  }
}

function escTgHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function tgApi(botToken, method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
  });
  return res.json();
}

async function checkChannelMember(botToken, channelHandle, userId) {
  const ch = String(channelHandle || '@kurapzka').trim();
  const chatId = ch.startsWith('@') || ch.startsWith('-100') ? ch : `@${ch}`;
  const data = await tgApi(botToken, 'getChatMember', { chat_id: chatId, user_id: userId });
  const status = data?.result?.status || '';
  return {
    ok: Boolean(data.ok),
    joined: ['member', 'administrator', 'creator'].includes(status),
    chatId,
  };
}

async function recordBotUser(env, tgUser) {
  if (!tgUser || !tgUser.id) return { isNew: false, totalUsers: 0 };
  const raw = await storeGet(env, 'tg:users');
  let list = [];
  try {
    list = raw ? JSON.parse(raw) : [];
  } catch {}
  if (!Array.isArray(list)) list = [];
  const idx = list.findIndex((u) => String(u.id) === String(tgUser.id));
  const isNew = idx === -1;
  const entry = {
    id: tgUser.id,
    username: tgUser.username || '',
    firstName: tgUser.first_name || '',
    lastSeen: new Date().toISOString(),
  };
  if (!isNew) list[idx] = { ...list[idx], ...entry };
  else list.unshift(entry);
  await storePut(env, 'tg:users', JSON.stringify(list));
  return { isNew, totalUsers: list.length };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/mini' || pathname === '/mini/') {
      return env.ASSETS.fetch(new URL('/mini.html', url.origin));
    }

    // 0. Telegram Bot Webhook (/api/tg/webhook)
    if (pathname === '/api/tg/webhook' && request.method === 'POST') {
      try {
        const update = await request.json();
        const settings = await getSiteSettings(env);
        const botToken = String(settings.tgBotToken || '').trim();
        if (!botToken) return jsonResponse({ ok: true });

        const chHandle = settings.channelHandle || '@kurapzka';
        const chUrl = (settings.channelUrl || `https://t.me/${chHandle.replace(/^@/, '')}`).startsWith('http')
          ? (settings.channelUrl || `https://t.me/${chHandle.replace(/^@/, '')}`)
          : `https://t.me/${(settings.channelUrl || chHandle).replace(/^@/, '')}`;
        const ownerHandle = settings.ownerHandle || '@bujajg';
        const ownerClean = ownerHandle.replace(/^@/, '');
        const miniUrl = `https://${url.host}/mini`;

        const sendJoinGate = async (chatId, firstName) => {
          const text =
            `Hai ${escTgHtml(firstName || 'kak')}! 👋✨\n\n` +
            `Sebelum pakai bot &amp; web builder gratis di <b>bujajg.my.id</b>, wajib join channel <b>${escTgHtml(chHandle)}</b> dulu ya!\n\n` +
            `1️⃣ Klik tombol <b>Join Channel</b> di bawah\n` +
            `2️⃣ Setelah join, klik <b>Saya Sudah Join</b>`;
          await tgApi(botToken, 'sendMessage', {
            chat_id: chatId,
            text,
            parse_mode: 'HTML',
            reply_markup: {
              inline_keyboard: [
                [{ text: `📢 1. Join Channel ${chHandle}`, url: chUrl }],
                [{ text: '✅ 2. Saya Sudah Join (Cek)', callback_data: 'check_join' }],
              ],
            },
          });
        };

        const sendMainMenu = async (chatId, firstName, totalUsersCount = null) => {
          const ownerExtra =
            String(chatId) === OWNER_TG_CHAT_ID && totalUsersCount !== null
              ? `\n\n👑 <b>Mode Owner:</b> Total pengguna bot saat ini <b>${totalUsersCount}</b> orang (kirim /stats untuk cek kapan saja).`
              : '';
          const text =
            `Yeay selamat datang, ${escTgHtml(firstName || 'kak')}! 🎉💖\n\n` +
            `Kamu sudah terverifikasi join <b>${escTgHtml(chHandle)}</b>.\n` +
            `Pilih menu di bawah untuk mulai bikin web bucin, birthday, price list, atau RNK gratis!` +
            ownerExtra;
          await tgApi(botToken, 'sendMessage', {
            chat_id: chatId,
            text,
            parse_mode: 'HTML',
            reply_markup: {
              inline_keyboard: [
                [{ text: '🌐 Buat Web Sekarang (Mini App)', web_app: { url: miniUrl } }],
                [
                  { text: '💎 Hapus WM 2K / Custom', callback_data: 'info_vip' },
                  { text: `👤 Owner ${ownerHandle}`, url: `https://t.me/${ownerClean}` },
                ],
                [{ text: `📢 Channel ${chHandle}`, url: chUrl }],
              ],
            },
          });
        };

        if (update.message) {
          const msg = update.message;
          const chatId = msg.chat?.id;
          const user = msg.from;
          const msgText = String(msg.text || '').trim();
          const recInfo = user ? await recordBotUser(env, user) : { isNew: false, totalUsers: 0 };

          if (String(chatId) === OWNER_TG_CHAT_ID && (msgText === '/stats' || msgText === '/users')) {
            await tgApi(botToken, 'sendMessage', {
              chat_id: OWNER_TG_CHAT_ID,
              text: `📊 <b>Statistik Bot</b>\n\nTotal pengguna bot saat ini: <b>${recInfo.totalUsers}</b> orang.`,
              parse_mode: 'HTML',
            });
            return jsonResponse({ ok: true });
          }

          if (String(chatId) === OWNER_TG_CHAT_ID && msgText.startsWith('/broadcast')) {
            const bcText = msgText.replace(/^\/broadcast(?:@\S+)?\s*/i, '').trim();
            const replyMsgId = msg.reply_to_message?.message_id;
            if (!bcText && !replyMsgId) {
              await tgApi(botToken, 'sendMessage', {
                chat_id: OWNER_TG_CHAT_ID,
                text:
                  `📢 <b>Cara Broadcast Lewat Bot:</b>\n\n` +
                  `1️⃣ Ketik: <code>/broadcast Pesan kamu di sini</code>\n` +
                  `2️⃣ Atau <b>Reply</b> pesan/foto apa saja lalu ketik <code>/broadcast</code>`,
                parse_mode: 'HTML',
              });
              return jsonResponse({ ok: true });
            }
            const rawUsers = await storeGet(env, 'tg:users');
            const users = rawUsers ? JSON.parse(rawUsers) : [];
            let sent = 0;
            let failed = 0;
            for (const u of (Array.isArray(users) ? users.slice(0, 45) : [])) {
              try {
                const r = replyMsgId
                  ? await tgApi(botToken, 'copyMessage', {
                      chat_id: u.id,
                      from_chat_id: OWNER_TG_CHAT_ID,
                      message_id: replyMsgId,
                    })
                  : await tgApi(botToken, 'sendMessage', { chat_id: u.id, text: bcText });
                if (r.ok) sent++;
                else failed++;
              } catch {
                failed++;
              }
            }
            const extra =
              Array.isArray(users) && users.length > 45
                ? `\n<i>(User > 45: gunakan tab 🤖 Bot &amp; Broadcast di web Admin untuk kirim ke semua ${users.length} user.)</i>`
                : '';
            await tgApi(botToken, 'sendMessage', {
              chat_id: OWNER_TG_CHAT_ID,
              text: `✅ <b>Broadcast Selesai!</b>\nTerkirim: <b>${sent}</b>\nGagal: <b>${failed}</b>${extra}`,
              parse_mode: 'HTML',
            });
            return jsonResponse({ ok: true });
          }

          if (user && (msgText.startsWith('/start') || recInfo.isNew) && String(user.id) !== OWNER_TG_CHAT_ID) {
            const uname = user.username ? `@${user.username}` : '-';
            const notif =
              `🔔 <b>${recInfo.isNew ? 'Pengguna Baru Start Bot!' : 'User Start Bot'}</b>\n\n` +
              `👤 Nama: ${escTgHtml(user.first_name || '-')}\n` +
              `🔗 Username: ${escTgHtml(uname)}\n` +
              `🆔 ID: <code>${user.id}</code>\n\n` +
              `👥 Total pengguna bot sekarang: <b>${recInfo.totalUsers}</b> orang`;
            await tgApi(botToken, 'sendMessage', {
              chat_id: OWNER_TG_CHAT_ID,
              text: notif,
              parse_mode: 'HTML',
            }).catch(() => {});
          }

          if (chatId && user) {
            const check = await checkChannelMember(botToken, chHandle, user.id);
            if ((!check.ok || !check.joined) && String(user.id) !== OWNER_TG_CHAT_ID) {
              await sendJoinGate(chatId, user.first_name);
            } else {
              await sendMainMenu(chatId, user.first_name, recInfo.totalUsers);
            }
          }
        } else if (update.callback_query) {
          const cq = update.callback_query;
          const chatId = cq.message?.chat?.id;
          const user = cq.from;
          const data = cq.data || '';
          if (user) await recordBotUser(env, user);

          if (data === 'check_join' && chatId && user) {
            const check = await checkChannelMember(botToken, chHandle, user.id);
            if (check.ok && !check.joined) {
              await tgApi(botToken, 'answerCallbackQuery', {
                callback_query_id: cq.id,
                text: `Kamu belum join ${chHandle}! Klik Join Channel dulu ya.`,
                show_alert: true,
              });
            } else {
              await tgApi(botToken, 'answerCallbackQuery', {
                callback_query_id: cq.id,
                text: 'Terverifikasi! Selamat datang ✨',
              });
              await sendMainMenu(chatId, user.first_name);
            }
          } else if (data === 'info_vip' && chatId) {
            await tgApi(botToken, 'answerCallbackQuery', { callback_query_id: cq.id });
            await tgApi(botToken, 'sendMessage', {
              chat_id: chatId,
              text:
                `💎 *Paket VIP & Custom Website*\n\n` +
                `• *Hapus Watermark (1 Link):* Rp 2.000\n` +
                `• *Perpanjang (PPJ) Non-RNK/PL:* Rp 5.000 / bulan\n` +
                `• *Custom Tema / Web Request:* Rp 5.000 – Rp 20.000\n\n` +
                `Chat ${ownerHandle} untuk konfirmasi ya ✨`,
              parse_mode: 'Markdown',
              reply_markup: {
                inline_keyboard: [[{ text: `Chat ${ownerHandle} ↗`, url: `https://t.me/${ownerClean}` }]],
              },
            });
          }
        }

        return jsonResponse({ ok: true });
      } catch {
        return jsonResponse({ ok: true });
      }
    }

    // 0b. Admin: Setup & connect Telegram Bot Webhook
    if (pathname === '/api/admin/bot/setup' && request.method === 'POST') {
      try {
        const body = await request.json();
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;
        const cur = await getSiteSettings(env);
        const botToken = String(body.tgBotToken || cur.tgBotToken || '').trim();
        if (!botToken) {
          return jsonResponse({ error: 'Masukkan Bot Token dari @BotFather terlebih dahulu.' }, 400);
        }
        const me = await tgApi(botToken, 'getMe', {});
        if (!me.ok || !me.result) {
          return jsonResponse({ error: `Bot Token tidak valid: ${me.description || 'Error'}` }, 400);
        }
        const webhookUrl = `https://${url.host}/api/tg/webhook`;
        const wh = await tgApi(botToken, 'setWebhook', {
          url: webhookUrl,
          allowed_updates: ['message', 'callback_query'],
        });
        if (!wh.ok) {
          return jsonResponse({ error: `Gagal set webhook: ${wh.description || 'Error'}` }, 400);
        }
        await storePut(env, 'site:settings', JSON.stringify({ ...cur, tgBotToken: botToken }));
        return jsonResponse({
          ok: true,
          botUsername: me.result.username,
          webhookUrl,
        });
      } catch {
        return jsonResponse({ error: 'Gagal menyambungkan bot.' }, 500);
      }
    }

    // 0c. Admin: Bot users stats
    if (pathname === '/api/admin/bot/stats' && request.method === 'POST') {
      try {
        const body = await request.json();
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;
        const raw = await storeGet(env, 'tg:users');
        const users = raw ? JSON.parse(raw) : [];
        return jsonResponse({ ok: true, totalUsers: Array.isArray(users) ? users.length : 0 });
      } catch {
        return jsonResponse({ ok: false, totalUsers: 0 }, 400);
      }
    }

    // 0d. Admin: Broadcast message to Telegram Bot users (batched)
    if (pathname === '/api/admin/bot/broadcast' && request.method === 'POST') {
      try {
        const body = await request.json();
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;
        const message = String(body.message || '').trim();
        if (!message) {
          return jsonResponse({ error: 'Pesan broadcast tidak boleh kosong.' }, 400);
        }
        const settings = await getSiteSettings(env);
        const botToken = String(settings.tgBotToken || '').trim();
        if (!botToken) {
          return jsonResponse({ error: 'Bot Token belum diset! Aktifkan bot dulu.' }, 400);
        }
        const raw = await storeGet(env, 'tg:users');
        const users = raw ? JSON.parse(raw) : [];
        const offset = Math.max(0, parseInt(body.offset || '0', 10));
        const limit = Math.min(25, Math.max(1, parseInt(body.limit || '25', 10)));
        const slice = Array.isArray(users) ? users.slice(offset, offset + limit) : [];

        const btnText = String(body.buttonText || '').trim();
        const btnUrl = String(body.buttonUrl || '').trim();
        const replyMarkup =
          btnText && /^https?:\/\//i.test(btnUrl)
            ? { inline_keyboard: [[{ text: btnText, url: btnUrl }]] }
            : undefined;

        let sent = 0;
        let failed = 0;
        for (const u of slice) {
          try {
            const payload = { chat_id: u.id, text: message };
            if (replyMarkup) payload.reply_markup = replyMarkup;
            const r = await tgApi(botToken, 'sendMessage', payload);
            if (r.ok) sent++;
            else failed++;
          } catch {
            failed++;
          }
        }
        const nextOffset = offset + slice.length;
        return jsonResponse({
          ok: true,
          sent,
          failed,
          total: Array.isArray(users) ? users.length : 0,
          nextOffset,
          done: nextOffset >= (Array.isArray(users) ? users.length : 0),
        });
      } catch {
        return jsonResponse({ error: 'Gagal mengirim broadcast.' }, 500);
      }
    }

    // 0e. Instant Built-in Anti-Robot Challenge (zero external scripts)
    if (pathname === '/api/human/challenge' && request.method === 'GET') {
      const ch = await createHumanChallenge(env);
      return jsonResponse({ ok: true, ...ch });
    }

    // 1. Admin: Verify PIN before unlocking Admin UI (with built-in anti-robot + brute-force lockout)
    if (pathname === '/api/admin/verify' && request.method === 'POST') {
      try {
        const body = await request.json();
        const humanOk = await verifyHumanChallenge(env, body.humanToken, body.humanAnswer);
        if (!humanOk) {
          return jsonResponse({ error: 'Jawaban anti-robot salah atau kadaluarsa. Coba hitung ulang ya.' }, 403);
        }
        const chk = await verifyAdminWithLimit(request, env, body.pin);
        if (chk.locked) {
          return jsonResponse({ error: 'Terlalu banyak percobaan salah. Coba lagi 15 menit lagi.' }, 429);
        }
        if (!chk.ok) {
          return jsonResponse({ error: 'Password salah.' }, 401);
        }
        return jsonResponse({ ok: true });
      } catch {
        return jsonResponse({ error: 'Invalid request.' }, 400);
      }
    }

    // 1b. Site & Watermark Settings (lightweight: never inline multi-MB base64 QRIS)
    if (pathname === '/api/settings' && request.method === 'GET') {
      const settings = await getSiteSettings(env);
      const { tgBotToken, qrisImage, ...publicSettings } = settings;
      return jsonResponse({
        settings: {
          ...publicSettings,
          qrisImage: qrisImage ? '/api/qris' : '',
          hasBotToken: Boolean(tgBotToken),
        },
      });
    }

    if (pathname === '/api/qris' && request.method === 'GET') {
      const settings = await getSiteSettings(env);
      const q = String(settings.qrisImage || '').trim();
      if (!q) return new Response('QRIS not set', { status: 404 });
      if (q.startsWith('data:image/')) {
        const m = q.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (m) {
          const bin = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
          return new Response(bin, {
            status: 200,
            headers: { 'Content-Type': m[1], 'Cache-Control': 'public, max-age=300' },
          });
        }
      }
      return Response.redirect(q, 302);
    }

    if (pathname === '/api/settings' && request.method === 'POST') {
      try {
        const body = await request.json();
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;
        const cur = await getSiteSettings(env);
        let nextBotToken = cur.tgBotToken || '';
        if (body.clearBotToken) nextBotToken = '';
        else if (body.tgBotToken && String(body.tgBotToken).trim()) nextBotToken = String(body.tgBotToken).trim();
        const incomingQris = body.qrisImage !== undefined ? String(body.qrisImage || '').trim() : cur.qrisImage;
        const nextQris = incomingQris === '/api/qris' ? cur.qrisImage : incomingQris;
        const next = {
          ownerHandle: body.ownerHandle !== undefined ? (String(body.ownerHandle || '@bujajg').trim() || '@bujajg') : cur.ownerHandle,
          channelHandle: body.channelHandle !== undefined ? String(body.channelHandle || '').trim() : cur.channelHandle,
          channelUrl: body.channelUrl !== undefined ? String(body.channelUrl || 'https://t.me/kurapzka').trim() : cur.channelUrl,
          requireJoin: body.requireJoin !== undefined ? Boolean(body.requireJoin) : cur.requireJoin,
          qrisImage: nextQris,
          donateText: body.donateText !== undefined ? String(body.donateText || DEFAULT_SETTINGS.donateText).trim() : cur.donateText,
          galleryCategories: Array.isArray(body.galleryCategories)
            ? body.galleryCategories.map((c) => String(c || '').trim()).filter(Boolean)
            : (cur.galleryCategories || DEFAULT_SETTINGS.galleryCategories),
          tgBotToken: nextBotToken,
        };
        await storePut(env, 'site:settings', JSON.stringify(next));
        const { tgBotToken: _hidden, qrisImage: savedQris, ...publicNext } = next;
        return jsonResponse({
          ok: true,
          settings: { ...publicNext, qrisImage: savedQris ? '/api/qris' : '', hasBotToken: Boolean(nextBotToken) },
        });
      } catch {
        return jsonResponse({ error: 'Invalid settings payload.' }, 400);
      }
    }

    // 1b-bis. Telegram Mini App: Verify user joined required channel
    if (pathname === '/api/mini/verify' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const initData = String(body.initData || '').trim();
        const settings = await getSiteSettings(env);
        const botToken = String(settings.tgBotToken || env.BOT_TOKEN || '').trim();
        const ch = String(settings.channelHandle || '@kurapzka').trim();
        const chatId = ch.startsWith('@') || ch.startsWith('-100') ? ch : `@${ch}`;

        if (!botToken) {
          return jsonResponse({ ok: true, joined: true, mode: 'fallback' });
        }
        if (!initData) {
          return jsonResponse({ ok: false, joined: false, message: 'Buka lewat Telegram Mini App untuk verifikasi otomatis.' }, 400);
        }
        const tgUser = await verifyTelegramInitData(initData, botToken);
        if (!tgUser || !tgUser.id) {
          return jsonResponse({ ok: false, joined: false, message: 'Sesi Telegram tidak valid.' }, 401);
        }
        const tgRes = await fetch(
          `https://api.telegram.org/bot${botToken}/getChatMember?chat_id=${encodeURIComponent(chatId)}&user_id=${encodeURIComponent(tgUser.id)}`
        );
        const tgData = await tgRes.json();
        const status = tgData?.result?.status || '';
        const joined = ['member', 'administrator', 'creator'].includes(status);
        if (!tgData.ok) {
          return jsonResponse({
            ok: false,
            joined: false,
            message: `Bot belum jadi Admin di channel ${chatId} atau token tidak valid.`,
          }, 400);
        }
        return jsonResponse({
          ok: true,
          joined,
          mode: 'telegram',
          message: joined ? 'Terverifikasi!' : `Kamu belum join channel ${chatId}! Join dulu lalu klik lagi.`,
        });
      } catch {
        return jsonResponse({ ok: false, joined: false, message: 'Gagal memverifikasi keanggotaan.' }, 500);
      }
    }

    // 1c-bis. Track website visitors & online presence (throttled to preserve KV daily write quota)
    if (pathname === '/api/ping' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const sid = String(body.sid || '').trim().slice(0, 48);
        const isNew = Boolean(body.isNew);
        const raw = await storeGet(env, 'stats:visitors');
        const stats = raw ? JSON.parse(raw) : { total: 0, sessions: {}, lastSavedAt: 0 };
        const now = Date.now();
        const pruned = {};
        for (const [k, ts] of Object.entries(stats.sessions || {})) {
          if (now - ts < 360000) pruned[k] = ts;
        }
        if (sid) pruned[sid] = now;
        if (isNew) stats.total = (stats.total || 0) + 1;
        const shouldWrite = isNew || now - (stats.lastSavedAt || 0) >= 300000;
        if (shouldWrite) {
          try {
            await storePut(env, 
              'stats:visitors',
              JSON.stringify({ total: stats.total || 0, sessions: pruned, lastSavedAt: now })
            );
          } catch {}
        }
        return jsonResponse({ ok: true, online: Object.keys(pruned).length, total: stats.total || 0 });
      } catch {
        return jsonResponse({ ok: false }, 400);
      }
    }

    // 1c. Track template Create event
    if (pathname === '/api/track-create' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const templateId = String(body.templateId || 'y2k').trim();
        const templateName = String(body.templateName || templateId).trim();
        const rawLog = await storeGet(env, 'creations:log');
        const log = rawLog ? JSON.parse(rawLog) : [];
        log.unshift({
          templateId,
          templateName,
          createdAt: new Date().toISOString(),
        });
        if (log.length > 200) log.length = 200;
        await storePut(env, 'creations:log', JSON.stringify(log));
        return jsonResponse({ ok: true });
      } catch {
        return jsonResponse({ ok: false }, 400);
      }
    }

    // 1d. Admin: Monitor all created & published pages (single-query fast path)
    if (pathname === '/api/admin/stats' && request.method === 'POST') {
      try {
        const body = await request.json();
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;

        const [d1RowsRes, rawLog, rawVis, rawFb, storageRow] = await Promise.all([
          env.DUO_DB
            ? env.DUO_DB.prepare(
                `SELECT
                  key,
                  json_extract(value, '$.__duoChunked') AS isChunked,
                  json_extract(value, '$.slug') AS slug,
                  json_extract(value, '$.config.customTemplateId') AS customTemplateId,
                  json_extract(value, '$.config.theme') AS theme,
                  json_extract(value, '$.config.profile.p2Name') AS p2Name,
                  json_extract(value, '$.config.profile.dateLabel') AS dateLabel,
                  json_extract(value, '$.archived') AS archived,
                  json_extract(value, '$.noWm') AS noWm,
                  json_extract(value, '$.lifetime') AS lifetime,
                  json_extract(value, '$.expiresAt') AS expiresAt,
                  json_extract(value, '$.updatedAt') AS updatedAt
                FROM duo_kv_store
                WHERE key LIKE 'page:%' AND key NOT LIKE '%::chunk:%'`
              ).all()
            : Promise.resolve({ results: [] }),
          storeGet(env, 'creations:log'),
          storeGet(env, 'stats:visitors'),
          storeGet(env, 'site:feedback'),
          env.DUO_DB
            ? env.DUO_DB.prepare('SELECT COALESCE(SUM(LENGTH(value)), 0) AS totalBytes FROM duo_kv_store').first()
            : Promise.resolve({ totalBytes: 0 }),
        ]);

        const pages = [];
        const seenKeys = new Set();
        const nowMs = Date.now();

        const processPageRecord = async (keyName, raw) => {
          if (!raw) return;
          try {
            const rec = JSON.parse(raw);
            const tplId = rec.config?.customTemplateId || rec.config?.theme || 'y2k';
            const isLifetime = Boolean(rec.lifetime) || isForeverFreeTemplate(tplId);
            if (!isLifetime && rec.expiresAt) {
              const expMs = new Date(rec.expiresAt).getTime();
              if (!isNaN(expMs) && nowMs > expMs + GRACE_PERIOD_MS) {
                await storeDelete(env, keyName);
                return;
              }
            }
            pages.push({
              slug: rec.slug,
              url: `/s/${rec.slug}`,
              template: tplId,
              name: rec.config?.profile?.p2Name || rec.config?.profile?.dateLabel || rec.slug,
              archived: Boolean(rec.archived),
              noWm: Boolean(rec.noWm),
              lifetime: isLifetime,
              expiresAt: rec.expiresAt || '',
              updatedAt: rec.updatedAt || '',
            });
          } catch {}
        };

        for (const row of d1RowsRes?.results || []) {
          if (!row.key) continue;
          seenKeys.add(row.key);
          if (row.isChunked) {
            const raw = await storeGet(env, row.key);
            await processPageRecord(row.key, raw);
            continue;
          }
          const slug = row.slug || row.key.slice('page:'.length);
          const tplId = row.customTemplateId || row.theme || 'y2k';
          const isLifetime = Boolean(row.lifetime) || isForeverFreeTemplate(tplId);
          if (!isLifetime && row.expiresAt) {
            const expMs = new Date(row.expiresAt).getTime();
            if (!isNaN(expMs) && nowMs > expMs + GRACE_PERIOD_MS) {
              await storeDelete(env, row.key);
              continue;
            }
          }
          pages.push({
            slug,
            url: `/s/${slug}`,
            template: tplId,
            name: row.p2Name || row.dateLabel || slug,
            archived: Boolean(row.archived),
            noWm: Boolean(row.noWm),
            lifetime: isLifetime,
            expiresAt: row.expiresAt || '',
            updatedAt: row.updatedAt || '',
          });
        }

        // Also include any legacy KV-only pages not yet in D1 (parallel fetch)
        if (env.DUO_PAGES) {
          try {
            const listed = await env.DUO_PAGES.list({ prefix: 'page:', limit: 200 });
            const missingKeys = (listed.keys || []).map((k) => k.name).filter((k) => !seenKeys.has(k));
            if (missingKeys.length > 0) {
              const kvRaws = await Promise.all(missingKeys.map((k) => env.DUO_PAGES.get(k).catch(() => null)));
              for (let i = 0; i < missingKeys.length; i++) {
                await processPageRecord(missingKeys[i], kvRaws[i]);
              }
            }
          } catch {}
        }

        pages.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

        const creations = rawLog ? JSON.parse(rawLog) : [];
        const vis = rawVis ? JSON.parse(rawVis) : { total: 0, sessions: {} };
        const now = Date.now();
        const onlineNow = Object.values(vis.sessions || {}).filter((ts) => now - ts < 360000).length;
        const feedbacks = rawFb ? JSON.parse(rawFb) : [];
        const storageBytes = Number(storageRow?.totalBytes || 0);

        return jsonResponse({
          ok: true,
          pages,
          creations,
          totalVisits: vis.total || 0,
          onlineNow,
          feedbacks,
          storageBytes,
          storageLimitBytes: 5 * 1024 * 1024 * 1024,
        });
      } catch {
        return jsonResponse({ error: 'Gagal memuat data monitoring.' }, 500);
      }
    }

    // 1e. Admin: Archive or Restore a published slug
    if (pathname.startsWith('/api/pages/') && pathname.endsWith('/archive') && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;
        const slug = pathname.slice('/api/pages/'.length, -'/archive'.length).trim().toLowerCase();
        const raw = await storeGet(env, `page:${slug}`);
        if (!raw) return jsonResponse({ error: 'Slug tidak ditemukan.' }, 404);
        const rec = JSON.parse(raw);
        rec.archived = Boolean(body.archived);
        await storePut(env, `page:${slug}`, JSON.stringify(rec));
        return jsonResponse({ ok: true, archived: rec.archived });
      } catch {
        return jsonResponse({ error: 'Gagal mengubah status arsip.' }, 400);
      }
    }

    // 1e-bis. Admin: Toggle No Watermark on a published slug
    if (pathname.startsWith('/api/pages/') && pathname.endsWith('/nowm') && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;
        const slug = pathname.slice('/api/pages/'.length, -'/nowm'.length).trim().toLowerCase();
        const raw = await storeGet(env, `page:${slug}`);
        if (!raw) return jsonResponse({ error: 'Slug tidak ditemukan.' }, 404);
        const rec = JSON.parse(raw);
        rec.noWm = Boolean(body.noWm);
        await storePut(env, `page:${slug}`, JSON.stringify(rec));
        return jsonResponse({ ok: true, noWm: rec.noWm });
      } catch {
        return jsonResponse({ error: 'Gagal mengubah status watermark.' }, 400);
      }
    }

    // 1e-ter. Admin: Extend (PPJ +30 days) or toggle Lifetime on a published slug
    if (pathname.startsWith('/api/pages/') && pathname.endsWith('/extend') && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;
        const slug = pathname.slice('/api/pages/'.length, -'/extend'.length).trim().toLowerCase();
        const raw = await storeGet(env, `page:${slug}`);
        if (!raw) return jsonResponse({ error: 'Slug tidak ditemukan.' }, 404);
        const rec = JSON.parse(raw);
        if (body.mode === 'lifetime') {
          rec.lifetime = !Boolean(rec.lifetime);
        } else {
          const curMs = rec.expiresAt ? new Date(rec.expiresAt).getTime() : 0;
          const baseMs = Math.max(Date.now(), isNaN(curMs) ? 0 : curMs);
          rec.expiresAt = new Date(baseMs + 30 * 24 * 60 * 60 * 1000).toISOString();
          rec.lifetime = false;
        }
        await storePut(env, `page:${slug}`, JSON.stringify(rec));
        return jsonResponse({ ok: true, expiresAt: rec.expiresAt || '', lifetime: Boolean(rec.lifetime) });
      } catch {
        return jsonResponse({ error: 'Gagal memperpanjang masa aktif.' }, 400);
      }
    }

    // 1f-bis. Load a published slug back into editor (requires editToken or Admin PIN)
    if (pathname.startsWith('/api/pages/') && pathname.endsWith('/load') && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const slug = pathname.slice('/api/pages/'.length, -'/load'.length).trim().toLowerCase();
        const raw = await storeGet(env, `page:${slug}`);
        if (!raw) return jsonResponse({ error: 'Link tidak ditemukan.' }, 404);
        const rec = JSON.parse(raw);
        const validToken = body.editToken && rec.editToken && body.editToken === rec.editToken;
        if (!validToken) {
          const authErr = await requireAdmin(request, env, body.pin);
          if (authErr) return jsonResponse({ error: 'Kunci edit tidak valid.' }, authErr.status);
        }
        return jsonResponse({ ok: true, slug: rec.slug, config: rec.config, editToken: rec.editToken });
      } catch {
        return jsonResponse({ error: 'Gagal memuat data halaman.' }, 400);
      }
    }

    // 1f. Admin: Delete a published slug
    if (pathname.startsWith('/api/pages/') && request.method === 'DELETE') {
      try {
        const body = await request.json().catch(() => ({}));
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;
        const slug = pathname.slice('/api/pages/'.length).trim().toLowerCase();
        await storeDelete(env, `page:${slug}`);
        return jsonResponse({ ok: true });
      } catch {
        return jsonResponse({ error: 'Gagal menghapus slug.' }, 400);
      }
    }

    // 2. List all available templates
    if (pathname === '/api/templates' && request.method === 'GET') {
      const list = await getTemplatesList(env);
      return new Response(JSON.stringify({ templates: list }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    // 2. Get single custom template HTML (for preview/create)
    if (pathname.startsWith('/api/templates/') && pathname.endsWith('/html') && request.method === 'GET') {
      const id = pathname.slice('/api/templates/'.length, -'/html'.length).trim();
      const raw = await storeGet(env, `tpl:${id}`);
      if (!raw) return new Response('Not found', { status: 404 });
      let htmlOut = '';
      try {
        const parsed = JSON.parse(raw);
        htmlOut = parsed.html || '';
      } catch {
        htmlOut = raw;
      }
      return new Response(htmlOut, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
      });
    }

    if (pathname.startsWith('/api/templates/') && request.method === 'GET') {
      const id = pathname.slice('/api/templates/'.length).trim();
      const raw = await storeGet(env, `tpl:${id}`);
      if (!raw) return jsonResponse({ error: 'Template not found.' }, 404);
      return jsonResponse(JSON.parse(raw));
    }

    // 3. Admin: Upload a new template
    if (pathname === '/api/templates' && request.method === 'POST') {
      try {
        const body = await request.json();
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;

        const name = String(body.name || '').trim();
        const description = String(body.description || '').trim();
        const category = String(body.category || 'Bucin').trim() || 'Bucin';
        const html = String(body.html || '').trim();
        const coverImage = String(body.coverImage || '').trim();

        if (!name || !html) {
          return jsonResponse({ error: 'Template name and HTML are required.' }, 400);
        }

        const id =
          name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 30) +
          '-' +
          Math.random().toString(36).slice(2, 6);

        const meta = {
          id,
          name,
          category,
          description: description || 'Custom uploaded template.',
          coverImage,
          isBuiltin: false,
          createdAt: new Date().toISOString(),
        };

        await storePut(env, `tpl:${id}`, JSON.stringify({ ...meta, html }));

        const list = await getTemplatesList(env);
        list.push(meta);
        await storePut(env, 'templates:list', JSON.stringify(list));

        return jsonResponse({ ok: true, template: meta });
      } catch {
        return jsonResponse({ error: 'Invalid request payload.' }, 400);
      }
    }

    // 3b. Admin: Update existing template cover or category
    if (pathname.startsWith('/api/templates/') && request.method === 'PUT') {
      try {
        const body = await request.json();
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;
        const id = pathname.slice('/api/templates/'.length).trim();

        const list = await getTemplatesList(env);
        const idx = list.findIndex((t) => t.id === id);
        if (idx === -1) {
          return jsonResponse({ error: 'Template not found.' }, 404);
        }
        const updated = { ...list[idx] };
        if (body.coverImage !== undefined) updated.coverImage = String(body.coverImage ?? '').trim();
        if (body.category !== undefined) updated.category = String(body.category || 'Bucin').trim() || 'Bucin';
        list[idx] = updated;
        await storePut(env, 'templates:list', JSON.stringify(list));

        const rawTpl = await storeGet(env, `tpl:${id}`);
        if (rawTpl) {
          const parsed = JSON.parse(rawTpl);
          if (body.coverImage !== undefined) parsed.coverImage = updated.coverImage;
          if (body.category !== undefined) parsed.category = updated.category;
          await storePut(env, `tpl:${id}`, JSON.stringify(parsed));
        }

        return jsonResponse({ ok: true, template: list[idx] });
      } catch {
        return jsonResponse({ error: 'Failed to update template.' }, 400);
      }
    }

    // 4. Admin: Delete a template
    if (pathname.startsWith('/api/templates/') && request.method === 'DELETE') {
      try {
        const body = await request.json().catch(() => ({}));
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;
        const id = pathname.slice('/api/templates/'.length).trim();
        const list = await getTemplatesList(env);
        const filtered = list.filter((t) => t.id !== id);
        await storePut(env, 'templates:list', JSON.stringify(filtered));
        await storeDelete(env, `tpl:${id}`);
        return jsonResponse({ ok: true });
      } catch {
        return jsonResponse({ error: 'Failed to delete template.' }, 400);
      }
    }

    // 5. Publish or update a custom slug
    if (pathname === '/api/pages' && request.method === 'POST') {
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const pubKey = `rl:pub:${ip}`;
      const pubRl = await checkRateLimit(env, pubKey, 20, 10 * 60 * 1000);
      if (pubRl.blocked) {
        return jsonResponse({ error: 'Terlalu banyak publish dalam waktu singkat. Tunggu beberapa menit ya.' }, 429);
      }
      await bumpRateLimit(env, pubKey, 10 * 60 * 1000);

      let body;
      try {
        body = await request.json();
      } catch (err) {
        return jsonResponse(
          { error: `Payload JSON tidak valid (${err?.message || 'ukuran data terlalu besar / koneksi terputus'}).` },
          400
        );
      }

      try {
        const slug = String(body.slug || '').toLowerCase().trim();
        const editToken = String(body.editToken || '').trim();
        const config = body.config;

        if (!SLUG_REGEX.test(slug)) {
          return jsonResponse(
            { error: 'Slug must be 3–40 characters (lowercase letters, numbers, hyphens).' },
            400
          );
        }

        if (!config || typeof config !== 'object') {
          return jsonResponse({ error: 'Invalid page configuration.' }, 400);
        }

        const serialized = JSON.stringify(config);
        if (serialized.length > 24 * 1024 * 1024) {
          return jsonResponse(
            {
              error:
                'Ukuran total data halaman melebihi batas penyimpanan (24 MB)! Silakan perkecil ukuran foto atau pakai link URL gambar (misal dari Pinterest / pin.it / Catbox).',
            },
            413
          );
        }

        const existingRaw = await storeGet(env, `page:${slug}`);
        let existing = null;
        if (existingRaw) {
          existing = JSON.parse(existingRaw);
          if (!editToken || existing.editToken !== editToken) {
            return jsonResponse(
              { error: 'This slug is already taken. Try another name or click Random.' },
              409
            );
          }
        }

        const nextToken = editToken || crypto.randomUUID();
        const tplId = config?.customTemplateId || config?.theme || 'y2k';
        const foreverFree = isForeverFreeTemplate(tplId);
        const defaultExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
        const record = {
          slug,
          editToken: nextToken,
          archived: Boolean(existing?.archived),
          noWm: Boolean(existing?.noWm),
          lifetime: foreverFree ? true : (existing ? Boolean(existing.lifetime) : false),
          expiresAt: foreverFree ? '' : (existing ? (existing.expiresAt || '') : defaultExpiry),
          updatedAt: new Date().toISOString(),
          config,
        };

        await storePut(env, `page:${slug}`, JSON.stringify(record));
        return jsonResponse({ ok: true, slug, editToken: nextToken, url: `/s/${slug}` });
      } catch (err) {
        return jsonResponse({ error: `Gagal menyimpan halaman: ${err?.message || 'Server error'}` }, 500);
      }
    }

    // 1g. Public: List & Submit feedback / suggestions
    if (pathname === '/api/feedback' && request.method === 'GET') {
      try {
        const raw = await storeGet(env, 'site:feedback');
        const feedbacks = raw ? JSON.parse(raw) : [];
        return jsonResponse({ ok: true, feedbacks });
      } catch {
        return jsonResponse({ ok: true, feedbacks: [] });
      }
    }

    if (pathname === '/api/feedback' && request.method === 'POST') {
      try {
        const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
        const fbKey = `rl:fb:${ip}`;
        const rl = await checkRateLimit(env, fbKey, 3, 10 * 60 * 1000);
        if (rl.blocked) {
          return jsonResponse({ error: 'Terlalu sering mengirim masukan. Coba lagi beberapa menit lagi.' }, 429);
        }
        const body = await request.json();
        const humanOk = await verifyHumanChallenge(env, body.humanToken, body.humanAnswer);
        if (!humanOk) {
          return jsonResponse({ error: 'Jawaban anti-robot salah atau kadaluarsa. Coba hitung ulang ya.' }, 403);
        }
        const message = String(body.message || '').trim().slice(0, 500);
        if (!message) {
          return jsonResponse({ error: 'Pesan saran atau kritik tidak boleh kosong.' }, 400);
        }
        await bumpRateLimit(env, fbKey, 10 * 60 * 1000);
        const name = String(body.name || 'Anonim').trim().slice(0, 40) || 'Anonim';
        const category = String(body.category || 'Saran Fitur').trim().slice(0, 30) || 'Saran Fitur';

        const raw = await storeGet(env, 'site:feedback');
        const list = raw ? JSON.parse(raw) : [];
        list.unshift({
          id: crypto.randomUUID(),
          name,
          category,
          message,
          createdAt: new Date().toISOString(),
        });
        await storePut(env, 'site:feedback', JSON.stringify(list.slice(0, 200)));
        return jsonResponse({ ok: true });
      } catch {
        return jsonResponse({ error: 'Gagal mengirim masukan.' }, 400);
      }
    }

    // 1h. Admin: Delete a feedback item
    if (pathname.startsWith('/api/feedback/') && request.method === 'DELETE') {
      try {
        const body = await request.json().catch(() => ({}));
        const authErr = await requireAdmin(request, env, body.pin);
        if (authErr) return authErr;
        const id = pathname.slice('/api/feedback/'.length).trim();
        const raw = await storeGet(env, 'site:feedback');
        const list = raw ? JSON.parse(raw) : [];
        const next = list.filter((item) => item.id !== id);
        await storePut(env, 'site:feedback', JSON.stringify(next));
        return jsonResponse({ ok: true });
      } catch {
        return jsonResponse({ error: 'Gagal menghapus masukan.' }, 500);
      }
    }

    // 5b. Resolve Pinterest / pin.it shortlinks to direct image URL
    if (pathname === '/api/resolve-image' && request.method === 'POST') {
      try {
        const body = await request.json();
        const rawUrl = String(body.url || '').trim();
        if (!isSafeExternalUrl(rawUrl)) {
          return jsonResponse({ error: 'URL tidak valid atau tidak diizinkan.' }, 400);
        }
        const res = await fetch(rawUrl, {
          redirect: 'follow',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,image/*,*/*;q=0.8',
          },
        });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.startsWith('image/')) {
          return jsonResponse({ ok: true, imageUrl: res.url });
        }
        const html = await res.text();
        const ogMatch =
          html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
          html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
          html.match(/<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i) ||
          html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/i);
        let imageUrl = ogMatch ? ogMatch[1] : '';
        if (!imageUrl || !/pinimg\.com/i.test(imageUrl)) {
          const pinMatch = html.match(/https:\/\/i\.pinimg\.com\/(?:originals|736x|564x|474x)\/[^"'\s<>\\]+\.(?:jpg|jpeg|png|webp)/i);
          if (pinMatch) imageUrl = pinMatch[0];
        }
        if (!imageUrl) {
          return jsonResponse({ error: 'Tidak dapat menemukan gambar dari link tersebut.' }, 404);
        }
        return jsonResponse({ ok: true, imageUrl });
      } catch {
        return jsonResponse({ error: 'Gagal mengambil gambar dari link.' }, 500);
      }
    }

    // 5c. Proxy external image with CORS headers so browser canvas cropper can edit URL images
    if (pathname === '/api/proxy-image' && request.method === 'GET') {
      try {
        const target = String(url.searchParams.get('url') || '').trim();
        if (!isSafeExternalUrl(target)) {
          return new Response('Invalid URL', { status: 400 });
        }
        const res = await fetch(target, {
          redirect: 'follow',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Accept: 'image/*,*/*;q=0.8',
          },
        });
        if (!res.ok) return new Response('Upstream error', { status: 502 });
        const ct = res.headers.get('content-type') || 'image/jpeg';
        if (!ct.toLowerCase().startsWith('image/')) {
          return new Response('Not an image', { status: 415 });
        }
        const reqOrigin = request.headers.get('origin') || '';
        const allowedOrigin =
          /^https:\/\/(bujajg\.my\.id|duo-space\.statusssshaha\.workers\.dev)$/i.test(reqOrigin) ||
          /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(reqOrigin)
            ? reqOrigin
            : 'https://bujajg.my.id';
        return new Response(res.body, {
          status: 200,
          headers: {
            'Content-Type': ct,
            'Access-Control-Allow-Origin': allowedOrigin,
            'Vary': 'Origin',
            'Cache-Control': 'public, max-age=3600',
          },
        });
      } catch {
        return new Response('Failed to fetch image', { status: 500 });
      }
    }

    // 6. Check slug availability
    if (pathname.startsWith('/api/check/') && request.method === 'GET') {
      const slug = pathname.slice('/api/check/'.length).toLowerCase().trim();
      if (!SLUG_REGEX.test(slug)) {
        return jsonResponse({ available: false, valid: false });
      }
      const exists = await storeGet(env, `page:${slug}`);
      return jsonResponse({ available: !exists, valid: true });
    }

    // 7. Render published archive at /s/:slug
    if (pathname.startsWith('/s/')) {
      const slug = pathname.slice('/s/'.length).replace(/\/+$/, '').toLowerCase();
      if (!SLUG_REGEX.test(slug)) {
        return notFoundPage(slug);
      }

      const raw = await storeGet(env, `page:${slug}`);
      if (!raw) {
        return notFoundPage(slug);
      }

      const record = JSON.parse(raw);
      if (record.archived) {
        return notFoundPage(slug);
      }
      const siteSettings = await getSiteSettings(env);

      const tplId = record.config?.customTemplateId || record.config?.theme || 'y2k';
      const isLifetime = Boolean(record.lifetime) || isForeverFreeTemplate(tplId);
      if (!isLifetime && record.expiresAt) {
        const expMs = new Date(record.expiresAt).getTime();
        const nowMs = Date.now();
        if (!isNaN(expMs) && nowMs > expMs + GRACE_PERIOD_MS) {
          await storeDelete(env, `page:${slug}`);
          return notFoundPage(slug);
        }
        if (!isNaN(expMs) && nowMs > expMs) {
          const daysLeftToDelete = Math.max(1, Math.ceil((expMs + GRACE_PERIOD_MS - nowMs) / (24 * 60 * 60 * 1000)));
          const owner = String(siteSettings.ownerHandle || '@bujajg').replace(/</g, '&lt;');
          const ownerClean = owner.replace(/^@/, '');
          return new Response(
            `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>PPJ Website 5K/Bulan</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#ff3e9d;color:#1a1a1a;font-family:-apple-system,BlinkMacSystemFont,sans-serif;text-align:center;padding:24px;}.box{max-width:420px;background:#fff5fa;border:3px solid #1a1a1a;box-shadow:6px 6px 0 #1a1a1a;border-radius:18px;padding:28px 22px;}h1{font-weight:800;font-size:21px;margin:0 0 8px;}p{color:#444;font-size:13.5px;line-height:1.5;margin:0 0 18px;}a{display:inline-block;background:#ccff00;color:#1a1a1a;border:2px solid #1a1a1a;box-shadow:3px 3px 0 #1a1a1a;text-decoration:none;padding:10px 18px;border-radius:999px;font-size:13px;font-weight:700;}</style></head><body><div class="box"><h1>Masa Aktif Website Habis</h1><p>Masa aktif gratis 1 bulan untuk <strong>/s/${slug}</strong> sudah habis.<br/>Perpanjang (PPJ) hanya <strong>Rp 5.000 / bulan</strong> via ${owner}.<br/><span style="color:#dc2626;font-weight:700;">Link akan terhapus otomatis dalam ${daysLeftToDelete} hari jika tidak diperpanjang.</span></p><a href="https://t.me/${ownerClean}?text=${encodeURIComponent(`Halo ${owner}, mau PPJ 5k link /s/${slug}`)}" target="_blank" rel="noopener noreferrer">PPJ Website 5k/Bulan via Telegram ↗</a></div></body></html>`,
            { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
          );
        }
      }

      // If it's a custom HTML template, inject small watermark (unless noWm) + owner edit button before </body>
      const ownerEditScript = `<script>(function(){try{var t=JSON.parse(localStorage.getItem('duo_space_edit_tokens_v1')||'{}');if(t['${slug}']){var a=document.createElement('a');a.href='/?edit=${slug}';a.textContent='✎ Edit';a.style.cssText='position:fixed;bottom:10px;right:12px;z-index:9999;background:#1a1a1a;color:#ccff00;border:1.5px solid #ccff00;border-radius:999px;padding:5px 12px;font-family:sans-serif;font-size:11px;font-weight:700;text-decoration:none;box-shadow:0 4px 12px rgba(0,0,0,0.25);';document.body.appendChild(a);}}catch(_){}})();</script>`;
      if (record.config?.customHtml) {
        const wm = (record.noWm ? '' : makeWatermarkHtml(siteSettings)) + ownerEditScript;
        const outHtml = record.config.customHtml.includes('</body>')
          ? record.config.customHtml.replace('</body>', `${wm}\n</body>`)
          : record.config.customHtml + wm;
        return new Response(outHtml, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        });
      }

      const assetRes = await env.ASSETS.fetch(new URL('/', url.origin));
      let html = await assetRes.text();

      const safeJson = JSON.stringify(record.config).replace(/<\/script>/gi, '<\\/script>');
      const safeSettings = JSON.stringify(siteSettings).replace(/<\/script>/gi, '<\\/script>');
      const injectScript = `<script>window.__VIEW_ONLY__=true;window.__NO_WM__=${Boolean(record.noWm)};window.__DUO_CONFIG__=${safeJson};window.__SITE_SETTINGS__=${safeSettings};</script>\n</head>`;
      html = html.replace('</head>', injectScript);
      if (html.includes('</body>')) {
        html = html.replace('</body>', `${ownerEditScript}\n</body>`);
      }

      return new Response(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    // 7b. Dedicated /admin page
    if ((pathname === '/admin' || pathname === '/admin/') && request.method === 'GET') {
      const assetRes = await env.ASSETS.fetch(new URL('/', url.origin));
      let html = await assetRes.text();
      html = html.replace('</head>', '<script>window.__ADMIN_PAGE__=true;</script>\n</head>');
      return new Response(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    // 8. Static assets (disable cache on root HTML so mobile always gets latest)
    if (pathname === '/' && request.method === 'GET') {
      const res = await env.ASSETS.fetch(request);
      const html = await res.text();
      return new Response(html, {
        status: res.status,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }
    return env.ASSETS.fetch(request);
  },
};
