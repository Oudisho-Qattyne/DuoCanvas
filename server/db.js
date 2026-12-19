const fs = require("fs");
const path = require("path");
const { createClient } = require("@libsql/client");
const { createSeedData, generateArtworkAssets } = require("./seed");

const DATA_DIR = path.join(__dirname, "..", "data");

let client = null;
let state = null;
let isTursoCloud = false;
let dbUrl = "";
let saveTimer = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function createLibsqlClient() {
  const envUrl = (process.env.TURSO_DATABASE_URL || "").trim();
  const envToken = (process.env.TURSO_AUTH_TOKEN || "").trim();

  if (envUrl) {
    isTursoCloud = !envUrl.startsWith("file:");
    dbUrl = envUrl;
    return createClient({
      url: envUrl,
      authToken: envToken || undefined,
    });
  }

  ensureDir();
  const localPath = path.join(DATA_DIR, "local.db").replace(/\\/g, "/");
  dbUrl = `file:${localPath}`;
  isTursoCloud = false;
  return createClient({ url: dbUrl });
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    avatar TEXT,
    banner TEXT,
    bio TEXT DEFAULT '',
    specialty TEXT DEFAULT 'Digital Paint',
    tags_json TEXT DEFAULT '[]',
    verified INTEGER DEFAULT 0,
    accent_color TEXT DEFAULT '#EC4899',
    hours_painted REAL DEFAULT 0,
    likes_received INTEGER DEFAULT 0,
    simulated_online INTEGER DEFAULT 0,
    presence_status TEXT DEFAULT 'Available',
    friends_json TEXT DEFAULT '[]',
    created_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS canvases (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    width INTEGER NOT NULL DEFAULT 1280,
    height INTEGER NOT NULL DEFAULT 720,
    ratio_label TEXT DEFAULT '16:9 Wide',
    surface TEXT DEFAULT 'dark',
    owner_id TEXT,
    status TEXT DEFAULT 'live',
    likes INTEGER DEFAULT 0,
    thumbnail TEXT,
    members_json TEXT DEFAULT '[]',
    effects_json TEXT DEFAULT '{}',
    layers_json TEXT DEFAULT '[]',
    strokes_json TEXT DEFAULT '[]',
    redo_json TEXT DEFAULT '[]',
    updated_at TEXT,
    created_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS canvas_invites (
    id TEXT PRIMARY KEY,
    from_id TEXT NOT NULL,
    to_id TEXT NOT NULL,
    canvas_id TEXT,
    title TEXT NOT NULL,
    surface TEXT DEFAULT 'paper',
    ratio_label TEXT DEFAULT '16:9 Wide',
    width INTEGER DEFAULT 1280,
    height INTEGER DEFAULT 720,
    thumbnail TEXT,
    status TEXT DEFAULT 'pending',
    created_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS friend_requests (
    id TEXT PRIMARY KEY,
    from_id TEXT NOT NULL,
    to_id TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    created_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    from_id TEXT,
    type TEXT,
    text TEXT NOT NULL,
    read INTEGER DEFAULT 0,
    created_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    canvas_id TEXT NOT NULL,
    user_id TEXT,
    user_name TEXT,
    avatar TEXT,
    text TEXT NOT NULL,
    ts TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL
  )`,
];

function safeJson(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

async function upsertUser(u) {
  await client.execute({
    sql: `INSERT INTO users (
      id, name, username, email, password_hash, avatar, banner, bio, specialty,
      tags_json, verified, accent_color, hours_painted, likes_received,
      simulated_online, presence_status, friends_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      username = excluded.username,
      email = excluded.email,
      password_hash = excluded.password_hash,
      avatar = excluded.avatar,
      banner = excluded.banner,
      bio = excluded.bio,
      specialty = excluded.specialty,
      tags_json = excluded.tags_json,
      verified = excluded.verified,
      accent_color = excluded.accent_color,
      hours_painted = excluded.hours_painted,
      likes_received = excluded.likes_received,
      simulated_online = excluded.simulated_online,
      presence_status = excluded.presence_status,
      friends_json = excluded.friends_json`,
    args: [
      u.id,
      u.name,
      u.username,
      u.email,
      u.passwordHash,
      u.avatar || "",
      u.banner || "",
      u.bio || "",
      u.specialty || "Digital Paint",
      JSON.stringify(u.tags || []),
      u.verified ? 1 : 0,
      u.accentColor || "#EC4899",
      Number(u.hoursPainted || 0),
      Number(u.likesReceived || 0),
      u.simulatedOnline ? 1 : 0,
      u.presenceStatus || "Available",
      JSON.stringify(u.friends || []),
      u.createdAt || new Date().toISOString(),
    ],
  });
}

async function upsertCanvas(c) {
  await client.execute({
    sql: `INSERT INTO canvases (
      id, title, width, height, ratio_label, surface, owner_id, status, likes,
      thumbnail, members_json, effects_json, layers_json, strokes_json, redo_json,
      updated_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      width = excluded.width,
      height = excluded.height,
      ratio_label = excluded.ratio_label,
      surface = excluded.surface,
      owner_id = excluded.owner_id,
      status = excluded.status,
      likes = excluded.likes,
      thumbnail = excluded.thumbnail,
      members_json = excluded.members_json,
      effects_json = excluded.effects_json,
      layers_json = excluded.layers_json,
      strokes_json = excluded.strokes_json,
      redo_json = excluded.redo_json,
      updated_at = excluded.updated_at`,
    args: [
      c.id,
      c.title,
      Number(c.width || 1280),
      Number(c.height || 720),
      c.ratioLabel || "16:9 Wide",
      c.surface || "dark",
      c.ownerId || null,
      c.status || "live",
      Number(c.likes || 0),
      c.thumbnail || "",
      JSON.stringify(c.members || []),
      JSON.stringify(c.effects || {}),
      JSON.stringify(c.layers || []),
      JSON.stringify(c.strokes || []),
      JSON.stringify(c.redoStack || []),
      c.updatedAt || new Date().toISOString(),
      c.createdAt || new Date().toISOString(),
    ],
  });
}

async function deleteCanvasRow(canvasId) {
  await client.batch([
    { sql: "DELETE FROM canvases WHERE id = ?", args: [canvasId] },
    { sql: "DELETE FROM messages WHERE canvas_id = ?", args: [canvasId] },
  ]);
}

async function upsertInvite(inv) {
  await client.execute({
    sql: `INSERT INTO canvas_invites (
      id, from_id, to_id, canvas_id, title, surface, ratio_label, width, height, thumbnail, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      canvas_id = excluded.canvas_id,
      status = excluded.status`,
    args: [
      inv.id,
      inv.fromId,
      inv.toId,
      inv.canvasId || null,
      inv.title || "Untitled Duo Canvas",
      inv.surface || "paper",
      inv.ratioLabel || "16:9 Wide",
      Number(inv.width || 1280),
      Number(inv.height || 720),
      inv.thumbnail || "",
      inv.status || "pending",
      inv.createdAt || new Date().toISOString(),
    ],
  });
}

async function upsertFriendRequest(fr) {
  await client.execute({
    sql: `INSERT INTO friend_requests (id, from_id, to_id, status, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET status = excluded.status`,
    args: [fr.id, fr.fromId, fr.toId, fr.status || "pending", fr.createdAt || new Date().toISOString()],
  });
}

async function upsertNotification(n) {
  await client.execute({
    sql: `INSERT INTO notifications (id, user_id, from_id, type, text, read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET read = excluded.read`,
    args: [
      n.id,
      n.userId,
      n.fromId || null,
      n.type || "info",
      n.text,
      n.read ? 1 : 0,
      n.createdAt || new Date().toISOString(),
    ],
  });
}

async function insertMessage(canvasId, m) {
  await client.execute({
    sql: `INSERT OR IGNORE INTO messages (id, canvas_id, user_id, user_name, avatar, text, ts)
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [
      m.id,
      canvasId,
      m.userId || null,
      m.userName || "",
      m.avatar || "",
      m.text,
      m.ts || new Date().toISOString(),
    ],
  });
}

async function upsertSession(token, userId) {
  await client.execute({
    sql: `INSERT INTO sessions (token, user_id, created_at)
    VALUES (?, ?, ?)
    ON CONFLICT(token) DO UPDATE SET user_id = excluded.user_id`,
    args: [token, userId, new Date().toISOString()],
  });
}

async function removeSession(token) {
  await client.execute({
    sql: "DELETE FROM sessions WHERE token = ?",
    args: [token],
  });
}

async function seedToTurso(seed) {
  for (const u of seed.users) await upsertUser(u);
  for (const c of seed.canvases) await upsertCanvas(c);
  for (const inv of seed.canvasInvites) await upsertInvite(inv);
  for (const fr of seed.friendRequests) await upsertFriendRequest(fr);
  for (const n of seed.notifications) await upsertNotification(n);
  for (const [cid, list] of Object.entries(seed.messages || {})) {
    for (const m of list) await insertMessage(cid, m);
  }
  await client.execute({
    sql: `INSERT INTO meta (key, value_json) VALUES ('assets', ?)
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json`,
    args: [JSON.stringify(seed.meta || {})],
  });
}

async function hydrateFromTurso(fallbackMeta) {
  const [usersRes, sessionsRes, canvasesRes, invitesRes, frRes, notifRes, msgRes, metaRes] =
    await Promise.all([
      client.execute("SELECT * FROM users"),
      client.execute("SELECT * FROM sessions"),
      client.execute("SELECT * FROM canvases ORDER BY updated_at DESC"),
      client.execute("SELECT * FROM canvas_invites ORDER BY created_at DESC"),
      client.execute("SELECT * FROM friend_requests ORDER BY created_at DESC"),
      client.execute("SELECT * FROM notifications ORDER BY created_at DESC"),
      client.execute("SELECT * FROM messages ORDER BY ts ASC"),
      client.execute("SELECT key, value_json FROM meta WHERE key = 'assets'"),
    ]);

  const users = usersRes.rows.map((r) => ({
    id: r.id,
    name: r.name,
    username: r.username,
    email: r.email,
    passwordHash: r.password_hash,
    avatar: r.avatar,
    banner: r.banner,
    bio: r.bio || "",
    specialty: r.specialty || "Digital Paint",
    tags: safeJson(r.tags_json, []),
    verified: Boolean(r.verified),
    accentColor: r.accent_color || "#EC4899",
    hoursPainted: Number(r.hours_painted || 0),
    likesReceived: Number(r.likes_received || 0),
    simulatedOnline: Boolean(r.simulated_online),
    presenceStatus: r.presence_status || "Available",
    friends: safeJson(r.friends_json, []),
    createdAt: r.created_at,
  }));

  const sessions = {};
  for (const r of sessionsRes.rows) {
    sessions[r.token] = r.user_id;
  }

  const canvases = canvasesRes.rows.map((r) => ({
    id: r.id,
    title: r.title,
    width: Number(r.width || 1280),
    height: Number(r.height || 720),
    ratioLabel: r.ratio_label || "16:9 Wide",
    surface: r.surface || "dark",
    ownerId: r.owner_id,
    status: r.status || "live",
    likes: Number(r.likes || 0),
    thumbnail: r.thumbnail,
    members: safeJson(r.members_json, []),
    effects: safeJson(r.effects_json, {}),
    layers: safeJson(r.layers_json, []),
    strokes: safeJson(r.strokes_json, []),
    redoStack: safeJson(r.redo_json, []),
    updatedAt: r.updated_at,
    createdAt: r.created_at,
  }));

  const canvasInvites = invitesRes.rows.map((r) => ({
    id: r.id,
    fromId: r.from_id,
    toId: r.to_id,
    canvasId: r.canvas_id,
    title: r.title,
    surface: r.surface,
    ratioLabel: r.ratio_label,
    width: Number(r.width || 1280),
    height: Number(r.height || 720),
    thumbnail: r.thumbnail,
    status: r.status,
    createdAt: r.created_at,
  }));

  const friendRequests = frRes.rows.map((r) => ({
    id: r.id,
    fromId: r.from_id,
    toId: r.to_id,
    status: r.status,
    createdAt: r.created_at,
  }));

  const notifications = notifRes.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    fromId: r.from_id,
    type: r.type,
    text: r.text,
    read: Boolean(r.read),
    createdAt: r.created_at,
  }));

  const messages = {};
  for (const r of msgRes.rows) {
    messages[r.canvas_id] = messages[r.canvas_id] || [];
    messages[r.canvas_id].push({
      id: r.id,
      userId: r.user_id,
      userName: r.user_name,
      avatar: r.avatar,
      text: r.text,
      ts: r.ts,
    });
  }

  const meta =
    metaRes.rows.length > 0 ? safeJson(metaRes.rows[0].value_json, fallbackMeta) : fallbackMeta;

  return { users, sessions, canvases, canvasInvites, friendRequests, notifications, messages, meta };
}

async function withRetry(fn, retries = 3, delayMs = 450) {
  let lastErr;
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i < retries - 1) {
        await new Promise((r) => setTimeout(r, delayMs * (i + 1)));
      }
    }
  }
  throw lastErr;
}

