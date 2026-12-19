(() => {
  document.getElementById("brandLogo").innerHTML = DC.logoSvg(34);

  let mode = "signup";
  let selectedAvatar = "/assets/avatar-maya.svg";

  const avatarOptions = [
    "/assets/avatar-maya.svg",
    "/assets/avatar-hana.svg",
    "/assets/avatar-leo.svg",
    "/assets/avatar-aria.svg",
    "/assets/avatar-alex.svg",
  ];

  const avatarGrid = document.getElementById("avatarGrid");
  function renderAvatars() {
    avatarGrid.innerHTML = avatarOptions
      .map((src) => {
        const active = src === selectedAvatar;
        return `
        <button type="button" data-avatar="${src}" class="relative rounded-full transition-transform hover:scale-105 ${
          active ? "duo-ring scale-105 shadow-glow" : "p-[2.5px] bg-border"
        }">
          <img src="${src}" alt="Avatar option" class="w-11 h-11 rounded-full object-cover bg-surface-2 block" />
          ${
            active
              ? `<span class="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-indigoAccent text-white flex items-center justify-center ring-2 ring-surface">${DC.icons.check}</span>`
              : ""
          }
        </button>`;
      })
      .join("");
    avatarGrid.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedAvatar = btn.dataset.avatar;
        renderAvatars();
      });
    });
  }
  renderAvatars();

  const els = {
    title: document.getElementById("authTitle"),
    subtitle: document.getElementById("authSubtitle"),
    tabSignUp: document.getElementById("tabSignUp"),
    tabSignIn: document.getElementById("tabSignIn"),
    nameWrap: document.getElementById("fieldNameWrap"),
    userWrap: document.getElementById("fieldUsernameWrap"),
    avatarWrap: document.getElementById("avatarPickerWrap"),
    emailLabel: document.getElementById("emailLabel"),
    email: document.getElementById("inputEmail"),
    name: document.getElementById("inputName"),
    username: document.getElementById("inputUsername"),
    password: document.getElementById("inputPassword"),
    submit: document.getElementById("submitBtn"),
    switchText: document.getElementById("switchText"),
    switchLink: document.getElementById("switchLink"),
    error: document.getElementById("authError"),
  };

  function showError(msg) {
    if (!msg) {
      els.error.classList.add("hidden");
      return;
    }
    els.error.textContent = msg;
    els.error.classList.remove("hidden");
  }

  function setMode(next) {
    mode = next;
    showError("");
    const isUp = mode === "signup";
    els.tabSignUp.className = isUp
      ? "py-2 text-sm font-semibold rounded-lg bg-obsidian text-ink shadow border border-border-light transition"
      : "py-2 text-sm font-semibold rounded-lg text-muted hover:text-ink transition";
    els.tabSignIn.className = !isUp
      ? "py-2 text-sm font-semibold rounded-lg bg-obsidian text-ink shadow border border-border-light transition"
      : "py-2 text-sm font-semibold rounded-lg text-muted hover:text-ink transition";

    els.title.textContent = isUp ? "Create your account" : "Welcome back";
    els.subtitle.textContent = isUp
      ? "Join artists around the world"
      : "Sign in to rejoin your duo canvases";
    els.nameWrap.classList.toggle("hidden", !isUp);
    els.userWrap.classList.toggle("hidden", !isUp);
    els.avatarWrap.classList.toggle("hidden", !isUp);
    els.emailLabel.textContent = isUp ? "Email Address" : "Email or Username";
    els.email.placeholder = isUp ? "maya@duocanvas.app" : "maya@duocanvas.app or @mayalin";
    els.submit.textContent = isUp ? "Create Account" : "Sign In";
    els.switchText.textContent = isUp ? "Already have an account?" : "New to DuoCanvas?";
    els.switchLink.textContent = isUp ? "Sign in" : "Create account";
  }

  els.tabSignUp.addEventListener("click", () => setMode("signup"));
  els.tabSignIn.addEventListener("click", () => setMode("signin"));
  els.switchLink.addEventListener("click", () => setMode(mode === "signup" ? "signin" : "signup"));

  document.getElementById("togglePw").addEventListener("click", () => {
    els.password.type = els.password.type === "password" ? "text" : "password";
  });

  document.getElementById("authForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    showError("");
    els.submit.disabled = true;
    const prevText = els.submit.textContent;
    els.submit.textContent = mode === "signup" ? "Creating..." : "Signing in...";

    try {
      let data;
      if (mode === "signup") {
        data = await DC.api("/api/auth/register", {
          method: "POST",
          body: {
            name: els.name.value.trim(),
            username: els.username.value.trim(),
            email: els.email.value.trim(),
            password: els.password.value,
            avatar: selectedAvatar,
          },
        });
      } else {
        data = await DC.api("/api/auth/login", {
          method: "POST",
          body: {
            identifier: els.email.value.trim(),
            password: els.password.value,
          },
        });
      }
      if (data.token) DC.setToken(data.token);
      window.location.href = "/app";
    } catch (err) {
      showError(err.message);
      els.submit.disabled = false;
      els.submit.textContent = prevText;
    }
  });

  // One-click Demo Login buttons
  document.querySelectorAll(".demo-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      showError("");
      try {
        const data = await DC.api("/api/auth/login", {
          method: "POST",
          body: { identifier: btn.dataset.demo, password: "demo1234" },
        });
        if (data.token) DC.setToken(data.token);
        window.location.href = "/app";
      } catch (err) {
        showError(err.message);
      }
    });
  });

  // =============================================
  // Live Animated Dual-Cursor Hero Preview Canvas
  // =============================================
  const canvas = document.getElementById("heroCanvas");
  const ctx = canvas.getContext("2d");
  const mayaCursor = document.getElementById("heroCursorMaya");
  const alexCursor = document.getElementById("heroCursorAlex");
  let particles = [];
  let trailMaya = [];
  let trailAlex = [];
  let t = 0;

  function resizeHero() {
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * devicePixelRatio;
    canvas.height = rect.height * devicePixelRatio;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  }
  resizeHero();
  window.addEventListener("resize", resizeHero);

  function animateHero() {
    t += 0.018;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return requestAnimationFrame(animateHero);

    ctx.clearRect(0, 0, w, h);

    const mx = w * (0.31 + Math.sin(t * 1.1) * 0.16);
    const my = h * (0.4 + Math.sin(t * 2.2) * 0.14);
    const ax = w * (0.68 + Math.cos(t * 0.9) * 0.15);
    const ay = h * (0.58 + Math.sin(t * 1.8 + 1) * 0.16);

    trailMaya.push({ x: mx, y: my });
    trailAlex.push({ x: ax, y: ay });
    if (trailMaya.length > 42) trailMaya.shift();
    if (trailAlex.length > 42) trailAlex.shift();

    if (Math.random() < 0.65) {
      particles.push({
        x: mx + (Math.random() - 0.5) * 10,
        y: my + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 0.9,
        vy: -Math.random() * 1.1,
        r: Math.random() * 2.6 + 1,
        life: 1,
        color: "#F472B6",
      });
    }
    if (Math.random() < 0.65) {
      particles.push({
        x: ax + (Math.random() - 0.5) * 10,
        y: ay + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 0.9,
        vy: -Math.random() * 1.1,
        r: Math.random() * 2.4 + 1,
        life: 1,
        color: "#22D3EE",
      });
    }

    const drawRibbon = (pts, color, glow) => {
      if (pts.length < 2) return;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowBlur = 22;
      ctx.shadowColor = glow;
      for (let i = 1; i < pts.length; i++) {
        const alpha = i / pts.length;
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha * 0.82;
        ctx.lineWidth = alpha * 14;
        ctx.beginPath();
        ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
        ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawRibbon(trailMaya, "#EC4899", "#EC4899");
    drawRibbon(trailAlex, "#22D3EE", "#22D3EE");

    particles = particles.filter((p) => p.life > 0.05);
    particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.025;
      if (p.life <= 0) return;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 10;
      ctx.shadowColor = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.1, p.r * p.life), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    mayaCursor.style.left = `${mx}px`;
    mayaCursor.style.top = `${my}px`;
    alexCursor.style.left = `${ax}px`;
    alexCursor.style.top = `${ay}px`;

    requestAnimationFrame(animateHero);
  }
  requestAnimationFrame(animateHero);
})();
