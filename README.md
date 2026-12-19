# DuoCanvas

Real-time collaborative two-player drawing & painting social web app built with **Node.js**, **Express**, **Socket.io**, **Turso (libSQL)**, **Tailwind CSS**, and **HTML**.

## Features

- **Auth & Profiles** — Register/Sign In with `scrypt`-hashed passwords, customizable avatars, banners, bios, style tags, and cursor accent colors.
- **Explore & Friends** — Discover artists with search & style filters, send/accept friend requests, view online friends, and manage canvas invites.
- **Duo Canvases Dashboard** — Create canvases with ratio presets (`1:1`, `16:9`, `4:3`, `9:16`), 5 surfaces (`Pure White`, `Paper Grain`, `Midnight Dark`, `Dot Grid`, `Blueprint`), and live FX toggles.
- **Live Duo Canvas Studio** — Real-time dual cursors & ripples, 13 drawing/painting tools (including Mirror Symmetry, Flood Wash, Eyedropper, Shapes, Eraser), 6 brush variants with live previews (`Watercolor Bleed`, `Soft Airbrush`, `Textured Dry Brush`, `Neon Glow`, `Charcoal Grain`, `Sparkle Trail`), layers stack, HSV color wheel, Timelapse Replay (`1x`/`2x`/`4x`), 60fps Particle FX, Duo Chat, floating emoji reactions, and PNG export.
- **Turso Database Persistence** — Powered by `@libsql/client` using `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` from `.env` (falls back to local `file:./data/local.db` if `TURSO_DATABASE_URL` is not configured).

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables — copy `.env.example` to `.env` and add your Turso credentials:
   ```env
   TURSO_DATABASE_URL=libsql://your-database-name.turso.io
   TURSO_AUTH_TOKEN=your-turso-auth-token
   PORT=3000
   ```

3. Build Tailwind CSS (already built in `public/css/app.css`, rebuild after style changes):
   ```bash
   npm run build:css
   ```

4. Start the server:
   ```bash
   npm start
   ```

5. Open **http://localhost:3000**.

## Demo Accounts (auto-seeded on first run)

- **Maya Lin:** `maya@duocanvas.app` / `demo1234`
- **Alex Rivera:** `alex@duocanvas.app` / `demo1234`
