require("dotenv").config();
const path = require("path");
const http = require("http");
const express = require("express");
const cookieParser = require("cookie-parser");
const { Server } = require("socket.io");

const {
  initDb,
  getDb,
  scheduleSave,
  saveDbSync,
  nextId,
  upsertSession,
  removeSession,
  deleteCanvasRow,
  safeRun,
  getDbInfo,
} = require("./db");
const { hashPassword, verifyPassword, createToken, extractToken, publicUser } = require("./auth");

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: true, credentials: true },
  maxHttpBufferSize: 5e6,
});

app.use(express.json({ limit: "6mb" }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "..", "public"), { dotfiles: "allow" }));

// Track real-time connected sockets: userId -> Set<socketId>
const onlineSockets = new Map();
// Track active studio participants: canvasId -> Map<socketId, { userId, name, avatar, color, tool, x, y }>
const studioRooms = new Map();

function getOnlineUserIds() {
  return new Set(onlineSockets.keys());
}

function getUserByToken(token) {
  if (!token) return null;
  const db = getDb();
  const userId = db.sessions[token];
  if (!userId) return null;
  return db.users.find((u) => u.id === userId) || null;
}

function requireAuth(req, res, next) {
  const token = extractToken(req);
  const user = getUserByToken(token);
  if (!user) {
    return res.status(401).json({ error: "Please sign in to continue." });
  }
  req.user = user;
  req.token = token;
  next();
}

function setSessionCookie(res, token) {
  res.cookie("dc_session", token, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 24 * 30,
  });
}

function serializeCanvasSummary(canvas, users, onlineIds) {
  const memberUsers = (canvas.members || [])
    .map((id) => users.find((u) => u.id === id))
    .filter(Boolean)
    .map((u) => publicUser(u, onlineIds));
  const room = studioRooms.get(canvas.id);
  const liveCount = room ? new Set([...room.values()].map((p) => p.userId)).size : 0;
  return {
    id: canvas.id,
    title: canvas.title,
    width: canvas.width,
    height: canvas.height,
    ratioLabel: canvas.ratioLabel,
    surface: canvas.surface,
    ownerId: canvas.ownerId,
    status: liveCount > 0 ? "live" : canvas.status,
    liveCount,
    likes: canvas.likes || 0,
    likedByMe: false,
    thumbnail: canvas.thumbnail,
    members: memberUsers,
    strokeCount: (canvas.strokes || []).length,
    updatedAt: canvas.updatedAt,
    createdAt: canvas.createdAt,
  };
}

function sanitizeUsername(raw) {
  return String(raw || "")
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 24);
}

// ==========================================
// AUTH ROUTES
// ==========================================
app.get("/api/meta", (_req, res) => {
  const db = getDb();
  res.json({
    avatars: Object.values(db.meta?.avatars || {}),
    banners: Object.values(db.meta?.banners || {}),
  });
});

app.post("/api/auth/register", (req, res) => {
  const db = getDb();
  const { name, username, email, password, avatar } = req.body || {};

  const cleanName = String(name || "").trim();
  const cleanHandle = sanitizeUsername(username || cleanName);
  const cleanEmail = String(email || "").trim().toLowerCase();

  if (!cleanName || !cleanHandle || !cleanEmail || !password) {
    return res.status(400).json({ error: "All fields are required." });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters." });
  }
  if (db.users.some((u) => u.email === cleanEmail)) {
    return res.status(409).json({ error: "An account with that email already exists." });
  }
  if (db.users.some((u) => u.username === cleanHandle)) {
    return res.status(409).json({ error: "That username is already taken." });
  }

  const avatarList = Object.values(db.meta?.avatars || {});
  const bannerList = Object.values(db.meta?.banners || {});
  const accentChoices = ["#EC4899", "#22D3EE", "#6366F1", "#A855F7", "#F472B6"];

  const newUser = {
    id: nextId("u"),
    name: cleanName,
    username: cleanHandle,
    email: cleanEmail,
    passwordHash: hashPassword(password),
    avatar: avatar || avatarList[0] || "/assets/avatar-maya.svg",
    banner: bannerList[Math.floor(Math.random() * bannerList.length)] || "/assets/art-sunset.svg",
    bio: "New DuoCanvas creator exploring live collaborative painting.",
    specialty: "Digital Paint",
    tags: ["Digital Paint", "Watercolor"],
    verified: false,
    accentColor: accentChoices[Math.floor(Math.random() * accentChoices.length)],
    hoursPainted: 0,
    likesReceived: 0,
    simulatedOnline: false,
    presenceStatus: "Available",
    friends: ["u_maya", "u_alex"], // starter friendly connections so they can immediately paint!
    createdAt: new Date().toISOString(),
  };

  // Reciprocal starter friendship for Maya & Alex so the user can explore duo canvases right away
  for (const starterId of ["u_maya", "u_alex"]) {
    const su = db.users.find((u) => u.id === starterId);
    if (su && !su.friends.includes(newUser.id)) su.friends.push(newUser.id);
  }

  db.users.push(newUser);

  // Welcome notification
  db.notifications.unshift({
    id: nextId("n"),
    userId: newUser.id,
    fromId: "u_maya",
    type: "welcome",
    text: "Maya Lin welcomed you to DuoCanvas! Try creating your first duo canvas.",
    read: false,
    createdAt: new Date().toISOString(),
  });

  const token = createToken();
  db.sessions[token] = newUser.id;
  safeRun(upsertSession(token, newUser.id), "upsertSession");
  scheduleSave();

  setSessionCookie(res, token);
  res.status(201).json({
    token,
    user: publicUser(newUser, getOnlineUserIds()),
  });
});

