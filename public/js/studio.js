(() => {
  document.getElementById("studioLogo").innerHTML = DC.logoSvg(28);

  const pathParts = window.location.pathname.split("/").filter(Boolean);
  const canvasId = pathParts[1] || "";

  const state = {
    me: null,
    canvas: null,
    layers: [],
    activeLayerId: null,
    strokes: [],
    participants: [],
    socket: null,
    // Tool & brush settings
    tool: "watercolor",
    brushTab: "paint",
    brushVariant: "watercolor",
    shapeType: "line",
    size: 28,
    opacity: 0.76,
    smoothing: 0.65,
    blend: "normal",
    symmetry: false,
    color: "#EC4899",
    secondaryColor: "#22D3EE",
    hue: 330,
    sat: 0.7,
    val: 0.92,
    zoom: 1,
    panX: 0,
    panY: 0,
    // Drawing state
    isDrawing: false,
    currentStroke: null,
    liveRemoteStrokes: new Map(),
    shapeStart: null,
    lastCursorEmit: 0,
    replaying: false,
    // FX
    effects: { particles: true, ripples: true, timelapse: true, glowPulse: false, onionSkin: false },
    particles: [],
    glowPhase: 0,
  };

  // Offscreen per-layer canvases keyed by layerId
  const layerBuffers = new Map();

  const mainCanvas = document.getElementById("mainCanvas");
  const mainCtx = mainCanvas.getContext("2d");
  const onionCanvas = document.getElementById("onionCanvas");
  const onionCtx = onionCanvas.getContext("2d");
  const previewCanvas = document.getElementById("previewCanvas");
  const previewCtx = previewCanvas.getContext("2d");
  const fxCanvas = document.getElementById("fxCanvas");
  const fxCtx = fxCanvas.getContext("2d");
  const artboardWrap = document.getElementById("artboardWrap");
  const artboardFrame = document.getElementById("artboardFrame");
  const cursorsLayer = document.getElementById("cursorsLayer");

  // ==========================================
  // TOOLS & BRUSH VARIANTS DEFINITIONS
  // ==========================================
  const TOOLS = [
    { id: "select", title: "Pan / Move (Space)", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><path d="m4 4 7 16 2.5-6.5L20 11 4 4Z"/></svg>` },
    { id: "pencil", title: "Pencil", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>` },
    { id: "pen", title: "Ink Pen", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><path d="M12 19l7-7 3 3-7 7-3-3Z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5Z"/></svg>` },
    { id: "brush", title: "Soft Brush", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><path d="m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/></svg>` },
    { id: "watercolor", title: "Watercolor Brush", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>` },
    { id: "airbrush", title: "Airbrush / Spray", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><circle cx="12" cy="12" r="2"/><circle cx="7" cy="9" r="1"/><circle cx="17" cy="9" r="1"/><circle cx="7" cy="15" r="1"/><circle cx="17" cy="15" r="1"/><circle cx="12" cy="6" r="1"/><circle cx="12" cy="18" r="1"/></svg>` },
    { id: "highlighter", title: "Highlighter", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>` },
    { id: "fill", title: "Paint Bucket (Layer Wash)", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z"/><path d="m5 2 5 5"/><path d="M2 13h15"/><path d="M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4Z"/></svg>` },
    { id: "eraser", title: "Eraser (E)", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>` },
    { id: "eyedropper", title: "Eyedropper (I)", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/></svg>` },
    { id: "shape", title: "Shapes (Line / Rect / Circle)", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>` },
    { id: "smudge", title: "Smudge Blend", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><path d="M12 12a3 3 0 0 1 3-3c2.5 0 4 2 4 4 0 4-3.5 7-7 7s-7-3-7-7c0-5 4-9 9-9"/></svg>` },
    { id: "symmetry", title: "Toggle Mirror Symmetry", isToggle: true, icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-[18px] h-[18px]"><path d="M12 3v18"/><path d="m8 7-5 5 5 5V7Z"/><path d="m16 7 5 5-5 5V7Z"/></svg>` },
  ];

  const BRUSH_VARIANTS = [
    { id: "watercolor", name: "Watercolor Bleed", cat: "paint", color: "#EC4899" },
    { id: "airbrush", name: "Soft Airbrush", cat: "paint", color: "#E2E8F0" },
    { id: "drybrush", name: "Textured Dry Brush", cat: "texture", color: "#F8FAFC" },
    { id: "neon", name: "Neon Glow", cat: "fx", color: "#22D3EE" },
    { id: "charcoal", name: "Charcoal Grain", cat: "texture", color: "#CBD5E1" },
    { id: "sparkle", name: "Sparkle Trail", cat: "fx", color: "#F472B6" },
  ];

  function renderToolDock() {
    const dock = document.getElementById("toolDock");
    dock.innerHTML = TOOLS.map((t) => {
      const active = t.isToggle ? state.symmetry : state.tool === t.id;
      return `<button type="button" data-tool="${t.id}" title="${t.title}" class="tool-btn w-9 h-9 rounded-xl flex items-center justify-center transition ${
        active ? "active" : "text-muted hover:text-ink hover:bg-surface-2"
      }">${t.icon}</button>`;
    }).join("");

    dock.querySelectorAll("[data-tool]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.tool;
        if (id === "symmetry") {
          state.symmetry = !state.symmetry;
          DC.toast(`Mirror Symmetry ${state.symmetry ? "ON" : "OFF"}`, state.symmetry ? "success" : "info");
          renderToolDock();
          return;
        }
        state.tool = id;
        if (id === "watercolor") state.brushVariant = "watercolor";
        else if (id === "airbrush") state.brushVariant = "airbrush";
        else if (id === "pencil") state.brushVariant = "charcoal";
        else if (id === "pen") state.brushVariant = "neon";
        document.getElementById("shapeOptions").classList.toggle("hidden", id !== "shape");
        renderToolDock();
        renderBrushVariants();
      });
    });
  }

  function drawBrushPreview(canvas, variant) {
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const pts = [];
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      pts.push({
        x: 10 + t * (w - 20),
        y: h / 2 + Math.sin(t * Math.PI * 2) * 7,
      });
    }

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (variant.id === "watercolor") {
      const grad = ctx.createLinearGradient(10, 0, w - 10, 0);
      grad.addColorStop(0, "#6366F1");
      grad.addColorStop(0.55, "#EC4899");
      grad.addColorStop(1, "#F472B6");
      ctx.strokeStyle = grad;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 11;
      ctx.shadowBlur = 10;
      ctx.shadowColor = "#EC4899";
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
    } else if (variant.id === "airbrush") {
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 10;
      ctx.shadowBlur = 14;
      ctx.shadowColor = "#FFFFFF";
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
    } else if (variant.id === "neon") {
      ctx.strokeStyle = "#22D3EE";
      ctx.lineWidth = 4;
      ctx.shadowBlur = 16;
      ctx.shadowColor = "#22D3EE";
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.strokeStyle = "#E0F2FE";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else if (variant.id === "sparkle") {
      ctx.strokeStyle = "#F472B6";
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2;
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.globalAlpha = 1;
      pts.forEach((p, i) => {
        if (i % 2 === 0) {
          ctx.fillStyle = i % 4 === 0 ? "#FDE047" : "#F472B6";
          ctx.beginPath();
          ctx.arc(p.x + (Math.random() - 0.5) * 6, p.y + (Math.random() - 0.5) * 10, Math.random() * 2 + 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    } else {
      // charcoal / drybrush
      ctx.fillStyle = "#CBD5E1";
      pts.forEach((p, i) => {
        const count = variant.id === "charcoal" ? 10 : 7;
        for (let j = 0; j < count; j++) {
          ctx.globalAlpha = Math.random() * 0.6 + 0.15;
          ctx.fillRect(p.x + (Math.random() - 0.5) * 5, p.y + (Math.random() - 0.5) * 7, 1.5 + Math.random() * 2, 1.2);
        }
      });
    }
    ctx.restore();
  }

  function renderBrushVariants() {
    const list = document.getElementById("brushVariantsList");
    const ordered = BRUSH_VARIANTS.filter((b) =>
      state.brushTab === "paint" ? true : b.cat === state.brushTab
    );
    list.innerHTML = ordered
      .map(
        (b) => `
      <button type="button" data-variant="${b.id}" class="brush-card w-full p-2 rounded-xl border text-left transition ${
          state.brushVariant === b.id
            ? "active"
            : "border-border bg-obsidian/65 hover:border-border-light"
        }">
        <canvas width="176" height="28" class="w-full h-7 block" data-preview="${b.id}"></canvas>
        <div class="text-[11px] font-semibold text-ink mt-1 px-1">${b.name}</div>
      </button>`
      )
      .join("");

    list.querySelectorAll("[data-preview]").forEach((cv) => {
      const v = BRUSH_VARIANTS.find((b) => b.id === cv.dataset.preview);
      if (v) drawBrushPreview(cv, v);
    });
    list.querySelectorAll("[data-variant]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.brushVariant = btn.dataset.variant;
        if (state.tool === "eraser" || state.tool === "select" || state.tool === "eyedropper") {
          state.tool = "brush";
          renderToolDock();
        }
        renderBrushVariants();
      })
    );
  }

  document.querySelectorAll(".btab-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.brushTab = btn.dataset.btab;
      document.querySelectorAll(".btab-btn").forEach((x) => {
        const active = x.dataset.btab === state.brushTab;
        x.className = active
          ? "btab-btn py-1 text-[11px] font-semibold rounded-lg text-ink bg-surface-2 border border-border-light transition"
          : "btab-btn py-1 text-[11px] font-semibold rounded-lg text-muted hover:text-ink transition";
      });
      renderBrushVariants();
    })
  );

  // ==========================================
  // SLIDERS & BLEND MODES
  // ==========================================
  document.getElementById("sizeSlider").addEventListener("input", (e) => {
    state.size = Number(e.target.value);
    document.getElementById("sizeVal").textContent = `${state.size} px`;
  });
  document.getElementById("opacitySlider").addEventListener("input", (e) => {
    state.opacity = Number(e.target.value) / 100;
    document.getElementById("opacityVal").textContent = `${e.target.value}%`;
  });
  document.getElementById("smoothSlider").addEventListener("input", (e) => {
    state.smoothing = Number(e.target.value) / 100;
    document.getElementById("smoothVal").textContent = `${e.target.value}%`;
  });

  document.querySelectorAll(".blend-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.blend = btn.dataset.blend;
      document.querySelectorAll(".blend-btn").forEach((x) => {
        const active = x.dataset.blend === state.blend;
        x.className = active
          ? "blend-btn py-1.5 rounded-lg text-[10px] font-semibold border border-indigoAccent/60 bg-indigoAccent/20 text-ink"
          : "blend-btn py-1.5 rounded-lg text-[10px] font-semibold border border-border bg-obsidian text-muted hover:text-ink";
      });
    })
  );

  document.querySelectorAll(".shape-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.shapeType = btn.dataset.shape;
      document.querySelectorAll(".shape-btn").forEach((x) => {
        const active = x.dataset.shape === state.shapeType;
        x.className = active
          ? "shape-btn py-1 rounded-lg text-[10px] font-semibold border border-indigoAccent bg-indigoAccent/20 text-ink"
          : "shape-btn py-1 rounded-lg text-[10px] font-semibold border border-border bg-obsidian text-muted";
      });
    })
  );

  // ==========================================
  // CUSTOM HSV COLOR WHEEL + SV SQUARE
  // ==========================================
  const wheelCv = document.getElementById("colorWheelCanvas");
  const wheelCtx = wheelCv.getContext("2d");
  const svCv = document.getElementById("svSquareCanvas");
  const svCtx = svCv.getContext("2d");

  function hsvToHex(h, s, v) {
    const f = (n, k = (n + h / 60) % 6) => v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
    const toHex = (x) => Math.round(x * 255).toString(16).padStart(2, "0");
    return `#${toHex(f(5))}${toHex(f(3))}${toHex(f(1))}`.toUpperCase();
  }

  function hexToHsv(hex) {
    const c = hex.replace("#", "");
    if (c.length !== 6) return { h: 330, s: 0.7, v: 0.9 };
    const r = parseInt(c.slice(0, 2), 16) / 255;
    const g = parseInt(c.slice(2, 4), 16) / 255;
    const b = parseInt(c.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (max === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    return { h, s: max === 0 ? 0 : d / max, v: max };
  }

  function drawColorWheel() {
    const cx = wheelCv.width / 2;
    const cy = wheelCv.height / 2;
    const outer = 84;
    const inner = 66;
    wheelCtx.clearRect(0, 0, wheelCv.width, wheelCv.height);
    for (let deg = 0; deg < 360; deg++) {
      const start = ((deg - 1) * Math.PI) / 180;
      const end = ((deg + 1) * Math.PI) / 180;
      wheelCtx.beginPath();
      wheelCtx.arc(cx, cy, (outer + inner) / 2, start, end);
      wheelCtx.strokeStyle = `hsl(${deg}, 100%, 50%)`;
      wheelCtx.lineWidth = outer - inner;
      wheelCtx.stroke();
    }
    // Indicator ring
    const rad = (state.hue * Math.PI) / 180;
    const ix = cx + Math.cos(rad) * ((outer + inner) / 2);
    const iy = cy + Math.sin(rad) * ((outer + inner) / 2);
    wheelCtx.beginPath();
    wheelCtx.arc(ix, iy, 6.5, 0, Math.PI * 2);
    wheelCtx.strokeStyle = "#FFFFFF";
    wheelCtx.lineWidth = 2.5;
    wheelCtx.stroke();
  }

  function drawSvSquare() {
    const w = svCv.width;
    const h = svCv.height;
    svCtx.fillStyle = `hsl(${state.hue}, 100%, 50%)`;
    svCtx.fillRect(0, 0, w, h);

    const gWhite = svCtx.createLinearGradient(0, 0, w, 0);
    gWhite.addColorStop(0, "#FFFFFF");
    gWhite.addColorStop(1, "rgba(255,255,255,0)");
    svCtx.fillStyle = gWhite;
    svCtx.fillRect(0, 0, w, h);

    const gBlack = svCtx.createLinearGradient(0, 0, 0, h);
    gBlack.addColorStop(0, "rgba(0,0,0,0)");
    gBlack.addColorStop(1, "#000000");
    svCtx.fillStyle = gBlack;
    svCtx.fillRect(0, 0, w, h);

    const px = state.sat * w;
    const py = (1 - state.val) * h;
    svCtx.beginPath();
    svCtx.arc(px, py, 5, 0, Math.PI * 2);
    svCtx.strokeStyle = "#FFFFFF";
    svCtx.lineWidth = 2;
    svCtx.stroke();
  }

  function setColorHex(hex, updateHsv = true) {
    state.color = hex;
    document.getElementById("primarySwatch").style.background = hex;
    const mDot = document.getElementById("mobileColorDot");
    if (mDot) mDot.style.background = hex;
    document.getElementById("hexInput").value = hex;
    if (updateHsv) {
      const hsv = hexToHsv(hex);
      state.hue = hsv.h;
      state.sat = hsv.s;
      state.val = hsv.v;
    }
    drawColorWheel();
    drawSvSquare();
  }

  let dragWheel = false;
  let dragSv = false;

  const updateWheelFromEvent = (e) => {
    const rect = wheelCv.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    let deg = (Math.atan2(y, x) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    state.hue = deg;
    setColorHex(hsvToHex(state.hue, state.sat, state.val), false);
  };
  const updateSvFromEvent = (e) => {
    const rect = svCv.getBoundingClientRect();
    state.sat = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    state.val = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    setColorHex(hsvToHex(state.hue, state.sat, state.val), false);
  };

  wheelCv.addEventListener("pointerdown", (e) => {
    dragWheel = true;
    updateWheelFromEvent(e);
  });
  svCv.addEventListener("pointerdown", (e) => {
    dragSv = true;
    updateSvFromEvent(e);
  });
  window.addEventListener("pointermove", (e) => {
    if (dragWheel) updateWheelFromEvent(e);
    if (dragSv) updateSvFromEvent(e);
  });
  window.addEventListener("pointerup", () => {
    dragWheel = false;
    dragSv = false;
  });

  document.getElementById("hexInput").addEventListener("change", (e) => {
    const val = e.target.value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(val)) setColorHex(val.toUpperCase());
  });
  document.getElementById("secondarySwatch").addEventListener("click", () => {
    const tmp = state.color;
    setColorHex(state.secondaryColor);
    state.secondaryColor = tmp;
    document.getElementById("secondarySwatch").style.background = state.secondaryColor;
  });

  const QUICK_PALETTE = ["#EC4899", "#22D3EE", "#6366F1", "#F59E0B", "#22C55E", "#F8FAFC"];
  const quickSwatches = document.getElementById("quickSwatches");
  quickSwatches.innerHTML = QUICK_PALETTE.map(
    (c) => `<button type="button" data-qcolor="${c}" class="w-4 h-4 rounded-full border border-white/20 hover:scale-125 transition" style="background:${c}"></button>`
  ).join("");
  quickSwatches.querySelectorAll("[data-qcolor]").forEach((b) =>
    b.addEventListener("click", () => setColorHex(b.dataset.qcolor))
  );

  // ==========================================
  // MULTI-LAYER RENDERING ENGINE
  // ==========================================
  function ensureLayerBuffer(layerId) {
    let cv = layerBuffers.get(layerId);
    if (!cv || cv.width !== mainCanvas.width || cv.height !== mainCanvas.height) {
      cv = document.createElement("canvas");
      cv.width = mainCanvas.width;
      cv.height = mainCanvas.height;
      layerBuffers.set(layerId, cv);
    }
    return cv;
  }

  function renderStrokeOnCtx(ctx, stroke, maxPoints = null, mirrorWidth = null) {
    if (!stroke) return;
    if (stroke.tool === "fill") {
      ctx.save();
      ctx.globalAlpha = stroke.opacity ?? 0.65;
      ctx.fillStyle = stroke.color || "#6366F1";
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
      return;
    }

    const drawSingle = (pts, flipX = false) => {
      if (!pts || pts.length === 0) return;
      const mapPt = (p) => (flipX && mirrorWidth ? { x: mirrorWidth - p.x, y: p.y } : p);

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (stroke.tool === "eraser") {
        ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = 1;
      } else if (stroke.blend === "screen") {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = stroke.opacity ?? 0.85;
      } else if (stroke.blend === "multiply") {
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = stroke.opacity ?? 0.85;
      } else {
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = stroke.opacity ?? 0.8;
      }

      if (stroke.tool === "shape" && pts.length >= 2) {
        const a = mapPt(pts[0]);
        const b = mapPt(pts[pts.length - 1]);
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.size;
        ctx.beginPath();
        if (stroke.shapeType === "rect") {
          ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
        } else if (stroke.shapeType === "circle") {
          const rx = Math.abs(b.x - a.x) / 2;
          const ry = Math.abs(b.y - a.y) / 2;
          ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      const brush = stroke.brush || "watercolor";
      if (brush === "sparkle") {
        const step = 1;
        for (let i = 0; i < pts.length; i += step) {
          const p = mapPt(pts[i]);
          const seed = Math.sin(i * 12.9898 + p.x * 0.01) * 43758.5453;
          const r1 = seed - Math.floor(seed);
          const r2 = Math.sin(i * 78.233) * 43758.5453;
          const rand2 = r2 - Math.floor(r2);
          const spread = stroke.size * 1.1;
          const sx = p.x + (r1 - 0.5) * spread;
          const sy = p.y + (rand2 - 0.5) * spread;
          const sr = Math.max(1.5, stroke.size * 0.14 * (0.4 + r1));
          ctx.fillStyle = stroke.color;
          ctx.shadowBlur = 14;
          ctx.shadowColor = stroke.color;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
          if (i % 4 === 0) {
            ctx.fillRect(sx - sr * 2.2, sy - 0.8, sr * 4.4, 1.6);
            ctx.fillRect(sx - 0.8, sy - sr * 2.2, 1.6, sr * 4.4);
          }
        }
      } else if (brush === "charcoal" || brush === "drybrush") {
        ctx.fillStyle = stroke.color;
        for (let i = 1; i < pts.length; i++) {
          const p0 = mapPt(pts[i - 1]);
          const p1 = mapPt(pts[i]);
          const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
          const steps = Math.max(1, Math.floor(dist / 3));
          for (let s = 0; s <= steps; s++) {
            const x = p0.x + ((p1.x - p0.x) * s) / steps;
            const y = p0.y + ((p1.y - p0.y) * s) / steps;
            const dots = brush === "charcoal" ? 8 : 5;
            for (let d = 0; d < dots; d++) {
              const ang = (i * 1.7 + s * 0.9 + d * 2.3) % (Math.PI * 2);
              const rad = (((i + s + d) * 19) % 100) / 100 * (stroke.size * 0.5);
              ctx.globalAlpha = (stroke.opacity ?? 0.7) * 0.35;
              ctx.fillRect(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad, 2.2, 2.2);
            }
          }
        }
      } else {
        // Smooth curve brushes: watercolor, airbrush, neon, highlighter, smudge
        ctx.strokeStyle = stroke.color;
        ctx.fillStyle = stroke.color;
        if (brush === "neon") {
          ctx.shadowBlur = Math.max(16, stroke.size * 1.2);
          ctx.shadowColor = stroke.color;
        } else if (brush === "airbrush") {
          ctx.shadowBlur = Math.max(18, stroke.size * 0.9);
          ctx.shadowColor = stroke.color;
          ctx.globalAlpha = (stroke.opacity ?? 0.5) * 0.45;
        } else if (brush === "watercolor") {
          ctx.shadowBlur = Math.max(8, stroke.size * 0.35);
          ctx.shadowColor = stroke.color;
          ctx.globalAlpha = (stroke.opacity ?? 0.65) * 0.62;
        } else if (stroke.tool === "highlighter") {
          ctx.globalAlpha = 0.28;
        } else if (stroke.tool === "smudge") {
          ctx.shadowBlur = stroke.size * 0.8;
          ctx.shadowColor = stroke.color;
          ctx.globalAlpha = 0.2;
        }

        ctx.lineWidth = stroke.size;
        ctx.beginPath();
        if (pts.length === 1) {
          const p = mapPt(pts[0]);
          ctx.arc(p.x, p.y, stroke.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const first = mapPt(pts[0]);
          ctx.moveTo(first.x, first.y);
          for (let i = 1; i < pts.length - 1; i++) {
            const p = mapPt(pts[i]);
            const next = mapPt(pts[i + 1]);
            const mx = (p.x + next.x) / 2;
            const my = (p.y + next.y) / 2;
            ctx.quadraticCurveTo(p.x, p.y, mx, my);
          }
          const last = mapPt(pts[pts.length - 1]);
          ctx.lineTo(last.x, last.y);
          ctx.stroke();

          if (brush === "neon" && stroke.tool !== "eraser") {
            ctx.strokeStyle = "#FFFFFF";
            ctx.globalAlpha = 0.72;
            ctx.lineWidth = Math.max(1.5, stroke.size * 0.26);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    };

    const pts = maxPoints !== null ? (stroke.points || []).slice(0, maxPoints) : stroke.points || [];
    drawSingle(pts, false);
    if (stroke.symmetry) drawSingle(pts, true);
  }

  function redrawAllLayers(strokeLimit = null) {
    layerBuffers.forEach((cv) => {
      cv.getContext("2d").clearRect(0, 0, cv.width, cv.height);
    });

    const list = strokeLimit !== null ? state.strokes.slice(0, strokeLimit) : state.strokes;
    for (const s of list) {
      const targetLayer = layerBuffers.has(s.layerId) ? s.layerId : state.layers[0]?.id;
      if (!targetLayer) continue;
      const cv = ensureLayerBuffer(targetLayer);
      renderStrokeOnCtx(cv.getContext("2d"), s, null, mainCanvas.width);
    }

    // Active remote in-progress strokes
    for (const rs of state.liveRemoteStrokes.values()) {
      const targetLayer = layerBuffers.has(rs.layerId) ? rs.layerId : state.layers[0]?.id;
      if (!targetLayer) continue;
      renderStrokeOnCtx(ensureLayerBuffer(targetLayer).getContext("2d"), rs, null, mainCanvas.width);
    }

    compositeMain();
  }

  function compositeMain() {
    mainCtx.clearRect(0, 0, mainCanvas.width, mainCanvas.height);
    for (const layer of state.layers) {
      if (!layer.visible) continue;
      const cv = layerBuffers.get(layer.id);
      if (!cv) continue;
      mainCtx.save();
      mainCtx.globalAlpha = layer.opacity ?? 1;
      mainCtx.drawImage(cv, 0, 0);
      mainCtx.restore();
    }
    if (state.currentStroke && state.currentStroke.tool !== "shape") {
      previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      renderStrokeOnCtx(previewCtx, state.currentStroke, null, mainCanvas.width);
    }
    // Copy subtle ghost to onion skin if enabled
    if (state.effects.onionSkin) {
      onionCtx.clearRect(0, 0, onionCanvas.width, onionCanvas.height);
      onionCtx.globalAlpha = 0.2;
      onionCtx.drawImage(mainCanvas, 0, 0);
    }
  }

  // ==========================================
  // LAYERS UI
  // ==========================================
  function renderLayers() {
    const el = document.getElementById("layersList");
    const reversed = [...state.layers].reverse();
    el.innerHTML = reversed
      .map((l) => {
        const active = l.id === state.activeLayerId;
        return `
        <div data-layer-id="${l.id}" class="flex items-center gap-2 px-2 py-1.5 rounded-xl border cursor-pointer transition ${
          active
            ? "bg-indigoAccent/18 border-indigoAccent/55"
            : "bg-obsidian/60 border-border hover:border-border-light"
        }">
          <button type="button" data-eye="${l.id}" title="Toggle visibility" class="text-muted hover:text-ink transition ${
            l.visible ? "" : "opacity-35"
          }">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="w-3.5 h-3.5"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <div class="w-7 h-7 rounded-md layer-checker border border-white/10 shrink-0"></div>
          <div class="flex-1 min-w-0">
            <div class="text-[11px] font-semibold text-ink truncate">${DC.esc(l.name)}</div>
            <div class="text-[10px] text-muted">${Math.round((l.opacity ?? 1) * 100)}%</div>
          </div>
          <span class="w-2 h-2 rounded-full shrink-0" style="background:${DC.esc(l.ownerColor || "#EC4899")}"></span>
          ${
            state.layers.length > 1
              ? `<button type="button" data-del-layer="${l.id}" class="text-dim hover:text-pinkAccent text-xs leading-none">×</button>`
              : ""
          }
        </div>`;
      })
      .join("");

    el.querySelectorAll("[data-layer-id]").forEach((row) =>
      row.addEventListener("click", (e) => {
        if (e.target.closest("[data-eye]") || e.target.closest("[data-del-layer]")) return;
        state.activeLayerId = row.dataset.layerId;
        renderLayers();
      })
    );
    el.querySelectorAll("[data-eye]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const l = state.layers.find((x) => x.id === btn.dataset.eye);
        if (!l) return;
        l.visible = !l.visible;
        renderLayers();
        compositeMain();
        state.socket?.emit("layer:update", { canvasId, layerId: l.id, patch: { visible: l.visible } });
      })
    );
    el.querySelectorAll("[data-del-layer]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.socket?.emit("layer:delete", { canvasId, layerId: btn.dataset.delLayer });
      })
    );
  }

  document.getElementById("addLayerBtn").addEventListener("click", () => {
    const layer = {
      id: `layer_${Date.now().toString(36)}`,
      name: `Layer ${state.layers.length + 1}`,
      visible: true,
      opacity: 1,
      ownerColor: state.me?.accentColor || "#EC4899",
    };
    state.layers.push(layer);
    state.activeLayerId = layer.id;
    ensureLayerBuffer(layer.id);
    renderLayers();
    state.socket?.emit("layer:add", { canvasId, layer });
  });

  // ==========================================
  // VIEWPORT FIT, ZOOM & POINTER COORDS
  // ==========================================
  function fitArtboard() {
    const vp = document.getElementById("canvasViewport");
    const isMobile = window.innerWidth < 1024;
    const maxW = Math.max(120, vp.clientWidth - (isMobile ? 12 : 40));
    const maxH = Math.max(120, vp.clientHeight - (isMobile ? 20 : 76));
    const cw = state.canvas?.width || 1280;
    const ch = state.canvas?.height || 720;
    const scale = Math.min(maxW / cw, maxH / ch, 1);
    artboardFrame.style.width = `${Math.round(cw * scale)}px`;
    artboardFrame.style.height = `${Math.round(ch * scale)}px`;
    applyZoom();
  }

  function applyZoom() {
    artboardWrap.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
    document.getElementById("zoomLabel").textContent = `${Math.round(state.zoom * 100)}%`;
  }

  document.getElementById("zoomInBtn").addEventListener("click", () => {
    state.zoom = Math.min(2.5, +(state.zoom + 0.15).toFixed(2));
    applyZoom();
  });
  document.getElementById("zoomOutBtn").addEventListener("click", () => {
    state.zoom = Math.max(0.45, +(state.zoom - 0.15).toFixed(2));
    applyZoom();
  });

  function getCanvasCoords(e) {
    const rect = mainCanvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * mainCanvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * mainCanvas.height;
    return {
      x: Math.round(x),
      y: Math.round(y),
      nx: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      ny: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  }

  // ==========================================
  // 60FPS PARTICLE FX & GLOW PULSE OVERLAY
  // ==========================================
  function spawnParticles(x, y, color, count = 4) {
    if (!state.effects.particles) return;
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x: x + (Math.random() - 0.5) * state.size * 0.6,
        y: y + (Math.random() - 0.5) * state.size * 0.6,
        vx: (Math.random() - 0.5) * 2.4,
        vy: -Math.random() * 2.2 - 0.4,
        r: Math.random() * 3.5 + 1.2,
        life: 1,
        color,
      });
    }
  }

  function spawnRipple(nx, ny, color = "#EC4899") {
    if (!state.effects.ripples) return;
    const el = document.createElement("div");
    el.className = "absolute w-8 h-8 rounded-full border-2 animate-ripple-out pointer-events-none";
    el.style.left = `${nx * 100}%`;
    el.style.top = `${ny * 100}%`;
    el.style.borderColor = color;
    cursorsLayer.appendChild(el);
    setTimeout(() => el.remove(), 680);
  }

  function animateFxLoop() {
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);

    if (state.effects.glowPulse) {
      state.glowPhase += 0.04;
      artboardFrame.style.boxShadow = `0 0 ${24 + Math.sin(state.glowPhase) * 14}px -2px rgba(99,102,241,0.5), 0 0 ${20 + Math.cos(state.glowPhase) * 10}px -4px rgba(236,72,153,0.45)`;
    } else {
      artboardFrame.style.boxShadow = "";
    }

    if (state.particles.length > 0) {
      state.particles = state.particles.filter((p) => p.life > 0.03);
      for (const p of state.particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.035;
        if (p.life <= 0) continue;
        fxCtx.save();
        fxCtx.globalAlpha = Math.max(0, p.life);
        fxCtx.fillStyle = p.color;
        fxCtx.shadowBlur = 12;
        fxCtx.shadowColor = p.color;
        fxCtx.beginPath();
        fxCtx.arc(p.x, p.y, Math.max(0.1, p.r * p.life), 0, Math.PI * 2);
        fxCtx.fill();
        fxCtx.restore();
      }
    }
    requestAnimationFrame(animateFxLoop);
  }
  requestAnimationFrame(animateFxLoop);

  // ==========================================
  // POINTER DRAWING HANDLERS
  // ==========================================
  let panStart = null;

  artboardFrame.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || state.replaying) return;
    const { x, y, nx, ny } = getCanvasCoords(e);

    if (state.tool === "select") {
      panStart = { cx: e.clientX, cy: e.clientY, px: state.panX, py: state.panY };
      artboardFrame.setPointerCapture(e.pointerId);
      return;
    }

    if (state.tool === "eyedropper") {
      const px = mainCtx.getImageData(Math.max(0, Math.min(mainCanvas.width - 1, x)), Math.max(0, Math.min(mainCanvas.height - 1, y)), 1, 1).data;
      if (px[3] > 0) {
        const hex = `#${[px[0], px[1], px[2]].map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
        setColorHex(hex);
        DC.toast(`Picked ${hex}`);
      }
      state.tool = "brush";
      renderToolDock();
      return;
    }

    if (state.tool === "fill") {
      const fillStroke = {
        id: `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        layerId: state.activeLayerId,
        tool: "fill",
        color: state.color,
        opacity: state.opacity,
        points: [{ x, y }],
      };
      state.strokes.push(fillStroke);
      renderStrokeOnCtx(ensureLayerBuffer(state.activeLayerId).getContext("2d"), fillStroke, null, mainCanvas.width);
      compositeMain();
      spawnRipple(nx, ny, state.color);
      state.socket?.emit("stroke:end", { canvasId, stroke: fillStroke });
      return;
    }

    state.isDrawing = true;
    artboardFrame.setPointerCapture(e.pointerId);

    spawnRipple(nx, ny, state.me?.accentColor || "#EC4899");
    state.socket?.emit("cursor:ripple", { canvasId, x: nx, y: ny, color: state.me?.accentColor || "#EC4899" });

    const stroke = {
      id: `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      layerId: state.activeLayerId,
      tool: state.tool,
      brush: state.brushVariant,
      shapeType: state.shapeType,
      color: state.tool === "eraser" ? "#000000" : state.color,
      size: state.tool === "highlighter" ? Math.max(22, state.size * 1.4) : state.size,
      opacity: state.opacity,
      blend: state.blend,
      symmetry: state.symmetry,
      points: [{ x, y }],
    };
    state.currentStroke = stroke;
    spawnParticles(x, y, state.color, 3);
    state.socket?.emit("stroke:start", { canvasId, stroke });
  });

  artboardFrame.addEventListener("pointermove", (e) => {
    const { x, y, nx, ny } = getCanvasCoords(e);

    // Throttled live cursor broadcast
    const now = performance.now();
    if (now - state.lastCursorEmit > 35) {
      state.lastCursorEmit = now;
      state.socket?.emit("cursor:move", {
        canvasId,
        x: nx,
        y: ny,
        tool: state.tool,
        drawing: state.isDrawing,
      });
    }

    if (panStart) {
      state.panX = panStart.px + (e.clientX - panStart.cx);
      state.panY = panStart.py + (e.clientY - panStart.cy);
      applyZoom();
      return;
    }

    if (!state.isDrawing || !state.currentStroke) return;

    const pts = state.currentStroke.points;
    const prev = pts[pts.length - 1];
    // Optional smoothing lerp
    const k = state.smoothing * 0.6;
    const sx = prev ? Math.round(prev.x * k + x * (1 - k)) : x;
    const sy = prev ? Math.round(prev.y * k + y * (1 - k)) : y;

    if (state.currentStroke.tool === "shape") {
      state.currentStroke.points = [pts[0], { x, y }];
      previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      renderStrokeOnCtx(previewCtx, state.currentStroke, null, mainCanvas.width);
      return;
    }

    pts.push({ x: sx, y: sy });
    previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    renderStrokeOnCtx(previewCtx, state.currentStroke, null, mainCanvas.width);
    spawnParticles(sx, sy, state.color, state.brushVariant === "sparkle" ? 5 : 2);

    state.socket?.emit("stroke:point", {
      canvasId,
      strokeId: state.currentStroke.id,
      point: { x: sx, y: sy },
    });
  });

  function finishStroke() {
    panStart = null;
    if (!state.isDrawing || !state.currentStroke) return;
    state.isDrawing = false;

    const stroke = state.currentStroke;
    state.currentStroke = null;
    previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);

    state.strokes.push(stroke);
    const layerCv = ensureLayerBuffer(stroke.layerId);
    renderStrokeOnCtx(layerCv.getContext("2d"), stroke, null, mainCanvas.width);
    compositeMain();

    state.socket?.emit("stroke:end", { canvasId, stroke });
  }

  artboardFrame.addEventListener("pointerup", finishStroke);
  artboardFrame.addEventListener("pointercancel", finishStroke);

  // ==========================================
  // REMOTE CURSORS
  // ==========================================
  const remoteCursorEls = new Map();

  function updateRemoteCursor({ socketId, name, color, x, y }) {
    let el = remoteCursorEls.get(socketId);
    if (!el) {
      el = document.createElement("div");
      el.className = "remote-cursor";
      el.innerHTML = `
        <svg width="18" height="20" viewBox="0 0 20 22" fill="none">
          <path d="M2 2L17 9.5L10.2 12L7.5 19L2 2Z" fill="${color || "#22D3EE"}" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"/>
        </svg>
        <span class="ml-3 -mt-1 inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow" style="background:${color || "#22D3EE"};color:#0F1117">${DC.esc(name || "Friend")}</span>`;
      cursorsLayer.appendChild(el);
      remoteCursorEls.set(socketId, el);
    }
    el.style.left = `${x * 100}%`;
    el.style.top = `${y * 100}%`;
  }

  // ==========================================
  // TIMELAPSE REPLAY
  // ==========================================
  let replayTimer = null;
  function toggleTimelapse() {
    if (state.replaying) {
      clearInterval(replayTimer);
      state.replaying = false;
      document.getElementById("timelapseLabel").textContent = "Timelapse";
      redrawAllLayers();
      return;
    }
    if (!state.strokes.length) {
      DC.toast("Paint something first to replay the timelapse!");
      return;
    }
    state.replaying = true;
    document.getElementById("timelapseLabel").textContent = "Stop";
    const speed = Number(document.getElementById("replaySpeed").value) || 1;
    let idx = 0;
    redrawAllLayers(0);
    replayTimer = setInterval(() => {
      idx += 1;
      redrawAllLayers(idx);
      if (idx >= state.strokes.length) {
        clearInterval(replayTimer);
        state.replaying = false;
        document.getElementById("timelapseLabel").textContent = "Timelapse";
        DC.toast("Timelapse finished!", "success");
      }
    }, Math.max(40, 260 / speed));
  }

  document.getElementById("timelapseBtn").addEventListener("click", toggleTimelapse);
  document.getElementById("topReplayBtn").addEventListener("click", toggleTimelapse);

  // ==========================================
  // BOTTOM FX TOGGLES
  // ==========================================
  function syncFxToggles() {
    document.getElementById("toggleParticles").classList.toggle("on-cyan", Boolean(state.effects.particles));
    document.getElementById("toggleOnion").classList.toggle("on-cyan", Boolean(state.effects.onionSkin));
    document.getElementById("toggleGlow").classList.toggle("on-cyan", Boolean(state.effects.glowPulse));
    onionCanvas.style.opacity = state.effects.onionSkin ? "0.35" : "0";
  }

  document.querySelectorAll("[data-studio-fx]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const key = btn.dataset.studioFx;
      state.effects[key] = !state.effects[key];
      syncFxToggles();
      if (key === "onionSkin" && state.effects.onionSkin) compositeMain();
      state.socket?.emit("canvas:effects", { canvasId, effects: state.effects });
    })
  );

  // ==========================================
  // TOP BAR ACTIONS & EXPORT
  // ==========================================
  document.getElementById("undoBtn").addEventListener("click", () => state.socket?.emit("canvas:undo", { canvasId }));
  document.getElementById("redoBtn").addEventListener("click", () => state.socket?.emit("canvas:redo", { canvasId }));
  document.getElementById("mobileUndoBtn")?.addEventListener("click", () => state.socket?.emit("canvas:undo", { canvasId }));
  document.getElementById("mobileRedoBtn")?.addEventListener("click", () => state.socket?.emit("canvas:redo", { canvasId }));
  document.getElementById("mobileReplayBtn")?.addEventListener("click", () => {
    closeMobileDrawers();
    toggleTimelapse();
  });

  // Mobile slide-up drawers
  const drawerIds = ["toolDock", "brushPanel", "inspectorPanel"];
  const drawerBackdrop = document.getElementById("mobileDrawerBackdrop");
  let openDrawerId = null;

  function closeMobileDrawers() {
    openDrawerId = null;
    drawerIds.forEach((id) => document.getElementById(id)?.classList.remove("open"));
    drawerBackdrop?.classList.add("hidden");
    document.querySelectorAll("[data-open-drawer]").forEach((b) => b.classList.remove("text-pinkAccent"));
  }

  function toggleMobileDrawer(id) {
    if (openDrawerId === id) {
      closeMobileDrawers();
      return;
    }
    closeMobileDrawers();
    openDrawerId = id;
    document.getElementById(id)?.classList.add("open");
    drawerBackdrop?.classList.remove("hidden");
    document.querySelectorAll(`[data-open-drawer="${id}"]`).forEach((b) => b.classList.add("text-pinkAccent"));
  }

  document.querySelectorAll("[data-open-drawer]").forEach((btn) =>
    btn.addEventListener("click", () => toggleMobileDrawer(btn.dataset.openDrawer))
  );
  document.querySelectorAll("[data-close-drawer]").forEach((btn) =>
    btn.addEventListener("click", closeMobileDrawers)
  );
  drawerBackdrop?.addEventListener("click", closeMobileDrawers);
  window.addEventListener("resize", () => {
    if (window.innerWidth >= 1024) closeMobileDrawers();
  });
  document.getElementById("clearCanvasBtn").addEventListener("click", () => {
    if (confirm("Clear all strokes on this shared canvas?")) {
      state.socket?.emit("canvas:clear", { canvasId });
    }
  });

  document.getElementById("canvasTitleInput").addEventListener("change", async (e) => {
    const title = e.target.value.trim();
    if (!title) return;
    await DC.api(`/api/canvases/${canvasId}`, { method: "PATCH", body: { title } });
    DC.toast("Title updated");
  });

  document.getElementById("exportBtn").addEventListener("click", () => {
    const out = document.createElement("canvas");
    out.width = mainCanvas.width;
    out.height = mainCanvas.height;
    const octx = out.getContext("2d");
    const bgMap = {
      white: "#FFFFFF",
      paper: "#FAF6F0",
      dark: "#11131B",
      dotgrid: "#161A26",
      blueprint: "#163A70",
    };
    octx.fillStyle = bgMap[state.canvas?.surface] || "#11131B";
    octx.fillRect(0, 0, out.width, out.height);
    octx.drawImage(mainCanvas, 0, 0);
    const link = document.createElement("a");
    link.download = `${(state.canvas?.title || "duocanvas").replace(/[^a-z0-9_-]/gi, "_")}.png`;
    link.href = out.toDataURL("image/png");
    link.click();
    DC.toast("Exported PNG!", "success");
  });

  // Share Modal
  const shareModal = document.getElementById("shareModal");
  document.getElementById("shareBtn").addEventListener("click", () => {
    document.getElementById("shareLinkInput").value = window.location.href;
    shareModal.classList.remove("hidden");
  });
  document.getElementById("closeShareBtn").addEventListener("click", () => shareModal.classList.add("hidden"));
  document.getElementById("copyShareBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      DC.toast("Invite link copied!", "success");
    } catch {
      DC.toast("Select & copy the link above");
    }
  });

  // ==========================================
  // DUO CHAT & EMOJI REACTIONS
  // ==========================================
  function appendChatMessage(msg) {
    const host = document.getElementById("chatMessages");
    const el = document.createElement("div");
    el.className = "flex items-start gap-2";
    el.innerHTML = `
      <img src="${DC.esc(msg.avatar || "/assets/avatar-maya.svg")}" class="w-6 h-6 rounded-full object-cover shrink-0 mt-0.5" />
      <div class="px-2.5 py-1.5 rounded-xl bg-surface-2 border border-border text-[11px] text-ink leading-snug break-words min-w-0">
        ${DC.esc(msg.text)}
      </div>`;
    host.appendChild(el);
    host.scrollTop = host.scrollHeight;
  }

  document.getElementById("chatForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("chatInput");
    const text = input.value.trim();
    if (!text) return;
    state.socket?.emit("chat:send", { canvasId, text });
    input.value = "";
  });

  document.querySelectorAll("[data-react]").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.socket?.emit("reaction:send", { canvasId, emoji: btn.dataset.react });
    })
  );

  function popReaction({ emoji, x }) {
    const layer = document.getElementById("reactionsLayer");
    const el = document.createElement("div");
    el.className = "absolute bottom-14 text-3xl animate-react-pop pointer-events-none";
    el.style.left = `${(x || 0.5) * 100}%`;
    el.textContent = emoji;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1900);
  }

  function renderParticipants() {
    const bar = document.getElementById("participantsBar");
    bar.innerHTML = state.participants
      .map(
        (p, i) => `
      <div class="relative group" title="${DC.esc(p.fullName || p.name)} (${DC.esc(p.tool || "drawing")})">
        <img src="${DC.esc(p.avatar)}" class="w-8 h-8 rounded-full object-cover ring-2 bg-surface-2" style="--tw-ring-color:${DC.esc(
          p.color || (i === 0 ? "#EC4899" : "#22D3EE")
        )}; box-shadow:0 0 0 2px ${DC.esc(p.color || (i === 0 ? "#EC4899" : "#22D3EE"))}" />
        <span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-online ring-2 ring-surface"></span>
      </div>`
      )
      .join("");
  }

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      state.socket?.emit(e.shiftKey ? "canvas:redo" : "canvas:undo", { canvasId });
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
      e.preventDefault();
      state.socket?.emit("canvas:redo", { canvasId });
    } else if (e.key === "[") {
      state.size = Math.max(2, state.size - 4);
      document.getElementById("sizeSlider").value = state.size;
      document.getElementById("sizeVal").textContent = `${state.size} px`;
    } else if (e.key === "]") {
      state.size = Math.min(140, state.size + 4);
      document.getElementById("sizeSlider").value = state.size;
      document.getElementById("sizeVal").textContent = `${state.size} px`;
    } else if (e.key.toLowerCase() === "e") {
      state.tool = "eraser";
      renderToolDock();
    } else if (e.key.toLowerCase() === "b") {
      state.tool = "watercolor";
      renderToolDock();
    } else if (e.key.toLowerCase() === "i") {
      state.tool = "eyedropper";
      renderToolDock();
    }
  });

  // ==========================================
  // INIT & SOCKET CONNECTION
  // ==========================================
  async function init() {
    try {
      const meRes = await DC.api("/api/auth/me");
      state.me = meRes.user;
    } catch {
      window.location.href = "/";
      return;
    }

    if (!canvasId) {
      window.location.href = "/app#canvases";
      return;
    }

    let data;
    try {
      data = await DC.api(`/api/canvases/${encodeURIComponent(canvasId)}`);
    } catch {
      DC.toast("Canvas not found", "error");
      window.location.href = "/app#canvases";
      return;
    }

    state.canvas = data.canvas;
    state.layers = data.canvas.layers || [];
    state.activeLayerId = state.layers[state.layers.length - 1]?.id || null;
    state.strokes = data.canvas.strokes || [];
    state.effects = { ...state.effects, ...(data.canvas.effects || {}) };

    document.getElementById("canvasTitleInput").value = state.canvas.title;
    document.title = `${state.canvas.title} — DuoCanvas Studio`;

    // Configure canvas resolution & surface class
    mainCanvas.width = onionCanvas.width = previewCanvas.width = fxCanvas.width = state.canvas.width;
    mainCanvas.height = onionCanvas.height = previewCanvas.height = fxCanvas.height = state.canvas.height;
    artboardFrame.className = `relative overflow-hidden rounded-lg border border-border-light/60 touch-draw surface-${state.canvas.surface || "dark"}`;

    renderToolDock();
    renderBrushVariants();
    drawColorWheel();
    drawSvSquare();
    renderLayers();
    syncFxToggles();
    fitArtboard();
    window.addEventListener("resize", fitArtboard);

    redrawAllLayers();

    (data.messages || []).forEach(appendChatMessage);

    // Connect Socket.io
    state.socket = io({ auth: { token: DC.getToken() } });

    state.socket.on("connect", () => {
      state.socket.emit("canvas:join", {
        canvasId,
        color: state.me.accentColor,
        tool: state.tool,
      });
      // Latency ping
      state.socket.emit("studio:ping", performance.now());
      setInterval(() => {
        state.socket.emit("studio:ping", performance.now());
      }, 4000);
    });

    state.socket.on("studio:pong", (sentTs) => {
      const rtt = Math.max(1, Math.round(performance.now() - sentTs));
      document.getElementById("liveLatencyText").textContent = `LIVE • ${rtt}ms`;
    });

    state.socket.on("canvas:presence", ({ participants }) => {
      state.participants = participants || [];
      renderParticipants();
      const aliveIds = new Set(state.participants.map((p) => p.socketId));
      for (const [sid, el] of remoteCursorEls.entries()) {
        if (!aliveIds.has(sid)) {
          el.remove();
          remoteCursorEls.delete(sid);
        }
      }
    });

    state.socket.on("cursor:move", (payload) => updateRemoteCursor(payload));
    state.socket.on("cursor:ripple", ({ x, y, color }) => spawnRipple(x, y, color));

    state.socket.on("stroke:start", ({ stroke }) => {
      if (!stroke) return;
      state.liveRemoteStrokes.set(stroke.id, stroke);
    });
    state.socket.on("stroke:point", ({ strokeId, point }) => {
      const s = state.liveRemoteStrokes.get(strokeId);
      if (!s || !point) return;
      s.points.push(point);
      renderStrokeOnCtx(ensureLayerBuffer(s.layerId).getContext("2d"), s, null, mainCanvas.width);
      compositeMain();
      spawnParticles(point.x, point.y, s.color || "#22D3EE", 2);
    });
    state.socket.on("stroke:end", ({ stroke, strokeId }) => {
      state.liveRemoteStrokes.delete(strokeId);
      if (stroke) {
        state.strokes.push(stroke);
        redrawAllLayers();
      }
    });

    state.socket.on("canvas:sync", ({ strokes }) => {
      state.strokes = strokes || [];
      redrawAllLayers();
    });

    state.socket.on("layers:sync", ({ layers }) => {
      state.layers = layers || [];
      if (!state.layers.some((l) => l.id === state.activeLayerId)) {
        state.activeLayerId = state.layers[state.layers.length - 1]?.id || null;
      }
      renderLayers();
      redrawAllLayers();
    });

    state.socket.on("canvas:effects", ({ effects }) => {
      state.effects = { ...state.effects, ...effects };
      syncFxToggles();
    });

    state.socket.on("canvas:title", ({ title }) => {
      document.getElementById("canvasTitleInput").value = title;
      state.canvas.title = title;
    });

    state.socket.on("chat:message", appendChatMessage);
    state.socket.on("reaction:pop", popReaction);
  }

  init();
})();
