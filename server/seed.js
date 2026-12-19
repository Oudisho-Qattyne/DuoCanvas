const fs = require("fs");
const path = require("path");
const { hashPassword } = require("./auth");

const ASSETS_DIR = path.join(__dirname, "..", "public", "assets");

function ensureAssetsDir() {
  if (!fs.existsSync(ASSETS_DIR)) {
    fs.mkdirSync(ASSETS_DIR, { recursive: true });
  }
}

function writeSvg(filename, svg) {
  ensureAssetsDir();
  fs.writeFileSync(path.join(ASSETS_DIR, filename), svg.trim(), "utf8");
  return `/assets/${filename}`;
}

function avatarSvg({ bg1, bg2, skin, hair, hairStyle, shirt, accent }) {
  const hairBack =
    hairStyle === "long"
      ? `<path d="M22 44 C18 72 20 96 28 104 L72 104 C80 96 82 72 78 44 Z" fill="${hair}"/>`
      : hairStyle === "bob"
      ? `<path d="M22 46 C20 68 22 82 32 86 L68 86 C78 82 80 68 78 46 Z" fill="${hair}"/>`
      : hairStyle === "curly"
      ? `<circle cx="28" cy="40" r="14" fill="${hair}"/><circle cx="72" cy="40" r="14" fill="${hair}"/><circle cx="50" cy="24" r="16" fill="${hair}"/><circle cx="34" cy="28" r="12" fill="${hair}"/><circle cx="66" cy="28" r="12" fill="${hair}"/>`
      : "";

  const hairFront =
    hairStyle === "short"
      ? `<path d="M26 44 C26 24 74 24 74 44 C66 32 34 32 26 44 Z" fill="${hair}"/>`
      : hairStyle === "bangs" || hairStyle === "bob"
      ? `<path d="M25 46 C25 22 75 22 75 46 C68 38 60 36 52 41 C44 35 34 36 25 46 Z" fill="${hair}"/>`
      : hairStyle === "long"
      ? `<path d="M24 48 C24 22 76 22 76 48 C68 34 52 30 38 38 C32 41 27 44 24 48 Z" fill="${hair}"/>`
      : `<path d="M27 42 C32 26 68 26 73 42 C65 34 35 34 27 42 Z" fill="${hair}"/>`;

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
    <clipPath id="clip"><circle cx="50" cy="50" r="50"/></clipPath>
  </defs>
  <g clip-path="url(#clip)">
    <rect width="100" height="100" fill="url(#bg)"/>
    <circle cx="80" cy="20" r="24" fill="${accent}" opacity="0.28"/>
    <circle cx="18" cy="82" r="22" fill="#22D3EE" opacity="0.16"/>
    ${hairBack}
    <path d="M20 102 C22 78 36 72 50 72 C64 72 78 78 80 102 Z" fill="${shirt}"/>
    <rect x="43" y="62" width="14" height="16" rx="6" fill="${skin}"/>
    <ellipse cx="50" cy="48" rx="22" ry="24" fill="${skin}"/>
    <circle cx="42" cy="48" r="2.6" fill="#1E293B"/>
    <circle cx="58" cy="48" r="2.6" fill="#1E293B"/>
    <circle cx="43" cy="47" r="0.9" fill="#FFFFFF"/>
    <circle cx="59" cy="47" r="0.9" fill="#FFFFFF"/>
    <ellipse cx="36" cy="54" rx="4" ry="2" fill="#EC4899" opacity="0.25"/>
    <ellipse cx="64" cy="54" rx="4" ry="2" fill="#EC4899" opacity="0.25"/>
    <path d="M44 57 Q50 62 56 57" fill="none" stroke="#8C4B47" stroke-width="2.2" stroke-linecap="round"/>
    ${hairFront}
  </g>
</svg>`;
}

function generateArtworkAssets() {
  const avatars = {
    maya: writeSvg(
      "avatar-maya.svg",
      avatarSvg({
        bg1: "#312E81",
        bg2: "#831843",
        skin: "#F3D2C1",
        hair: "#1E1B2E",
        hairStyle: "long",
        shirt: "#6366F1",
        accent: "#EC4899",
      })
    ),
    alex: writeSvg(
      "avatar-alex.svg",
      avatarSvg({
        bg1: "#0F172A",
        bg2: "#0E7490",
        skin: "#E2B49A",
        hair: "#2B1E1A",
        hairStyle: "short",
        shirt: "#0EA5E9",
        accent: "#22D3EE",
      })
    ),
    hana: writeSvg(
      "avatar-hana.svg",
      avatarSvg({
        bg1: "#831843",
        bg2: "#F472B6",
        skin: "#F8DEC9",
        hair: "#3B282C",
        hairStyle: "bob",
        shirt: "#F9A8D4",
        accent: "#FDE68A",
      })
    ),
    leo: writeSvg(
      "avatar-leo.svg",
      avatarSvg({
        bg1: "#1E1B4B",
        bg2: "#4C1D95",
        skin: "#8D5B4C",
        hair: "#18181B",
        hairStyle: "curly",
        shirt: "#8B5CF6",
        accent: "#22D3EE",
      })
    ),
    sofia: writeSvg(
      "avatar-sofia.svg",
      avatarSvg({
        bg1: "#064E3B",
        bg2: "#155E75",
        skin: "#DDA886",
        hair: "#4A2C2A",
        hairStyle: "long",
        shirt: "#10B981",
        accent: "#FBBF24",
      })
    ),
    noah: writeSvg(
      "avatar-noah.svg",
      avatarSvg({
        bg1: "#1E293B",
        bg2: "#4338CA",
        skin: "#EBC8B2",
        hair: "#111827",
        hairStyle: "short",
        shirt: "#38BDF8",
        accent: "#A855F7",
      })
    ),
    aria: writeSvg(
      "avatar-aria.svg",
      avatarSvg({
        bg1: "#701A75",
        bg2: "#C2410C",
        skin: "#F5D0BC",
        hair: "#271724",
        hairStyle: "bangs",
        shirt: "#F59E0B",
        accent: "#EC4899",
      })
    ),
  };

  const banners = {
    sunset: writeSvg(
      "art-sunset.svg",
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1E1B4B"/>
            <stop offset="48%" stop-color="#7E22CE"/>
            <stop offset="76%" stop-color="#EC4899"/>
            <stop offset="100%" stop-color="#FDBA74"/>
          </linearGradient>
          <linearGradient id="lake" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#F472B6"/>
            <stop offset="45%" stop-color="#4338CA"/>
            <stop offset="100%" stop-color="#0F172A"/>
          </linearGradient>
          <radialGradient id="sun" cx="50%" cy="62%" r="28%">
            <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.95"/>
            <stop offset="60%" stop-color="#F472B6" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="#7E22CE" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="800" height="290" fill="url(#sky)"/>
        <rect width="800" height="290" fill="url(#sun)"/>
        <g opacity="0.72">
          <ellipse cx="160" cy="145" rx="135" ry="44" fill="#A855F7"/>
          <ellipse cx="220" cy="128" rx="90" ry="36" fill="#FB7185"/>
          <ellipse cx="640" cy="150" rx="150" ry="42" fill="#6366F1"/>
          <ellipse cx="590" cy="134" rx="95" ry="30" fill="#F472B6"/>
        </g>
        <path d="M0 290 L130 238 L250 272 L400 226 L560 270 L690 236 L800 280 L800 295 L0 295 Z" fill="#1E1B4B" opacity="0.88"/>
        <rect y="290" width="800" height="160" fill="url(#lake)"/>
        <g stroke="#22D3EE" stroke-linecap="round" opacity="0.65">
          <path d="M120 75 Q320 130 560 55" fill="none" stroke-width="5"/>
          <path d="M460 110 Q610 70 760 95" fill="none" stroke-width="3"/>
        </g>
        <g fill="#FEF08A">
          <circle cx="150" cy="54" r="2.6"/><circle cx="290" cy="40" r="2.1"/>
          <circle cx="490" cy="62" r="3.4"/><circle cx="620" cy="46" r="2.8"/>
          <circle cx="710" cy="82" r="2"/><circle cx="535" cy="96" r="1.8"/>
        </g>
        <g stroke="#FDE68A" stroke-width="3" opacity="0.48" stroke-linecap="round">
          <line x1="320" y1="325" x2="480" y2="325"/>
          <line x1="280" y1="350" x2="520" y2="350"/>
          <line x1="340" y1="378" x2="455" y2="378"/>
        </g>
      </svg>`
    ),
    cyber: writeSvg(
      "art-cyber.svg",
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
        <defs>
          <linearGradient id="cb" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#090D1A"/>
            <stop offset="55%" stop-color="#1E1B4B"/>
            <stop offset="100%" stop-color="#311042"/>
          </linearGradient>
        </defs>
        <rect width="800" height="450" fill="url(#cb)"/>
        <circle cx="620" cy="110" r="78" fill="#EC4899" opacity="0.24"/>
        <circle cx="180" cy="140" r="95" fill="#22D3EE" opacity="0.18"/>
        <rect x="60" y="130" width="90" height="320" fill="#111827"/>
        <rect x="165" y="75" width="110" height="375" fill="#0F172A"/>
        <rect x="295" y="170" width="85" height="280" fill="#1E1B4B"/>
        <rect x="410" y="95" width="120" height="355" fill="#0F172A"/>
        <rect x="550" y="150" width="105" height="300" fill="#17142F"/>
        <rect x="670" y="110" width="95" height="340" fill="#0B1120"/>
        <g fill="#22D3EE" opacity="0.8">
          <rect x="82" y="160" width="14" height="8"/><rect x="108" y="160" width="14" height="8"/>
          <rect x="190" y="105" width="22" height="10"/><rect x="228" y="140" width="22" height="10"/>
          <rect x="436" y="128" width="26" height="10"/><rect x="476" y="175" width="26" height="10"/>
        </g>
        <g fill="#EC4899" opacity="0.85">
          <rect x="180" y="210" width="10" height="85" rx="4"/>
          <rect x="568" y="190" width="12" height="100" rx="4"/>
          <rect x="315" y="205" width="44" height="14" rx="4"/>
          <rect x="692" y="150" width="42" height="10" rx="4"/>
        </g>
        <path d="M0 370 Q400 320 800 385 L800 450 L0 450 Z" fill="#0B0F1A" opacity="0.9"/>
        <line x1="0" y1="395" x2="800" y2="395" stroke="#22D3EE" stroke-width="2.5" opacity="0.55"/>
      </svg>`
    ),
    sakura: writeSvg(
      "art-sakura.svg",
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
        <defs>
          <linearGradient id="sk" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FCE7F3"/>
            <stop offset="55%" stop-color="#E0F2FE"/>
            <stop offset="100%" stop-color="#BAE6FD"/>
          </linearGradient>
        </defs>
        <rect width="800" height="450" fill="url(#sk)"/>
        <path d="M0 330 Q210 250 420 315 T800 280 L800 450 L0 450 Z" fill="#93C5FD" opacity="0.65"/>
        <path d="M0 355 Q280 295 540 350 T800 335 L800 450 L0 450 Z" fill="#86EFAC" opacity="0.55"/>
        <path d="M0 245 Q170 155 340 165" stroke="#5B3A42" stroke-width="18" fill="none" stroke-linecap="round"/>
        <path d="M800 180 Q630 135 500 190" stroke="#5B3A42" stroke-width="14" fill="none" stroke-linecap="round"/>
        <g fill="#F472B6" opacity="0.72">
          <circle cx="140" cy="145" r="56"/><circle cx="240" cy="120" r="64"/>
          <circle cx="330" cy="160" r="46"/><circle cx="620" cy="125" r="58"/>
          <circle cx="530" cy="165" r="44"/><circle cx="715" cy="155" r="50"/>
        </g>
        <g fill="#FBCFE8" opacity="0.88">
          <circle cx="170" cy="125" r="32"/><circle cx="265" cy="110" r="36"/>
          <circle cx="600" cy="110" r="30"/><circle cx="420" cy="240" r="6"/>
          <circle cx="390" cy="290" r="5"/><circle cx="465" cy="270" r="4"/>
        </g>
      </svg>`
    ),
    cosmic: writeSvg(
      "art-cosmic.svg",
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
        <defs>
          <radialGradient id="neb" cx="35%" cy="40%" r="70%">
            <stop offset="0%" stop-color="#8B5CF6" stop-opacity="0.9"/>
            <stop offset="45%" stop-color="#1E1B4B"/>
            <stop offset="100%" stop-color="#090D16"/>
          </radialGradient>
        </defs>
        <rect width="800" height="450" fill="url(#neb)"/>
        <circle cx="570" cy="210" r="145" fill="#22D3EE" opacity="0.22"/>
        <circle cx="250" cy="280" r="130" fill="#EC4899" opacity="0.28"/>
        <path d="M-40 310 Q210 120 420 260 T840 140" fill="none" stroke="#22D3EE" stroke-width="26" opacity="0.32" stroke-linecap="round"/>
        <path d="M-20 260 Q250 180 460 320 T840 220" fill="none" stroke="#EC4899" stroke-width="18" opacity="0.38" stroke-linecap="round"/>
        <circle cx="420" cy="195" r="54" fill="#E0E7FF" opacity="0.92"/>
        <circle cx="436" cy="182" r="48" fill="#1E1B4B"/>
        <g fill="#FFFFFF">
          <circle cx="110" cy="80" r="2.8"/><circle cx="220" cy="120" r="2"/>
          <circle cx="340" cy="70" r="3.2"/><circle cx="510" cy="95" r="2.2"/>
          <circle cx="670" cy="75" r="3"/><circle cx="740" cy="180" r="2"/>
          <circle cx="140" cy="340" r="2.4"/><circle cx="620" cy="350" r="2.8"/>
        </g>
      </svg>`
    ),
    aurora: writeSvg(
      "art-aurora.svg",
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
        <defs>
          <linearGradient id="au" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0F172A"/>
            <stop offset="50%" stop-color="#1E1B4B"/>
            <stop offset="100%" stop-color="#064E3B"/>
          </linearGradient>
        </defs>
        <rect width="800" height="450" fill="url(#au)"/>
        <path d="M-20 220 Q160 60 340 190 T720 110 T840 170" fill="none" stroke="#22D3EE" stroke-width="58" opacity="0.45" stroke-linecap="round"/>
        <path d="M-20 260 Q200 110 380 230 T840 140" fill="none" stroke="#A855F7" stroke-width="44" opacity="0.5" stroke-linecap="round"/>
        <path d="M40 280 Q240 160 440 260 T840 200" fill="none" stroke="#EC4899" stroke-width="30" opacity="0.52" stroke-linecap="round"/>
        <path d="M0 355 L170 285 L340 335 L520 270 L700 330 L800 300 L800 450 L0 450 Z" fill="#0B1120"/>
      </svg>`
    ),
    botanical: writeSvg(
      "art-botanical.svg",
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
        <rect width="800" height="450" fill="#F6F2EA"/>
        <g stroke="#2F3B36" fill="none" stroke-linecap="round" opacity="0.8">
          <path d="M400 440 Q395 280 410 120" stroke-width="5"/>
          <path d="M405 280 Q320 240 270 160" stroke-width="4"/>
          <path d="M405 250 Q495 220 555 145" stroke-width="4"/>
          <path d="M405 180 Q340 130 330 70" stroke-width="3.5"/>
          <path d="M405 170 Q470 115 480 65" stroke-width="3.5"/>
        </g>
        <g fill="#6EE7B7" opacity="0.52">
          <ellipse cx="265" cy="155" rx="68" ry="28" transform="rotate(-28 265 155)"/>
          <ellipse cx="560" cy="142" rx="70" ry="28" transform="rotate(26 560 142)"/>
          <ellipse cx="322" cy="84" rx="46" ry="22" transform="rotate(-55 322 84)"/>
          <ellipse cx="485" cy="78" rx="48" ry="22" transform="rotate(52 485 78)"/>
        </g>
        <circle cx="408" cy="130" r="36" fill="#F472B6" opacity="0.45"/>
        <circle cx="408" cy="130" r="16" fill="#FDE68A" opacity="0.9"/>
      </svg>`
    ),
    koi: writeSvg(
      "art-koi.svg",
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
        <defs>
          <linearGradient id="pond" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0C4A6E"/>
            <stop offset="55%" stop-color="#155E75"/>
            <stop offset="100%" stop-color="#1E3A5F"/>
          </linearGradient>
        </defs>
        <rect width="800" height="450" fill="url(#pond)"/>
        <g fill="#22C55E" opacity="0.58">
          <circle cx="135" cy="115" r="76"/><circle cx="660" cy="340" r="88"/>
          <circle cx="620" cy="95" r="54"/><circle cx="195" cy="365" r="62"/>
        </g>
        <g fill="none" stroke="#FFFFFF" opacity="0.22" stroke-width="2">
          <circle cx="400" cy="225" r="120"/><circle cx="400" cy="225" r="165"/>
        </g>
        <path d="M290 250 Q360 155 460 190 Q415 245 335 280 Z" fill="#FB923C"/>
        <path d="M350 218 Q390 190 420 202 Q395 232 360 238 Z" fill="#FFFFFF"/>
        <path d="M510 315 Q440 280 390 320 Q450 365 520 340 Z" fill="#F8FAFC"/>
        <circle cx="445" cy="322" r="16" fill="#EF4444"/>
        <circle cx="155" cy="100" r="16" fill="#F9A8D4"/>
        <circle cx="665" cy="330" r="18" fill="#FDE68A"/>
      </svg>`
    ),
    pixel: writeSvg(
      "art-pixel.svg",
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
        <rect width="800" height="450" fill="#1E1B4B"/>
        <g>
          <rect x="80" y="160" width="120" height="290" fill="#312E81"/>
          <rect x="240" y="110" width="140" height="340" fill="#4338CA"/>
          <rect x="420" y="180" width="130" height="270" fill="#4F46E5"/>
          <rect x="590" y="130" width="130" height="320" fill="#3730A3"/>
          <rect x="110" y="200" width="24" height="24" fill="#F472B6"/>
          <rect x="150" y="240" width="24" height="24" fill="#22D3EE"/>
          <rect x="275" y="155" width="26" height="26" fill="#FDE047"/>
          <rect x="320" y="155" width="26" height="26" fill="#FDE047"/>
          <rect x="275" y="210" width="26" height="26" fill="#22D3EE"/>
          <rect x="455" y="220" width="28" height="28" fill="#F472B6"/>
          <rect x="625" y="175" width="26" height="26" fill="#34D399"/>
          <rect x="665" y="225" width="26" height="26" fill="#FDE047"/>
          <rect x="0" y="390" width="800" height="60" fill="#0F172A"/>
          <rect x="120" y="360" width="32" height="30" fill="#EC4899"/>
          <rect x="490" y="352" width="38" height="38" fill="#22D3EE"/>
        </g>
      </svg>`
    ),
  };

  return { avatars, banners };
}

// Create playable vector stroke history for "Sunset Neon Dream" (1280x720 coordinate space)
function buildSunsetStrokes() {
  const mkArc = (x0, y0, x1, y1, curve, steps = 18) => {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * curve;
      pts.push({ x: Math.round(x), y: Math.round(y), p: 0.7 + Math.sin(t * Math.PI) * 0.3 });
    }
    return pts;
  };

  const now = Date.now() - 1000 * 60 * 14;
  return [
    {
      id: "st_seed_1",
      layerId: "layer_bg",
      userId: "u_maya",
      userName: "Maya",
      tool: "brush",
      brush: "airbrush",
      color: "#312E81",
      size: 180,
      opacity: 0.7,
      blend: "normal",
      points: mkArc(40, 120, 1240, 130, -30, 22),
      ts: now + 1000,
    },
    {
      id: "st_seed_2",
      layerId: "layer_bg",
      userId: "u_maya",
      userName: "Maya",
      tool: "brush",
      brush: "watercolor",
      color: "#A855F7",
      size: 165,
      opacity: 0.55,
      blend: "normal",
      points: mkArc(20, 290, 1260, 280, -45, 22),
      ts: now + 2600,
    },
    {
      id: "st_seed_3",
      layerId: "layer_bg",
      userId: "u_maya",
      userName: "Maya",
      tool: "brush",
      brush: "watercolor",
      color: "#EC4899",
      size: 150,
      opacity: 0.55,
      blend: "normal",
      points: mkArc(40, 410, 1240, 410, -25, 22),
      ts: now + 4200,
    },
    {
      id: "st_seed_4",
      layerId: "layer_clouds",
      userId: "u_maya",
      userName: "Maya",
      tool: "brush",
      brush: "watercolor",
      color: "#FB7185",
      size: 110,
      opacity: 0.65,
      blend: "normal",
      points: mkArc(110, 260, 470, 240, -68, 20),
      ts: now + 6000,
    },
    {
      id: "st_seed_5",
      layerId: "layer_clouds",
      userId: "u_maya",
      userName: "Maya",
      tool: "brush",
      brush: "neon",
      color: "#F472B6",
      size: 32,
      opacity: 0.85,
      blend: "screen",
      points: mkArc(220, 340, 560, 300, -90, 24),
      ts: now + 8200,
    },
    {
      id: "st_seed_6",
      layerId: "layer_sketch",
      userId: "u_alex",
      userName: "Alex",
      tool: "pen",
      brush: "charcoal",
      color: "#0F172A",
      size: 12,
      opacity: 0.85,
      blend: "normal",
      points: mkArc(0, 490, 1280, 480, -35, 30),
      ts: now + 10400,
    },
    {
      id: "st_seed_7",
      layerId: "layer_clouds",
      userId: "u_alex",
      userName: "Alex",
      tool: "brush",
      brush: "watercolor",
      color: "#6366F1",
      size: 120,
      opacity: 0.52,
      blend: "normal",
      points: mkArc(60, 610, 1220, 600, 18, 24),
      ts: now + 12400,
    },
    {
      id: "st_seed_8",
      layerId: "layer_fx",
      userId: "u_alex",
      userName: "Alex",
      tool: "brush",
      brush: "neon",
      color: "#22D3EE",
      size: 20,
      opacity: 0.9,
      blend: "screen",
      points: mkArc(640, 210, 1080, 95, -55, 22),
      ts: now + 14600,
    },
    {
      id: "st_seed_9",
      layerId: "layer_fx",
      userId: "u_alex",
      userName: "Alex",
      tool: "brush",
      brush: "sparkle",
      color: "#E0F2FE",
      size: 36,
      opacity: 0.95,
      blend: "screen",
      points: mkArc(600, 235, 1140, 80, -45, 24),
      ts: now + 16800,
    },
  ];
}

function createSeedData() {
  const { avatars, banners } = generateArtworkAssets();
  const demoPw = hashPassword("demo1234");
  const now = new Date().toISOString();

  const users = [
    {
      id: "u_maya",
      name: "Maya Lin",
      username: "mayalin",
      email: "maya@duocanvas.app",
      passwordHash: demoPw,
      avatar: avatars.maya,
      banner: banners.sunset,
      bio: "Illustrator & watercolor explorer. Always down for a late-night duo canvas session.",
      specialty: "Watercolor & Glow",
      tags: ["Watercolor", "Glow Brush", "Character Art"],
      verified: true,
      accentColor: "#EC4899",
      hoursPainted: 142,
      likesReceived: 1420,
      simulatedOnline: true,
      presenceStatus: "Available",
      friends: ["u_alex", "u_hana", "u_leo", "u_aria"],
      createdAt: now,
    },
    {
      id: "u_alex",
      name: "Alex Rivera",
      username: "arivera",
      email: "alex@duocanvas.app",
      passwordHash: demoPw,
      avatar: avatars.alex,
      banner: banners.cyber,
      bio: "Cyberpunk skylines, crisp ink linework, and neon lighting fan.",
      specialty: "Neon FX & Cyberpunk",
      tags: ["Neon FX", "Digital Paint", "Sketch"],
      verified: true,
      accentColor: "#22D3EE",
      hoursPainted: 118,
      likesReceived: 980,
      simulatedOnline: true,
      presenceStatus: "In Canvas",
      friends: ["u_maya", "u_leo", "u_noah"],
      createdAt: now,
    },
    {
      id: "u_hana",
      name: "Hana Sato",
      username: "hanasato",
      email: "hana@duocanvas.app",
      passwordHash: demoPw,
      avatar: avatars.hana,
      banner: banners.sakura,
      bio: "Soft botanical washes, spring skies, and cozy slice-of-life studies.",
      specialty: "Watercolor & Ink",
      tags: ["Watercolor", "Sketch"],
      verified: false,
      accentColor: "#F472B6",
      hoursPainted: 94,
      likesReceived: 740,
      simulatedOnline: true,
      presenceStatus: "Available",
      friends: ["u_maya", "u_aria"],
      createdAt: now,
    },
    {
      id: "u_leo",
      name: "Leo Vance",
      username: "leovance",
      email: "leo@duocanvas.app",
      passwordHash: demoPw,
      avatar: avatars.leo,
      banner: banners.cosmic,
      bio: "Painting nebulae, glowing silhouettes, and ambient soundscape art.",
      specialty: "Cosmic Glow",
      tags: ["Neon FX", "Digital Paint"],
      verified: true,
      accentColor: "#8B5CF6",
      hoursPainted: 164,
      likesReceived: 1850,
      simulatedOnline: true,
      presenceStatus: "Idle",
      friends: ["u_maya", "u_alex"],
      createdAt: now,
    },
    {
      id: "u_sofia",
      name: "Sofia Cruz",
      username: "sofiacruz",
      email: "sofia@duocanvas.app",
      passwordHash: demoPw,
      avatar: avatars.sofia,
      banner: banners.botanical,
      bio: "Charcoal sketches, pressed leaves, and calm architectural drawings.",
      specialty: "Botanical Sketch",
      tags: ["Sketch", "Watercolor"],
      verified: false,
      accentColor: "#10B981",
      hoursPainted: 62,
      likesReceived: 430,
      simulatedOnline: true,
      presenceStatus: "Available",
      friends: ["u_aria"],
      createdAt: now,
    },
    {
      id: "u_noah",
      name: "Noah Park",
      username: "noahpark",
      email: "noah@duocanvas.app",
      passwordHash: demoPw,
      avatar: avatars.noah,
      banner: banners.pixel,
      bio: "Isometric city blocks, arcade glow, and retro pixel experiments.",
      specialty: "Pixel Art & Iso",
      tags: ["Pixel Art", "Digital Paint"],
      verified: false,
      accentColor: "#38BDF8",
      hoursPainted: 78,
      likesReceived: 610,
      simulatedOnline: false,
      presenceStatus: "Offline",
      friends: ["u_alex"],
      createdAt: now,
    },
    {
      id: "u_aria",
      name: "Aria Chen",
      username: "ariachen",
      email: "aria@duocanvas.app",
      passwordHash: demoPw,
      avatar: avatars.aria,
      banner: banners.aurora,
      bio: "Color theory nerd. Blending gouache textures with digital aurora palettes.",
      specialty: "Digital Gouache",
      tags: ["Digital Paint", "Neon FX"],
      verified: true,
      accentColor: "#F59E0B",
      hoursPainted: 131,
      likesReceived: 1210,
      simulatedOnline: true,
      presenceStatus: "Available",
      friends: ["u_maya", "u_hana", "u_sofia"],
      createdAt: now,
    },
  ];

  const defaultLayers = [
    { id: "layer_bg", name: "Background Wash", visible: true, opacity: 1, ownerColor: "#6366F1" },
    { id: "layer_sketch", name: "Ink Sketch", visible: true, opacity: 0.9, ownerColor: "#22D3EE" },
    { id: "layer_clouds", name: "Glow Clouds", visible: true, opacity: 1, ownerColor: "#EC4899" },
    { id: "layer_fx", name: "Sparkle FX", visible: true, opacity: 0.85, ownerColor: "#22D3EE" },
  ];

  const canvases = [
    {
      id: "c_sunset",
      title: "Sunset Neon Dream",
      width: 1280,
      height: 720,
      ratioLabel: "16:9 Wide",
      surface: "dark",
      members: ["u_maya", "u_alex"],
      ownerId: "u_maya",
      status: "live",
      likes: 284,
      thumbnail: banners.sunset,
      effects: { particles: true, ripples: true, timelapse: true, glowPulse: false, onionSkin: false },
      layers: defaultLayers,
      strokes: buildSunsetStrokes(),
      redoStack: [],
      updatedAt: now,
      createdAt: now,
    },
    {
      id: "c_koi",
      title: "Sunset Koi Pond",
      width: 1280,
      height: 720,
      ratioLabel: "16:9 Wide",
      surface: "white",
      members: ["u_maya", "u_hana"],
      ownerId: "u_maya",
      status: "live",
      likes: 312,
      thumbnail: banners.koi,
      effects: { particles: true, ripples: true, timelapse: true, glowPulse: false, onionSkin: false },
      layers: [
        { id: "layer_bg", name: "Pond Base", visible: true, opacity: 1, ownerColor: "#22D3EE" },
        { id: "layer_sketch", name: "Koi Linework", visible: true, opacity: 0.95, ownerColor: "#EC4899" },
        { id: "layer_fx", name: "Ripples FX", visible: true, opacity: 0.8, ownerColor: "#6366F1" },
      ],
      strokes: [],
      redoStack: [],
      updatedAt: now,
      createdAt: now,
    },
    {
      id: "c_cyber",
      title: "Cyberpunk Rooftop",
      width: 1280,
      height: 720,
      ratioLabel: "16:9 Wide",
      surface: "dark",
      members: ["u_alex", "u_leo"],
      ownerId: "u_alex",
      status: "completed",
      likes: 412,
      thumbnail: banners.cyber,
      effects: { particles: true, ripples: true, timelapse: true, glowPulse: true, onionSkin: false },
      layers: defaultLayers,
      strokes: [],
      redoStack: [],
      updatedAt: now,
      createdAt: now,
    },
    {
      id: "c_aurora",
      title: "Abstract Aurora",
      width: 1080,
      height: 1080,
      ratioLabel: "1:1 Square",
      surface: "dark",
      members: ["u_maya", "u_aria"],
      ownerId: "u_aria",
      status: "completed",
      likes: 175,
      thumbnail: banners.aurora,
      effects: { particles: true, ripples: true, timelapse: true, glowPulse: false, onionSkin: false },
      layers: defaultLayers,
      strokes: [],
      redoStack: [],
      updatedAt: now,
      createdAt: now,
    },
  ];

  const canvasInvites = [
    {
      id: "inv_1",
      fromId: "u_leo",
      toId: "u_maya",
      title: "Night Market",
      surface: "dark",
      ratioLabel: "16:9 Wide",
      width: 1280,
      height: 720,
      thumbnail: banners.cyber,
      status: "pending",
      createdAt: now,
    },
    {
      id: "inv_2",
      fromId: "u_hana",
      toId: "u_maya",
      title: "Sakura Study",
      surface: "paper",
      ratioLabel: "4:3 Classic",
      width: 1200,
      height: 900,
      thumbnail: banners.sakura,
      status: "pending",
      createdAt: now,
    },
  ];

  const notifications = [
    {
      id: "n_1",
      userId: "u_maya",
      fromId: "u_leo",
      type: "canvas_invite",
      text: "Leo Vance invited you to 'Night Market'",
      read: false,
      createdAt: now,
    },
    {
      id: "n_2",
      userId: "u_maya",
      fromId: "u_hana",
      type: "canvas_invite",
      text: "Hana Sato invited you to 'Sakura Study'",
      read: false,
      createdAt: now,
    },
    {
      id: "n_3",
      userId: "u_maya",
      fromId: "u_alex",
      type: "like",
      text: "Alex Rivera liked 'Sunset Neon Dream'",
      read: false,
      createdAt: now,
    },
  ];

  const messages = {
    c_sunset: [
      {
        id: "m_1",
        userId: "u_alex",
        userName: "Alex Rivera",
        avatar: avatars.alex,
        text: "Love that glow on the clouds!",
        ts: now,
      },
      {
        id: "m_2",
        userId: "u_maya",
        userName: "Maya Lin",
        avatar: avatars.maya,
        text: "Adding stars now ✨",
        ts: now,
      },
    ],
  };

  return {
    users,
    canvases,
    canvasInvites,
    friendRequests: [],
    notifications,
    messages,
    sessions: {},
    meta: { avatars, banners },
  };
}

module.exports = { createSeedData, generateArtworkAssets };