app.post("/api/auth/login", (req, res) => {
  const db = getDb();
  const { identifier, email, password } = req.body || {};
  const loginKey = String(identifier || email || "").trim().toLowerCase().replace(/^@+/, "");

  if (!loginKey || !password) {
    return res.status(400).json({ error: "Enter your email/username and password." });
  }

  const user = db.users.find(
    (u) => u.email.toLowerCase() === loginKey || u.username.toLowerCase() === loginKey
  );
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: "Invalid email/username or password." });
  }

  const token = createToken();
  db.sessions[token] = user.id;
  safeRun(upsertSession(token, user.id), "upsertSession");

  setSessionCookie(res, token);
  res.json({
    token,
    user: publicUser(user, getOnlineUserIds()),
  });
});

app.post("/api/auth/logout", (req, res) => {
  const token = extractToken(req);
  if (token) {
    const db = getDb();
    delete db.sessions[token];
    safeRun(removeSession(token), "removeSession");
  }
  res.clearCookie("dc_session");
  res.json({ ok: true });
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  const db = getDb();
  const unreadCount = db.notifications.filter((n) => n.userId === req.user.id && !n.read).length;
  res.json({
    user: {
      ...publicUser(req.user, getOnlineUserIds()),
      friendCount: (req.user.friends || []).length,
      unreadNotifications: unreadCount,
    },
  });
});

app.put("/api/profile", requireAuth, (req, res) => {
  const db = getDb();
  const { name, bio, specialty, tags, avatar, accentColor, banner } = req.body || {};
  if (name && String(name).trim()) req.user.name = String(name).trim().slice(0, 48);
  if (typeof bio === "string") req.user.bio = bio.trim().slice(0, 240);
  if (typeof specialty === "string" && specialty.trim()) req.user.specialty = specialty.trim().slice(0, 40);
  if (Array.isArray(tags)) {
    req.user.tags = tags
      .map((t) => String(t).trim())
      .filter(Boolean)
      .slice(0, 5);
  }
  if (typeof avatar === "string" && avatar.trim()) req.user.avatar = avatar.trim();
  if (typeof banner === "string" && banner.trim()) req.user.banner = banner.trim();
  if (typeof accentColor === "string" && /^#[0-9a-fA-F]{6}$/.test(accentColor)) {
    req.user.accentColor = accentColor;
  }
  scheduleSave();
  res.json({ user: publicUser(req.user, getOnlineUserIds()) });
});