async function initDb() {
  // Always ensure SVG assets exist on disk in public/assets
  const generatedAssets = generateArtworkAssets();

  client = createLibsqlClient();
  await withRetry(() => client.batch(SCHEMA_STATEMENTS, "write"));

  const countRes = await withRetry(() => client.execute("SELECT COUNT(*) AS cnt FROM users"));
  const userCount = Number(countRes.rows[0]?.cnt || 0);

  if (userCount === 0) {
    console.log("  🌱 Seeding initial DuoCanvas data into database...");
    const seed = createSeedData();
    await withRetry(() => seedToTurso(seed));
  }

  state = await withRetry(() => hydrateFromTurso(generatedAssets));
  console.log(
    isTursoCloud
      ? `  🗄️  Connected to Turso Cloud (${dbUrl})`
      : `  🗄️  Using local libSQL fallback (${dbUrl}) — set TURSO_DATABASE_URL & TURSO_AUTH_TOKEN in .env for Turso Cloud`
  );
  return state;
}

async function syncAllToTurso() {
  if (!client || !state) return;
  try {
    for (const u of state.users) await upsertUser(u);
    for (const c of state.canvases) await upsertCanvas(c);
    for (const inv of state.canvasInvites) await upsertInvite(inv);
    for (const fr of state.friendRequests) await upsertFriendRequest(fr);
    for (const n of state.notifications) await upsertNotification(n);
    for (const [cid, list] of Object.entries(state.messages || {})) {
      for (const m of list.slice(-50)) await insertMessage(cid, m);
    }
  } catch (err) {
    console.error("Turso sync error:", err.message);
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    syncAllToTurso();
  }, 250);
}

// Specific targeted async helpers (fire-and-forget safe or awaitable)
const safeRun = (promise, label) => {
  promise.catch((err) => console.error(`Turso ${label} error:`, err.message));
};

function getDb() {
  if (!state) throw new Error("Database not initialized. Call initDb() first.");
  return state;
}

function nextId(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

module.exports = {
  initDb,
  getDb,
  scheduleSave,
  saveDbSync: syncAllToTurso,
  nextId,
  upsertUser,
  upsertCanvas,
  deleteCanvasRow,
  upsertInvite,
  upsertFriendRequest,
  upsertNotification,
  insertMessage,
  upsertSession,
  removeSession,
  safeRun,
  getDbInfo: () => ({ isTursoCloud, dbUrl }),
};
