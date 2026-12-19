const crypto = require("crypto");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function createToken() {
  return crypto.randomBytes(32).toString("base64url");
}

function extractToken(req) {
  if (req.cookies && req.cookies.dc_session) {
    return req.cookies.dc_session;
  }
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function publicUser(user, onlineIds = new Set()) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    avatar: user.avatar,
    banner: user.banner,
    bio: user.bio || "",
    specialty: user.specialty || "Digital Paint",
    tags: user.tags || [],
    verified: Boolean(user.verified),
    accentColor: user.accentColor || "#EC4899",
    hoursPainted: user.hoursPainted || 0,
    likesReceived: user.likesReceived || 0,
    online: onlineIds.has(user.id) || Boolean(user.simulatedOnline),
    presenceStatus: onlineIds.has(user.id)
      ? "Available"
      : user.presenceStatus || "Offline",
    createdAt: user.createdAt,
  };
}

module.exports = {
  hashPassword,
  verifyPassword,
  createToken,
  extractToken,
  publicUser,
};