// ==========================================
// EXPLORE & FRIENDS ROUTES
// ==========================================
app.get("/api/explore", requireAuth, (req, res) => {
  const db = getDb();
  const q = String(req.query.q || "").trim().toLowerCase();
  const tag = String(req.query.tag || "All").trim();
  const onlineIds = getOnlineUserIds();
  const myFriends = new Set(req.user.friends || []);

  const outgoingPending = new Set(
    db.friendRequests
      .filter((r) => r.fromId === req.user.id && r.status === "pending")
      .map((r) => r.toId)
  );
  const incomingPending = new Set(
    db.friendRequests
      .filter((r) => r.toId === req.user.id && r.status === "pending")
      .map((r) => r.fromId)
  );

  let artists = db.users
    .filter((u) => u.id !== req.user.id)
    .map((u) => {
      const pub = publicUser(u, onlineIds);
      const mutualFriends = (u.friends || []).filter((fid) => myFriends.has(fid)).length;
      let relation = "none";
      if (myFriends.has(u.id)) relation = "friend";
      else if (outgoingPending.has(u.id)) relation = "pending_out";
      else if (incomingPending.has(u.id)) relation = "pending_in";

      return {
        ...pub,
        mutualFriends,
        relation,
      };
    });

  if (q) {
    artists = artists.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.username.toLowerCase().includes(q) ||
        a.specialty.toLowerCase().includes(q) ||
        (a.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  }

  if (tag && tag !== "All") {
    if (tag === "Online Now") {
      artists = artists.filter((a) => a.online);
    } else {
      artists = artists.filter(
        (a) =>
          (a.tags || []).some((t) => t.toLowerCase() === tag.toLowerCase()) ||
          a.specialty.toLowerCase().includes(tag.toLowerCase())
      );
    }
  }

  res.json({ artists });
});

app.get("/api/friends", requireAuth, (req, res) => {
  const db = getDb();
  const onlineIds = getOnlineUserIds();
  const friends = (req.user.friends || [])
    .map((id) => db.users.find((u) => u.id === id))
    .filter(Boolean)
    .map((u) => publicUser(u, onlineIds));

  const incoming = db.friendRequests
    .filter((r) => r.toId === req.user.id && r.status === "pending")
    .map((r) => ({
      ...r,
      from: publicUser(db.users.find((u) => u.id === r.fromId), onlineIds),
    }))
    .filter((r) => r.from);

  const outgoing = db.friendRequests
    .filter((r) => r.fromId === req.user.id && r.status === "pending")
    .map((r) => ({
      ...r,
      to: publicUser(db.users.find((u) => u.id === r.toId), onlineIds),
    }))
    .filter((r) => r.to);

  res.json({
    friends,
    onlineFriends: friends.filter((f) => f.online),
    incoming,
    outgoing,
  });
});

app.post("/api/friends/request", requireAuth, (req, res) => {
  const db = getDb();
  const { targetId } = req.body || {};
  const target = db.users.find((u) => u.id === targetId);
  if (!target || target.id === req.user.id) {
    return res.status(404).json({ error: "User not found." });
  }
  req.user.friends = req.user.friends || [];
  target.friends = target.friends || [];

  if (req.user.friends.includes(target.id)) {
    return res.json({ status: "friend", message: "Already friends!" });
  }

  // If reciprocal request exists, auto-accept
  const reciprocal = db.friendRequests.find(
    (r) => r.fromId === target.id && r.toId === req.user.id && r.status === "pending"
  );
  if (reciprocal) {
    reciprocal.status = "accepted";
    req.user.friends.push(target.id);
    if (!target.friends.includes(req.user.id)) target.friends.push(req.user.id);
    db.notifications.unshift({
      id: nextId("n"),
      userId: target.id,
      fromId: req.user.id,
      type: "friend_accepted",
      text: `${req.user.name} accepted your friend request!`,
      read: false,
      createdAt: new Date().toISOString(),
    });
    scheduleSave();
    return res.json({ status: "friend", message: `You and ${target.name} are now friends!` });
  }

  const existing = db.friendRequests.find(
    (r) => r.fromId === req.user.id && r.toId === target.id && r.status === "pending"
  );
  if (existing) {
    return res.json({ status: "pending_out", message: "Request already sent." });
  }

  const reqObj = {
    id: nextId("fr"),
    fromId: req.user.id,
    toId: target.id,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  db.friendRequests.push(reqObj);
  db.notifications.unshift({
    id: nextId("n"),
    userId: target.id,
    fromId: req.user.id,
    type: "friend_request",
    text: `${req.user.name} sent you a friend request.`,
    read: false,
    createdAt: new Date().toISOString(),
  });
  scheduleSave();
  res.status(201).json({ status: "pending_out", message: `Friend request sent to ${target.name}!` });
});

app.post("/api/friends/respond", requireAuth, (req, res) => {
  const db = getDb();
  const { requestId, action } = req.body || {};
  const fr = db.friendRequests.find(
    (r) => r.id === requestId && r.toId === req.user.id && r.status === "pending"
  );
  if (!fr) return res.status(404).json({ error: "Friend request not found." });

  const sender = db.users.find((u) => u.id === fr.fromId);
  if (action === "accept" && sender) {
    fr.status = "accepted";
    req.user.friends = req.user.friends || [];
    sender.friends = sender.friends || [];
    if (!req.user.friends.includes(sender.id)) req.user.friends.push(sender.id);
    if (!sender.friends.includes(req.user.id)) sender.friends.push(req.user.id);
    db.notifications.unshift({
      id: nextId("n"),
      userId: sender.id,
      fromId: req.user.id,
      type: "friend_accepted",
      text: `${req.user.name} accepted your friend request!`,
      read: false,
      createdAt: new Date().toISOString(),
    });
  } else {
    fr.status = "declined";
  }
  scheduleSave();
  res.json({ ok: true, status: fr.status });
});

app.delete("/api/friends/:friendId", requireAuth, (req, res) => {
  const db = getDb();
  const friendId = req.params.friendId;
  req.user.friends = (req.user.friends || []).filter((id) => id !== friendId);
  const friend = db.users.find((u) => u.id === friendId);
  if (friend) {
    friend.friends = (friend.friends || []).filter((id) => id !== req.user.id);
  }
  scheduleSave();
  res.json({ ok: true });
});

app.get("/api/users/:id", requireAuth, (req, res) => {
  const db = getDb();
  const target = db.users.find(
    (u) => u.id === req.params.id || u.username.toLowerCase() === req.params.id.toLowerCase()
  );
  if (!target) return res.status(404).json({ error: "Profile not found." });

  const onlineIds = getOnlineUserIds();
  const sharedCanvases = db.canvases
    .filter((c) => (c.members || []).includes(target.id))
    .map((c) => serializeCanvasSummary(c, db.users, onlineIds));

  const friendsList = (target.friends || [])
    .map((id) => db.users.find((u) => u.id === id))
    .filter(Boolean)
    .map((u) => publicUser(u, onlineIds));

  let relation = "self";
  if (target.id !== req.user.id) {
    if ((req.user.friends || []).includes(target.id)) relation = "friend";
    else if (
      db.friendRequests.some(
        (r) => r.fromId === req.user.id && r.toId === target.id && r.status === "pending"
      )
    )
      relation = "pending_out";
    else if (
      db.friendRequests.some(
        (r) => r.fromId === target.id && r.toId === req.user.id && r.status === "pending"
      )
    )
      relation = "pending_in";
    else relation = "none";
  }

  res.json({
    profile: {
      ...publicUser(target, onlineIds),
      relation,
      stats: {
        friends: friendsList.length,
        canvases: sharedCanvases.length,
        hoursPainted: target.hoursPainted || 0,
        likes: target.likesReceived || 0,
      },
    },
    canvases: sharedCanvases,
    friends: friendsList,
  });
});

// ==========================================
// INVITES & NOTIFICATIONS ROUTES
// ==========================================
app.get("/api/invites", requireAuth, (req, res) => {
  const db = getDb();
  const onlineIds = getOnlineUserIds();
  const invites = db.canvasInvites
    .filter((inv) => inv.toId === req.user.id && inv.status === "pending")
    .map((inv) => ({
      ...inv,
      from: publicUser(db.users.find((u) => u.id === inv.fromId), onlineIds),
    }))
    .filter((inv) => inv.from);
  res.json({ invites });
});

app.post("/api/invites/respond", requireAuth, (req, res) => {
  const db = getDb();
  const { inviteId, action } = req.body || {};
  const inv = db.canvasInvites.find(
    (i) => i.id === inviteId && i.toId === req.user.id && i.status === "pending"
  );
  if (!inv) return res.status(404).json({ error: "Invite not found." });

  if (action === "accept") {
    inv.status = "accepted";
    // Check if canvas already created for this invite
    let canvas = inv.canvasId ? db.canvases.find((c) => c.id === inv.canvasId) : null;
    if (!canvas) {
      canvas = {
        id: nextId("c"),
        title: inv.title || "Untitled Duo Canvas",
        width: inv.width || 1280,
        height: inv.height || 720,
        ratioLabel: inv.ratioLabel || "16:9 Wide",
        surface: inv.surface || "paper",
        members: [inv.fromId, req.user.id],
        ownerId: inv.fromId,
        status: "live",
        likes: 0,
        thumbnail: inv.thumbnail || "/assets/art-sunset.svg",
        effects: { particles: true, ripples: true, timelapse: true, glowPulse: false, onionSkin: false },
        layers: [
          { id: "layer_bg", name: "Background Wash", visible: true, opacity: 1, ownerColor: "#6366F1" },
          { id: "layer_sketch", name: "Ink Sketch", visible: true, opacity: 0.95, ownerColor: "#22D3EE" },
          { id: "layer_fx", name: "Glow FX", visible: true, opacity: 0.9, ownerColor: "#EC4899" },
        ],
        strokes: [],
        redoStack: [],
        updatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      db.canvases.unshift(canvas);
      inv.canvasId = canvas.id;
    }
    scheduleSave();
    return res.json({ ok: true, canvasId: canvas.id });
  } else {
    inv.status = "declined";
    scheduleSave();
    return res.json({ ok: true });
  }
});

app.get("/api/notifications", requireAuth, (req, res) => {
  const db = getDb();
  const onlineIds = getOnlineUserIds();
  const items = db.notifications
    .filter((n) => n.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((n) => ({
      ...n,
      from: publicUser(db.users.find((u) => u.id === n.fromId), onlineIds),
    }));
  res.json({ notifications: items });
});

app.post("/api/notifications/read-all", requireAuth, (req, res) => {
  const db = getDb();
  for (const n of db.notifications) {
    if (n.userId === req.user.id) n.read = true;
  }
  scheduleSave();
  res.json({ ok: true });
});

// ==========================================
// CANVASES ROUTES
// ==========================================
app.get("/api/canvases", requireAuth, (req, res) => {
  const db = getDb();
  const onlineIds = getOnlineUserIds();
  const scope = String(req.query.scope || "mine");

  let list = db.canvases.slice();
  if (scope === "mine") {
    list = list.filter((c) => (c.members || []).includes(req.user.id));
  } else if (scope === "live") {
    list = list.filter(
      (c) =>
        (c.members || []).includes(req.user.id) &&
        (c.status === "live" || studioRooms.has(c.id))
    );
  } else if (scope === "completed") {
    list = list.filter(
      (c) => (c.members || []).includes(req.user.id) && c.status === "completed"
    );
  }

  list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  res.json({
    canvases: list.map((c) => serializeCanvasSummary(c, db.users, onlineIds)),
  });
});

app.post("/api/canvases", requireAuth, (req, res) => {
  const db = getDb();
  const { title, partnerId, ratioLabel, width, height, surface, effects } = req.body || {};

  const cleanTitle = String(title || "Untitled Duo Canvas").trim().slice(0, 64);
  const ratioPresets = {
    "1:1 Square": { width: 1080, height: 1080 },
    "16:9 Wide": { width: 1280, height: 720 },
    "4:3 Classic": { width: 1200, height: 900 },
    "9:16 Story": { width: 720, height: 1280 },
  };
  const preset = ratioPresets[ratioLabel] || ratioPresets["16:9 Wide"];
  const cw = Number(width) || preset.width;
  const ch = Number(height) || preset.height;

  const members = [req.user.id];
  const partner = partnerId ? db.users.find((u) => u.id === partnerId) : null;
  if (partner && partner.id !== req.user.id) members.push(partner.id);

  const surfaceThumbs = {
    white: "/assets/art-botanical.svg",
    paper: "/assets/art-sakura.svg",
    dark: "/assets/art-sunset.svg",
    dotgrid: "/assets/art-cosmic.svg",
    blueprint: "/assets/art-cyber.svg",
  };

  const canvas = {
    id: nextId("c"),
    title: cleanTitle,
    width: Math.max(320, Math.min(2560, cw)),
    height: Math.max(320, Math.min(2560, ch)),
    ratioLabel: ratioLabel || "16:9 Wide",
    surface: surface || "paper",
    members,
    ownerId: req.user.id,
    status: "live",
    likes: 0,
    thumbnail: surfaceThumbs[surface] || "/assets/art-sunset.svg",
    effects: {
      particles: effects?.particles !== false,
      ripples: effects?.ripples !== false,
      timelapse: effects?.timelapse !== false,
      glowPulse: Boolean(effects?.glowPulse),
      onionSkin: Boolean(effects?.onionSkin),
    },
    layers: [
      { id: "layer_bg", name: "Background Wash", visible: true, opacity: 1, ownerColor: "#6366F1" },
      { id: "layer_sketch", name: "Ink Sketch", visible: true, opacity: 0.95, ownerColor: "#22D3EE" },
      { id: "layer_clouds", name: "Paint & Color", visible: true, opacity: 1, ownerColor: "#EC4899" },
      { id: "layer_fx", name: "Sparkle FX", visible: true, opacity: 0.9, ownerColor: "#22D3EE" },
    ],
    strokes: [],
    redoStack: [],
    updatedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  db.canvases.unshift(canvas);
  db.messages[canvas.id] = [];

  if (partner && partner.id !== req.user.id) {
    db.canvasInvites.unshift({
      id: nextId("inv"),
      fromId: req.user.id,
      toId: partner.id,
      canvasId: canvas.id,
      title: canvas.title,
      surface: canvas.surface,
      ratioLabel: canvas.ratioLabel,
      width: canvas.width,
      height: canvas.height,
      thumbnail: canvas.thumbnail,
      status: "pending",
      createdAt: new Date().toISOString(),
    });
    db.notifications.unshift({
      id: nextId("n"),
      userId: partner.id,
      fromId: req.user.id,
      type: "canvas_invite",
      text: `${req.user.name} invited you to '${canvas.title}'`,
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  scheduleSave();
  res.status(201).json({
    canvas: serializeCanvasSummary(canvas, db.users, getOnlineUserIds()),
  });
});

app.get("/api/canvases/:id", requireAuth, (req, res) => {
  const db = getDb();
  const canvas = db.canvases.find((c) => c.id === req.params.id);
  if (!canvas) return res.status(404).json({ error: "Canvas not found." });

  const onlineIds = getOnlineUserIds();
  const members = (canvas.members || [])
    .map((id) => db.users.find((u) => u.id === id))
    .filter(Boolean)
    .map((u) => publicUser(u, onlineIds));

  // If authenticated user visits via share link and canvas has < 2 members, welcome them in
  if (!canvas.members.includes(req.user.id) && canvas.members.length < 2) {
    canvas.members.push(req.user.id);
    members.push(publicUser(req.user, onlineIds));
    scheduleSave();
  }

  res.json({
    canvas: {
      ...canvas,
      members,
    },
    messages: db.messages[canvas.id] || [],
  });
});

app.patch("/api/canvases/:id", requireAuth, (req, res) => {
  const db = getDb();
  const canvas = db.canvases.find((c) => c.id === req.params.id);
  if (!canvas) return res.status(404).json({ error: "Canvas not found." });

  const { title, status, thumbnail, effects } = req.body || {};
  if (typeof title === "string" && title.trim()) {
    canvas.title = title.trim().slice(0, 64);
    io.to(`canvas:${canvas.id}`).emit("canvas:title", { title: canvas.title });
  }
  if (status === "live" || status === "completed") canvas.status = status;
  if (typeof thumbnail === "string" && (thumbnail.startsWith("data:image/") || thumbnail.startsWith("/assets/"))) {
    canvas.thumbnail = thumbnail;
  }
  if (effects && typeof effects === "object") {
    canvas.effects = { ...canvas.effects, ...effects };
    io.to(`canvas:${canvas.id}`).emit("canvas:effects", { effects: canvas.effects });
  }
  canvas.updatedAt = new Date().toISOString();
  scheduleSave();
  res.json({ ok: true, canvas: serializeCanvasSummary(canvas, db.users, getOnlineUserIds()) });
});

app.post("/api/canvases/:id/like", requireAuth, (req, res) => {
  const db = getDb();
  const canvas = db.canvases.find((c) => c.id === req.params.id);
  if (!canvas) return res.status(404).json({ error: "Canvas not found." });
  canvas.likes = (canvas.likes || 0) + 1;
  scheduleSave();
  res.json({ likes: canvas.likes });
});

app.delete("/api/canvases/:id", requireAuth, (req, res) => {
  const db = getDb();
  const idx = db.canvases.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Canvas not found." });
  const deletedId = req.params.id;
  db.canvases.splice(idx, 1);
  delete db.messages[deletedId];
  safeRun(deleteCanvasRow(deletedId), "deleteCanvasRow");
  res.json({ ok: true });
});

app.get("/api/health", (_req, res) => {
  const info = getDbInfo();
  res.json({
    ok: true,
    database: info.isTursoCloud ? "turso" : "local-libsql",
  });
});

// ==========================================
// CLEAN HTML PAGE ROUTES
// ==========================================
const PUBLIC_DIR = path.join(__dirname, "..", "public");

app.get("/", (req, res) => {
  const token = extractToken(req);
  if (getUserByToken(token)) {
    return res.redirect("/app");
  }
  res.sendFile("index.html", { root: PUBLIC_DIR, dotfiles: "allow" });
});

app.get("/app", (_req, res) => {
  res.sendFile("app.html", { root: PUBLIC_DIR, dotfiles: "allow" });
});

app.get("/studio", (_req, res) => {
  res.sendFile("studio.html", { root: PUBLIC_DIR, dotfiles: "allow" });
});

app.get("/studio/:id", (_req, res) => {
  res.sendFile("studio.html", { root: PUBLIC_DIR, dotfiles: "allow" });
});

// ==========================================
// SOCKET.IO REAL-TIME ENGINE
// ==========================================
function parseCookieHeader(header = "") {
  const out = {};
  header.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx > -1) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  });
  return out;
}

io.use((socket, next) => {
  const cookies = parseCookieHeader(socket.handshake.headers.cookie || "");
  const token = socket.handshake.auth?.token || cookies.dc_session;
  const user = getUserByToken(token);
  if (!user) return next(new Error("Unauthorized"));
  socket.userId = user.id;
  socket.user = user;
  next();
});

io.on("connection", (socket) => {
  const uid = socket.userId;
  if (!onlineSockets.has(uid)) onlineSockets.set(uid, new Set());
  onlineSockets.get(uid).add(socket.id);
  io.emit("presence:update", { onlineUserIds: [...onlineSockets.keys()] });

  let activeCanvasId = null;

  function broadcastRoomMembers(canvasId) {
    const room = studioRooms.get(canvasId);
    const list = room ? [...room.values()] : [];
    io.to(`canvas:${canvasId}`).emit("canvas:presence", { participants: list });
  }

  socket.on("studio:ping", (clientTs) => {
    socket.emit("studio:pong", clientTs);
  });

  socket.on("canvas:join", ({ canvasId, color, tool }) => {
    const db = getDb();
    const canvas = db.canvases.find((c) => c.id === canvasId);
    if (!canvas) return;

    if (activeCanvasId && activeCanvasId !== canvasId) {
      socket.leave(`canvas:${activeCanvasId}`);
      const prev = studioRooms.get(activeCanvasId);
      if (prev) {
        prev.delete(socket.id);
        if (prev.size === 0) studioRooms.delete(activeCanvasId);
        broadcastRoomMembers(activeCanvasId);
      }
    }

    activeCanvasId = canvasId;
    socket.join(`canvas:${canvasId}`);
    if (!studioRooms.has(canvasId)) studioRooms.set(canvasId, new Map());

    const room = studioRooms.get(canvasId);
    // Assign distinct collaborator duo colors: first person coral-pink, second cyan!
    const existingColors = new Set([...room.values()].map((p) => p.color));
    const assignedColor =
      color || (!existingColors.has("#EC4899") ? "#EC4899" : !existingColors.has("#22D3EE") ? "#22D3EE" : "#A855F7");

    room.set(socket.id, {
      socketId: socket.id,
      userId: socket.user.id,
      name: socket.user.name.split(" ")[0],
      fullName: socket.user.name,
      avatar: socket.user.avatar,
      color: assignedColor,
      tool: tool || "watercolor",
      x: 0.5,
      y: 0.5,
    });

    canvas.status = "live";
    broadcastRoomMembers(canvasId);
  });

  socket.on("cursor:move", ({ canvasId, x, y, tool, drawing }) => {
    const room = studioRooms.get(canvasId);
    if (!room || !room.has(socket.id)) return;
    const p = room.get(socket.id);
    p.x = x;
    p.y = y;
    if (tool) p.tool = tool;
    socket.to(`canvas:${canvasId}`).emit("cursor:move", {
      socketId: socket.id,
      userId: p.userId,
      name: p.name,
      color: p.color,
      tool: p.tool,
      x,
      y,
      drawing: Boolean(drawing),
    });
  });

  socket.on("cursor:ripple", ({ canvasId, x, y, color }) => {
    socket.to(`canvas:${canvasId}`).emit("cursor:ripple", { x, y, color });
  });

  socket.on("stroke:start", (payload) => {
    socket.to(`canvas:${payload.canvasId}`).emit("stroke:start", {
      ...payload,
      userId: socket.user.id,
      userName: socket.user.name.split(" ")[0],
    });
  });

  socket.on("stroke:point", (payload) => {
    socket.to(`canvas:${payload.canvasId}`).emit("stroke:point", payload);
  });

  socket.on("stroke:end", (payload) => {
    const db = getDb();
    const canvas = db.canvases.find((c) => c.id === payload.canvasId);
    if (!canvas || !payload.stroke) return;

    const stroke = {
      ...payload.stroke,
      userId: socket.user.id,
      userName: socket.user.name.split(" ")[0],
      ts: Date.now(),
    };
    canvas.strokes = canvas.strokes || [];
    canvas.strokes.push(stroke);
    // Keep stroke list bounded for smooth performance
    if (canvas.strokes.length > 2500) {
      canvas.strokes = canvas.strokes.slice(-2500);
    }
    canvas.redoStack = [];
    canvas.updatedAt = new Date().toISOString();
    scheduleSave();

    socket.to(`canvas:${payload.canvasId}`).emit("stroke:end", {
      stroke,
      strokeId: stroke.id,
    });
  });

  socket.on("canvas:undo", ({ canvasId }) => {
    const db = getDb();
    const canvas = db.canvases.find((c) => c.id === canvasId);
    if (!canvas || !canvas.strokes || canvas.strokes.length === 0) return;
    const removed = canvas.strokes.pop();
    canvas.redoStack = canvas.redoStack || [];
    canvas.redoStack.push(removed);
    canvas.updatedAt = new Date().toISOString();
    scheduleSave();
    io.to(`canvas:${canvasId}`).emit("canvas:sync", { strokes: canvas.strokes });
  });

  socket.on("canvas:redo", ({ canvasId }) => {
    const db = getDb();
    const canvas = db.canvases.find((c) => c.id === canvasId);
    if (!canvas || !canvas.redoStack || canvas.redoStack.length === 0) return;
    const restored = canvas.redoStack.pop();
    canvas.strokes = canvas.strokes || [];
    canvas.strokes.push(restored);
    canvas.updatedAt = new Date().toISOString();
    scheduleSave();
    io.to(`canvas:${canvasId}`).emit("canvas:sync", { strokes: canvas.strokes });
  });

  socket.on("canvas:clear", ({ canvasId }) => {
    const db = getDb();
    const canvas = db.canvases.find((c) => c.id === canvasId);
    if (!canvas) return;
    canvas.strokes = [];
    canvas.redoStack = [];
    canvas.updatedAt = new Date().toISOString();
    scheduleSave();
    io.to(`canvas:${canvasId}`).emit("canvas:sync", { strokes: [] });
  });

  socket.on("layer:add", ({ canvasId, layer }) => {
    const db = getDb();
    const canvas = db.canvases.find((c) => c.id === canvasId);
    if (!canvas || !layer) return;
    canvas.layers.push(layer);
    scheduleSave();
    io.to(`canvas:${canvasId}`).emit("layers:sync", { layers: canvas.layers });
  });

  socket.on("layer:update", ({ canvasId, layerId, patch }) => {
    const db = getDb();
    const canvas = db.canvases.find((c) => c.id === canvasId);
    if (!canvas) return;
    const target = canvas.layers.find((l) => l.id === layerId);
    if (!target) return;
    Object.assign(target, patch);
    scheduleSave();
    io.to(`canvas:${canvasId}`).emit("layers:sync", { layers: canvas.layers });
  });

  socket.on("layer:delete", ({ canvasId, layerId }) => {
    const db = getDb();
    const canvas = db.canvases.find((c) => c.id === canvasId);
    if (!canvas || canvas.layers.length <= 1) return;
    canvas.layers = canvas.layers.filter((l) => l.id !== layerId);
    canvas.strokes = (canvas.strokes || []).filter((s) => s.layerId !== layerId);
    scheduleSave();
    io.to(`canvas:${canvasId}`).emit("layers:sync", { layers: canvas.layers });
    io.to(`canvas:${canvasId}`).emit("canvas:sync", { strokes: canvas.strokes });
  });

  socket.on("canvas:effects", ({ canvasId, effects }) => {
    const db = getDb();
    const canvas = db.canvases.find((c) => c.id === canvasId);
    if (!canvas) return;
    canvas.effects = { ...canvas.effects, ...effects };
    scheduleSave();
    socket.to(`canvas:${canvasId}`).emit("canvas:effects", { effects: canvas.effects });
  });

  socket.on("chat:send", ({ canvasId, text }) => {
    const clean = String(text || "").trim().slice(0, 320);
    if (!clean) return;
    const db = getDb();
    const msg = {
      id: nextId("m"),
      userId: socket.user.id,
      userName: socket.user.name,
      avatar: socket.user.avatar,
      text: clean,
      ts: new Date().toISOString(),
    };
    db.messages[canvasId] = db.messages[canvasId] || [];
    db.messages[canvasId].push(msg);
    if (db.messages[canvasId].length > 100) {
      db.messages[canvasId] = db.messages[canvasId].slice(-100);
    }
    scheduleSave();
    io.to(`canvas:${canvasId}`).emit("chat:message", msg);
  });

  socket.on("reaction:send", ({ canvasId, emoji }) => {
    const allowed = ["👍", "😄", "✨", "🔥", "❤️", "😍", "🎨", "👏"];
    if (!allowed.includes(emoji)) return;
    io.to(`canvas:${canvasId}`).emit("reaction:pop", {
      emoji,
      userName: socket.user.name.split(" ")[0],
      x: 0.15 + Math.random() * 0.7,
    });
  });

  socket.on("disconnect", () => {
    const userSet = onlineSockets.get(uid);
    if (userSet) {
      userSet.delete(socket.id);
      if (userSet.size === 0) onlineSockets.delete(uid);
    }
    if (activeCanvasId) {
      const room = studioRooms.get(activeCanvasId);
      if (room) {
        room.delete(socket.id);
        if (room.size === 0) studioRooms.delete(activeCanvasId);
        broadcastRoomMembers(activeCanvasId);
      }
    }
    io.emit("presence:update", { onlineUserIds: [...onlineSockets.keys()] });
  });
});

process.on("SIGINT", async () => {
  await saveDbSync();
  process.exit(0);
});

async function start() {
  await initDb();
  server.listen(PORT, () => {
    console.log(`\n  ✨ DuoCanvas running at http://localhost:${PORT}\n`);
  });
}

start().catch((err) => {
  console.error("Failed to start DuoCanvas:", err);
  process.exit(1);
});
