(() => {
  const state = {
    me: null,
    route: "explore",
    profileId: null,
    exploreQuery: "",
    exploreTag: "All",
    canvasFilter: "all",
    profileTab: "canvases",
    unreadCount: 0,
    friendsCache: [],
    meta: { avatars: [], banners: [] },
    socket: null,
    // Create modal state
    modal: {
      partnerId: null,
      partnerName: "",
      ratioLabel: "16:9 Wide",
      surface: "paper",
      effects: { particles: true, ripples: true, timelapse: true },
      friendFilter: "",
    },
  };

  document.getElementById("sidebarLogo").innerHTML = DC.logoSvg(28);
  const mobileLogo = document.getElementById("mobileLogo");
  if (mobileLogo) mobileLogo.innerHTML = DC.logoSvg(26);
  document.getElementById("logoutBtn").innerHTML = DC.icons.logout;
  document.getElementById("closeCreateModal").innerHTML = DC.icons.x;
  document.getElementById("createBtnIcon").innerHTML = DC.icons.brush;

  const NAV_ITEMS = [
    { id: "home", label: "Home", short: "Home", icon: "home" },
    { id: "explore", label: "Explore", short: "Explore", icon: "explore" },
    { id: "friends", label: "Friends", short: "Friends", icon: "friends" },
    { id: "canvases", label: "My Canvases", short: "Canvases", icon: "canvases" },
    { id: "notifications", label: "Notifications", short: "Alerts", icon: "bell" },
    { id: "settings", label: "Settings", short: "Settings", icon: "settings" },
  ];

  function renderSidebar() {
    const nav = document.getElementById("sidebarNav");
    nav.innerHTML = NAV_ITEMS.map((item) => {
      const active = state.route === item.id;
      const badge =
        item.id === "notifications" && state.unreadCount > 0
          ? `<span class="ml-auto px-1.5 py-0.5 min-w-[20px] text-center rounded-full bg-pinkAccent text-[10px] font-bold text-white">${state.unreadCount}</span>`
          : "";
      return `
      <a href="#${item.id}" class="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
        active
          ? "bg-indigoAccent/15 text-ink border border-indigoAccent/35 shadow-[0_0_20px_-8px_rgba(99,102,241,0.75)]"
          : "text-muted hover:text-ink hover:bg-surface-2 border border-transparent"
      }">
        <span class="${active ? "text-indigoAccent" : "text-muted"}">${DC.icons[item.icon]}</span>
        <span>${item.label}</span>
        ${badge}
      </a>`;
    }).join("");

    // Mobile Bottom Navigation Bar
    const mobileNav = document.getElementById("mobileBottomNav");
    if (mobileNav) {
      mobileNav.innerHTML = NAV_ITEMS.map((item) => {
        const active = state.route === item.id;
        const badge =
          item.id === "notifications" && state.unreadCount > 0
            ? `<span class="absolute -top-1 -right-2 px-1 min-w-[16px] h-4 rounded-full bg-pinkAccent text-[9px] font-bold text-white flex items-center justify-center ring-2 ring-surface">${state.unreadCount}</span>`
            : "";
        return `
        <a href="#${item.id}" class="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition ${
          active ? "text-ink" : "text-muted"
        }">
          <span class="relative ${active ? "text-pinkAccent" : ""}">${DC.icons[item.icon]}${badge}</span>
          <span class="text-[10px] font-semibold leading-tight truncate max-w-full">${item.short}</span>
        </a>`;
      }).join("");
    }

    if (state.me) {
      document.getElementById("selfAvatar").src = state.me.avatar;
      document.getElementById("selfName").textContent = state.me.name;
      document.getElementById("selfHandle").textContent = `@${state.me.username}`;
      const mAv = document.getElementById("mobileSelfAvatar");
      if (mAv) mAv.src = state.me.avatar;
    }
  }

  function parseHash() {
    const raw = (window.location.hash || "#explore").replace(/^#/, "");
    if (raw.startsWith("profile/")) {
      state.route = "profile";
      state.profileId = raw.slice(8);
    } else if (NAV_ITEMS.some((i) => i.id === raw)) {
      state.route = raw;
      state.profileId = null;
    } else {
      state.route = "explore";
      state.profileId = null;
    }
  }

  async function refreshMe() {
    try {
      const data = await DC.api("/api/auth/me");
      state.me = data.user;
      state.unreadCount = data.user.unreadNotifications || 0;
      renderSidebar();
    } catch {
      DC.setToken("");
      window.location.href = "/";
    }
  }

  // ==========================================
  // VIEW: EXPLORE ARTISTS & FRIENDS (Mockup #2)
  // ==========================================
  const STYLE_CHIPS = ["All", "Digital Paint", "Watercolor", "Sketch", "Neon FX", "Pixel Art", "Online Now"];

  async function renderExplore(root) {
    const [exploreData, friendsData, invitesData] = await Promise.all([
      DC.api(`/api/explore?q=${encodeURIComponent(state.exploreQuery)}&tag=${encodeURIComponent(state.exploreTag)}`),
      DC.api("/api/friends"),
      DC.api("/api/invites"),
    ]);
    state.friendsCache = friendsData.friends;
    const { artists } = exploreData;
    const { onlineFriends } = friendsData;
    const { invites } = invitesData;

    root.innerHTML = `
      <div class="grid xl:grid-cols-[1fr_290px] gap-6 items-start animate-fade-in-up">
        <!-- Center Content -->
        <div class="min-w-0">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
            <div>
              <h1 class="text-2xl font-bold tracking-tight text-ink">Explore Artists & Friends</h1>
              <p class="text-xs text-muted mt-0.5">Discover creators and collaborate in real-time</p>
            </div>
            <div class="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full md:w-auto">
              <div class="relative flex-1 md:w-[290px]">
                <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim">${DC.icons.search}</span>
                <input id="exploreSearch" type="text" value="${DC.esc(state.exploreQuery)}" placeholder="Search friends, artists, or styles..." class="w-full pl-10 pr-4 py-2 rounded-xl bg-surface border border-border focus:border-indigoAccent focus:ring-2 focus:ring-indigoAccent/25 outline-none text-sm text-ink placeholder:text-dim transition" />
              </div>
              <button type="button" id="exploreNewCanvasBtn" class="hidden sm:flex shrink-0 items-center justify-center gap-1.5 px-4 py-2 rounded-xl duo-gradient duo-gradient-hover text-white text-sm font-semibold shadow-glow transition">
                ${DC.icons.plus}<span>New Canvas</span>
              </button>
            </div>
          </div>

          <!-- Filter Chips -->
          <div id="exploreChips" class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 mb-4">
            ${STYLE_CHIPS.map((chip) => {
              const active = state.exploreTag === chip;
              return `<button type="button" data-chip="${DC.esc(chip)}" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition border ${
                active
                  ? "bg-indigoAccent text-white border-indigoAccent shadow-[0_0_16px_-4px_rgba(99,102,241,0.75)]"
                  : "bg-surface text-muted border-border hover:text-ink hover:border-border-light"
              }">${DC.esc(chip)}</button>`;
            }).join("")}
          </div>

          <!-- Artist Cards Grid -->
          ${
            artists.length === 0
              ? `<div class="rounded-2xl bg-surface border border-border p-12 text-center">
                   <div class="text-base font-semibold text-ink">No artists matched your filter</div>
                   <p class="text-xs text-muted mt-1">Try clearing your search or selecting "All".</p>
                 </div>`
              : `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  ${artists.map((a) => artistCardHtml(a)).join("")}
                </div>`
          }
        </div>

        <!-- Right Panel -->
        <aside class="space-y-4">
          <!-- Online Friends -->
          <div class="rounded-2xl bg-surface border border-border p-4">
            <div class="flex items-center justify-between mb-3.5">
              <h2 class="text-sm font-bold text-ink">Online Friends <span class="text-muted font-medium">(${onlineFriends.length})</span></h2>
              <a href="#friends" class="text-[11px] font-semibold text-indigoAccent hover:underline">View all</a>
            </div>
            <div class="space-y-3">
              ${
                onlineFriends.length === 0
                  ? `<p class="text-xs text-muted py-2">No friends online right now.</p>`
                  : onlineFriends
                      .slice(0, 5)
                      .map(
                        (f) => `
                <div class="flex items-center justify-between gap-2.5">
                  <button type="button" data-open-profile="${f.id}" class="flex items-center gap-2.5 min-w-0 text-left group">
                    <div class="relative shrink-0">
                      <img src="${DC.esc(f.avatar)}" alt="${DC.esc(f.name)}" class="w-9 h-9 rounded-full object-cover bg-surface-2" />
                      <span class="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-online ring-2 ring-surface animate-pulse-dot"></span>
                    </div>
                    <div class="min-w-0">
                      <div class="text-xs font-semibold text-ink group-hover:text-cyanAccent truncate transition">${DC.esc(f.name)}</div>
                      <div class="text-[11px] text-muted truncate">${DC.esc(f.presenceStatus || "Available")}</div>
                    </div>
                  </button>
                  <button type="button" data-invite-friend="${f.id}" data-invite-name="${DC.esc(f.name)}" title="Invite to Duo Canvas" class="p-2 rounded-lg bg-surface-2 hover:bg-indigoAccent/20 border border-border hover:border-indigoAccent/40 text-muted hover:text-cyanAccent transition">
                    ${DC.icons.brush}
                  </button>
                </div>`
                      )
                      .join("")
              }
            </div>
          </div>

          <!-- Canvas Invites -->
          <div class="rounded-2xl bg-surface border border-border p-4">
            <div class="flex items-center justify-between mb-3.5">
              <h2 class="text-sm font-bold text-ink">Canvas Invites <span class="text-muted font-medium">(${invites.length})</span></h2>
            </div>
            <div class="space-y-3">
              ${
                invites.length === 0
                  ? `<p class="text-xs text-muted py-2">All caught up! Invite a friend to start painting.</p>`
                  : invites
                      .map(
                        (inv) => `
                <div class="rounded-xl bg-surface-2 border border-border p-3 space-y-2.5">
                  <div class="flex items-center justify-between gap-2.5">
                    <div class="min-w-0">
                      <p class="text-[11px] text-muted">${DC.esc(inv.from.name.split(" ")[0])} invited you to</p>
                      <p class="text-xs font-bold text-ink truncate">'${DC.esc(inv.title)}'</p>
                    </div>
                    <img src="${DC.esc(inv.thumbnail)}" alt="${DC.esc(inv.title)}" class="w-11 h-11 rounded-lg object-cover shrink-0 border border-border" />
                  </div>
                  <div class="grid grid-cols-2 gap-2">
                    <button type="button" data-invite-act="accept" data-inv-id="${inv.id}" class="py-1.5 rounded-lg duo-gradient duo-gradient-hover text-white text-xs font-semibold transition">Accept</button>
                    <button type="button" data-invite-act="decline" data-inv-id="${inv.id}" class="py-1.5 rounded-lg bg-obsidian hover:bg-surface-3 border border-border text-xs font-semibold text-muted hover:text-ink transition">Decline</button>
                  </div>
                </div>`
                      )
                      .join("")
              }
            </div>
          </div>
        </aside>
      </div>
    `;

    // Wire events
    document.getElementById("exploreNewCanvasBtn").addEventListener("click", () => openCreateModal());
    const searchInput = document.getElementById("exploreSearch");
    let searchTimer;
    searchInput.addEventListener("input", (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.exploreQuery = e.target.value;
        renderExplore(root);
      }, 220);
    });

    root.querySelectorAll("[data-chip]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.exploreTag = btn.dataset.chip;
        renderExplore(root);
      })
    );

    wireCommonCardActions(root, () => renderExplore(root));
  }

  function artistCardHtml(a) {
    let actionHtml = "";
    if (a.relation === "friend") {
      actionHtml = `
        <div class="grid grid-cols-2 gap-2">
          <span class="flex items-center justify-center gap-1 py-2 rounded-xl bg-online/15 border border-online/40 text-online text-xs font-semibold">${DC.icons.check}Friends</span>
          <button type="button" data-invite-friend="${a.id}" data-invite-name="${DC.esc(a.name)}" class="py-2 rounded-xl bg-cyanAccent/10 hover:bg-cyanAccent/20 border border-cyanAccent/45 text-cyanAccent text-xs font-semibold transition">Invite</button>
        </div>`;
    } else if (a.relation === "pending_out") {
      actionHtml = `<button type="button" disabled class="w-full py-2 rounded-xl bg-surface-2 border border-border text-muted text-xs font-semibold cursor-default">Request Pending</button>`;
    } else {
      actionHtml = `<button type="button" data-add-friend="${a.id}" class="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-indigoAccent hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition">${DC.icons.userPlus}Add Friend</button>`;
    }

    return `
    <article class="rounded-2xl bg-surface border border-border hover:border-border-light overflow-hidden transition group">
      <div class="relative h-28 overflow-hidden bg-surface-2">
        <img src="${DC.esc(a.banner)}" alt="${DC.esc(a.name)} art" class="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
        <div class="absolute inset-0 bg-gradient-to-t from-surface/90 via-surface/20 to-transparent"></div>
      </div>
      <div class="px-4 pb-4 -mt-9 relative">
        <button type="button" data-open-profile="${a.id}" class="relative inline-block">
          <img src="${DC.esc(a.avatar)}" alt="${DC.esc(a.name)}" class="w-16 h-16 rounded-full object-cover bg-surface-2 ring-[3px] ${
            a.online ? "ring-online" : "ring-surface"
          }" />
          ${a.online ? `<span class="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-online ring-2 ring-surface"></span>` : ""}
        </button>

        <div class="mt-2.5 mb-2">
          <button type="button" data-open-profile="${a.id}" class="text-left w-full min-w-0">
            <div class="flex items-center gap-1">
              <h3 class="text-sm font-bold text-ink truncate hover:text-cyanAccent transition">${DC.esc(a.name)}</h3>
              ${a.verified ? DC.icons.verified : ""}
            </div>
            <p class="text-[11px] text-muted truncate">@${DC.esc(a.username)}</p>
          </button>
          <span class="mt-1.5 inline-block px-2 py-0.5 rounded-md bg-surface-2 border border-border text-[10px] font-medium text-muted">${DC.esc(a.specialty)}</span>
        </div>

        <div class="text-[11px] text-muted mb-3">
          ${a.mutualFriends} mutual friend${a.mutualFriends === 1 ? "" : "s"}
        </div>

        ${actionHtml}
      </div>
    </article>`;
  }

  // ==========================================
  // VIEW: HOME FEED
  // ==========================================
  async function renderHome(root) {
    const [canvasesData, friendsData] = await Promise.all([
      DC.api("/api/canvases?scope=all"),
      DC.api("/api/friends"),
    ]);
    state.friendsCache = friendsData.friends;
    const allCanvases = canvasesData.canvases;
    const liveOnes = allCanvases.filter((c) => c.status === "live");

    root.innerHTML = `
      <div class="space-y-6 animate-fade-in-up">
        <!-- Hero CTA -->
        <div class="relative rounded-2xl overflow-hidden border border-border-light bg-surface p-7 sm:p-9">
          <img src="/assets/art-sunset.svg" alt="" class="absolute inset-0 w-full h-full object-cover opacity-30" />
          <div class="absolute inset-0 bg-gradient-to-r from-obsidian via-obsidian/85 to-transparent"></div>
          <div class="relative z-10 max-w-xl">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-online/15 border border-online/40 text-online text-[11px] font-semibold mb-3">
              <span class="w-1.5 h-1.5 rounded-full bg-online animate-pulse-dot"></span>
              ${friendsData.onlineFriends.length} friends online now
            </span>
            <h1 class="text-3xl font-extrabold tracking-tight text-ink">
              Welcome back, <span class="duo-text-gradient">${DC.esc(state.me.name.split(" ")[0])}</span>
            </h1>
            <p class="text-sm text-muted mt-2">
              Jump into a live duo canvas, try new watercolor & neon glow brushes, or replay your favorite collaborative paintings stroke by stroke.
            </p>
            <div class="mt-5 flex flex-wrap gap-3">
              <button type="button" id="homeCreateBtn" class="flex items-center gap-2 px-5 py-2.5 rounded-xl duo-gradient duo-gradient-hover text-white text-sm font-semibold shadow-glow transition">
                ${DC.icons.plus}Create Duo Canvas
              </button>
              <a href="#explore" class="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-sm font-semibold text-ink transition">
                ${DC.icons.explore}Explore Artists
              </a>
            </div>
          </div>
        </div>

        <!-- Live Sessions -->
        <section>
          <div class="flex items-center justify-between mb-3.5">
            <h2 class="text-base font-bold text-ink flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-pinkAccent animate-pulse-dot"></span>
              Live Duo Sessions
            </h2>
            <a href="#canvases" class="text-xs font-semibold text-indigoAccent hover:underline">All canvases</a>
          </div>
          <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            ${liveOnes.map((c) => canvasCardHtml(c)).join("") || `<p class="text-sm text-muted">No live sessions yet.</p>`}
          </div>
        </section>

        <!-- Community Gallery -->
        <section>
          <h2 class="text-base font-bold text-ink mb-3.5">Recent Duo Creations</h2>
          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            ${allCanvases.map((c) => canvasCardHtml(c)).join("")}
          </div>
        </section>
      </div>
    `;

    document.getElementById("homeCreateBtn").addEventListener("click", () => openCreateModal());
    wireCommonCardActions(root, () => renderHome(root));
  }

  // ==========================================
  // VIEW: FRIENDS
  // ==========================================
  async function renderFriends(root) {
    const data = await DC.api("/api/friends");
    state.friendsCache = data.friends;

    root.innerHTML = `
      <div class="space-y-6 animate-fade-in-up">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="text-2xl font-bold tracking-tight text-ink">Friends</h1>
            <p class="text-xs text-muted mt-0.5">${data.friends.length} friends • ${data.onlineFriends.length} online right now</p>
          </div>
          <a href="#explore" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl duo-gradient duo-gradient-hover text-white text-sm font-semibold shadow-glow transition">
            ${DC.icons.userPlus}Find More Friends
          </a>
        </div>

        ${
          data.incoming.length > 0
            ? `<section class="rounded-2xl bg-surface border border-indigoAccent/35 p-4">
                <h2 class="text-sm font-bold text-ink mb-3">Pending Friend Requests (${data.incoming.length})</h2>
                <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  ${data.incoming
                    .map(
                      (r) => `
                  <div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-2 border border-border">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <img src="${DC.esc(r.from.avatar)}" class="w-10 h-10 rounded-full object-cover" />
                      <div class="min-w-0">
                        <div class="text-xs font-bold text-ink truncate">${DC.esc(r.from.name)}</div>
                        <div class="text-[11px] text-muted truncate">@${DC.esc(r.from.username)}</div>
                      </div>
                    </div>
                    <div class="flex gap-1.5">
                      <button data-fr-act="accept" data-fr-id="${r.id}" class="px-2.5 py-1.5 rounded-lg duo-gradient text-white text-xs font-semibold">Accept</button>
                      <button data-fr-act="decline" data-fr-id="${r.id}" class="px-2.5 py-1.5 rounded-lg bg-obsidian border border-border text-muted text-xs">Skip</button>
                    </div>
                  </div>`
                    )
                    .join("")}
                </div>
              </section>`
            : ""
        }

        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          ${
            data.friends.length === 0
              ? `<div class="col-span-full rounded-2xl bg-surface border border-border p-12 text-center">
                   <div class="font-semibold text-ink">No friends added yet</div>
                   <p class="text-xs text-muted mt-1">Head to Explore to connect with artists and start painting together.</p>
                 </div>`
              : data.friends
                  .map(
                    (f) => `
            <div class="rounded-2xl bg-surface border border-border p-4 flex items-center justify-between gap-3 hover:border-border-light transition">
              <button type="button" data-open-profile="${f.id}" class="flex items-center gap-3 min-w-0 text-left group">
                <div class="relative shrink-0">
                  <img src="${DC.esc(f.avatar)}" alt="${DC.esc(f.name)}" class="w-12 h-12 rounded-full object-cover" />
                  ${f.online ? `<span class="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-online ring-2 ring-surface"></span>` : ""}
                </div>
                <div class="min-w-0">
                  <div class="text-sm font-bold text-ink group-hover:text-cyanAccent truncate">${DC.esc(f.name)}</div>
                  <div class="text-xs text-muted truncate">@${DC.esc(f.username)}</div>
                  <div class="text-[11px] ${f.online ? "text-online" : "text-dim"} mt-0.5">${f.online ? f.presenceStatus || "Online" : "Offline"}</div>
                </div>
              </button>
              <button type="button" data-invite-friend="${f.id}" data-invite-name="${DC.esc(f.name)}" class="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyanAccent/10 hover:bg-cyanAccent/20 border border-cyanAccent/40 text-cyanAccent text-xs font-semibold transition">
                ${DC.icons.brush}<span>Paint</span>
              </button>
            </div>`
                  )
                  .join("")
          }
        </div>
      </div>
    `;

    root.querySelectorAll("[data-fr-act]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        await DC.api("/api/friends/respond", {
          method: "POST",
          body: { requestId: btn.dataset.frId, action: btn.dataset.frAct },
        });
        DC.toast(btn.dataset.frAct === "accept" ? "Friend added!" : "Request declined", "success");
        renderFriends(root);
      })
    );

    wireCommonCardActions(root, () => renderFriends(root));
  }

  // ==========================================
  // VIEW: MY CANVASES (Mockup #4 Background)
  // ==========================================
  async function renderCanvases(root) {
    const scope = state.canvasFilter === "all" ? "mine" : state.canvasFilter;
    const [data, friendsData] = await Promise.all([
      DC.api(`/api/canvases?scope=${scope}`),
      DC.api("/api/friends"),
    ]);
    state.friendsCache = friendsData.friends;

    root.innerHTML = `
      <div class="space-y-5 animate-fade-in-up">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="text-2xl font-bold tracking-tight text-ink">My Duo Canvases</h1>
            <p class="text-xs text-muted mt-0.5">Open any canvas to paint live, replay timelapses, or start a new collaboration</p>
          </div>
          <button type="button" id="dashCreateBtn" class="flex items-center gap-2 px-4 py-2.5 rounded-xl duo-gradient duo-gradient-hover text-white text-sm font-semibold shadow-glow transition">
            ${DC.icons.plus}Create Canvas
          </button>
        </div>

        <div class="flex items-center gap-2">
          ${[
            ["all", "All"],
            ["live", "Active Live"],
            ["completed", "Completed"],
          ]
            .map(
              ([id, label]) => `
            <button type="button" data-cfilter="${id}" class="px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                state.canvasFilter === id
                  ? "bg-indigoAccent text-white border-indigoAccent"
                  : "bg-surface text-muted border-border hover:text-ink"
              }">${label}</button>`
            )
            .join("")}
        </div>

        ${
          data.canvases.length === 0
            ? `<div class="rounded-2xl bg-surface border border-border p-14 text-center">
                 <div class="text-base font-bold text-ink">No canvases here yet</div>
                 <p class="text-xs text-muted mt-1 mb-4">Create your first duo canvas and invite a friend to paint live.</p>
                 <button type="button" id="emptyCreateBtn" class="px-5 py-2.5 rounded-xl duo-gradient text-white text-sm font-semibold shadow-glow">+ Create Duo Canvas</button>
               </div>`
            : `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                ${data.canvases.map((c) => canvasCardHtml(c, true)).join("")}
              </div>`
        }
      </div>
    `;

    document.getElementById("dashCreateBtn").addEventListener("click", () => openCreateModal());
    const emptyBtn = document.getElementById("emptyCreateBtn");
    if (emptyBtn) emptyBtn.addEventListener("click", () => openCreateModal());

    root.querySelectorAll("[data-cfilter]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.canvasFilter = btn.dataset.cfilter;
        renderCanvases(root);
      })
    );

    wireCommonCardActions(root, () => renderCanvases(root));
  }

  function canvasCardHtml(c, allowDelete = false) {
    return `
    <article class="rounded-2xl bg-surface border border-border hover:border-border-light overflow-hidden transition group flex flex-col">
      <a href="/studio/${DC.esc(c.id)}" class="relative block aspect-[16/10] overflow-hidden bg-surface-2">
        <img src="${DC.esc(c.thumbnail)}" alt="${DC.esc(c.title)}" class="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
        ${
          c.status === "live"
            ? `<span class="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pinkAccent text-white text-[10px] font-bold shadow-glow-pink">
                 <span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse-dot"></span>LIVE
               </span>`
            : ""
        }
        <span class="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md bg-obsidian/75 backdrop-blur text-[10px] font-medium text-ink border border-white/10">
          ${DC.esc(c.ratioLabel || "16:9")} • ${c.strokeCount || 0} strokes
        </span>
      </a>
      <div class="p-3.5 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <a href="/studio/${DC.esc(c.id)}" class="block text-sm font-bold text-ink hover:text-cyanAccent truncate transition">${DC.esc(c.title)}</a>
          <div class="text-[11px] text-muted">${DC.timeAgo(c.updatedAt)}</div>
        </div>
        <div class="flex items-center gap-2.5 shrink-0">
          ${DC.avatarPairHtml(c.members)}
          <button type="button" data-like-canvas="${c.id}" class="flex items-center gap-1 text-xs text-muted hover:text-pinkAccent transition">
            ${DC.icons.heart}<span>${c.likes || 0}</span>
          </button>
          ${
            allowDelete && c.ownerId === state.me.id
              ? `<button type="button" data-del-canvas="${c.id}" title="Delete canvas" class="text-dim hover:text-pinkAccent transition">${DC.icons.trash}</button>`
              : ""
          }
        </div>
      </div>
    </article>`;
  }

  // ==========================================
  // VIEW: ARTIST PROFILE (Mockup #3)
  // ==========================================
  async function renderProfile(root, targetId) {
    const id = targetId || state.me.id;
    const data = await DC.api(`/api/users/${encodeURIComponent(id)}`);
    const { profile, canvases, friends } = data;
    const isSelf = profile.relation === "self";

    root.innerHTML = `
      <div class="space-y-5 animate-fade-in-up">
        <!-- Cover Banner -->
        <div class="relative rounded-2xl overflow-hidden h-48 sm:h-56 border border-border bg-surface-2">
          <img src="${DC.esc(profile.banner)}" alt="${DC.esc(profile.name)} banner" class="w-full h-full object-cover" />
          <div class="absolute inset-0 bg-gradient-to-t from-obsidian/80 via-obsidian/20 to-transparent"></div>
        </div>

        <!-- Profile Header -->
        <div class="px-2 sm:px-4 -mt-16 relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div class="flex flex-col sm:flex-row sm:items-end gap-4">
            <div class="relative w-28 h-28 shrink-0">
              <div class="w-28 h-28 rounded-full duo-ring shadow-glow">
                <img src="${DC.esc(profile.avatar)}" alt="${DC.esc(profile.name)}" class="w-full h-full rounded-full object-cover bg-surface-2 ring-4 ring-obsidian" />
              </div>
              ${profile.online ? `<span class="absolute bottom-2 right-2 w-4 h-4 rounded-full bg-online ring-[3px] ring-obsidian"></span>` : ""}
            </div>
            <div class="pb-1">
              <div class="flex items-center gap-1.5">
                <h1 class="text-2xl font-bold text-ink">${DC.esc(profile.name)}</h1>
                ${profile.verified ? DC.icons.verified : ""}
              </div>
              <p class="text-xs text-muted">@${DC.esc(profile.username)}</p>
              <p class="text-sm text-muted/95 mt-1.5 max-w-xl">${DC.esc(profile.bio || "Digital artist exploring real-time duo canvases.")}</p>
              <div class="flex flex-wrap gap-1.5 mt-2.5">
                ${(profile.tags || [])
                  .map(
                    (t) => `<span class="px-2.5 py-0.5 rounded-full bg-surface border border-border text-[11px] font-medium text-muted">${DC.esc(t)}</span>`
                  )
                  .join("")}
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2.5 pb-1">
            ${
              isSelf
                ? `<button type="button" id="profileNewCanvasBtn" class="flex items-center gap-1.5 px-4 py-2.5 rounded-xl duo-gradient duo-gradient-hover text-white text-xs font-semibold shadow-glow transition">
                     ${DC.icons.plus}New Duo Canvas
                   </button>
                   <a href="#settings" class="px-4 py-2.5 rounded-xl bg-surface hover:bg-surface-2 border border-border text-xs font-semibold text-ink transition">Edit Profile</a>`
                : `<button type="button" data-invite-friend="${profile.id}" data-invite-name="${DC.esc(profile.name)}" class="px-4 py-2.5 rounded-xl duo-gradient duo-gradient-hover text-white text-xs font-semibold shadow-glow transition">Invite to Duo Canvas</button>
                   ${
                     profile.relation === "friend"
                       ? `<span class="flex items-center gap-1 px-4 py-2.5 rounded-xl bg-online/15 border border-online/40 text-online text-xs font-semibold">${DC.icons.check}Friends</span>`
                       : profile.relation === "pending_out"
                       ? `<button disabled class="px-4 py-2.5 rounded-xl bg-surface border border-border text-muted text-xs font-semibold">Pending</button>`
                       : `<button type="button" data-add-friend="${profile.id}" class="px-4 py-2.5 rounded-xl bg-surface hover:bg-surface-2 border border-border text-xs font-semibold text-ink transition">Add Friend</button>`
                   }`
            }
          </div>
        </div>

        <!-- Stats Strip -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          ${[
            [profile.stats.friends, "Friends"],
            [profile.stats.canvases, "Duo Canvases"],
            [`${profile.stats.hoursPainted}h`, "Painted"],
            [profile.stats.likes, "Likes"],
          ]
            .map(
              ([val, label]) => `
            <div class="rounded-xl bg-surface border border-border px-4 py-3 flex items-baseline gap-2">
              <span class="text-lg font-bold text-ink">${val}</span>
              <span class="text-xs text-muted">${label}</span>
            </div>`
            )
            .join("")}
        </div>

        <!-- Tabs -->
        <div class="flex items-center gap-6 border-b border-border">
          ${[
            ["canvases", "Shared Canvases"],
            ["friends", "Friends"],
          ]
            .map(
              ([id, label]) => `
            <button type="button" data-ptab="${id}" class="pb-3 text-sm font-semibold border-b-2 transition ${
                state.profileTab === id
                  ? "text-ink border-pinkAccent"
                  : "text-muted border-transparent hover:text-ink"
              }">${label}</button>`
            )
            .join("")}
        </div>

        <!-- Tab Body -->
        ${
          state.profileTab === "canvases"
            ? `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                 ${canvases.map((c) => canvasCardHtml(c)).join("") || `<p class="text-sm text-muted">No shared canvases yet.</p>`}
               </div>`
            : `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                 ${friends
                   .map(
                     (f) => `
                   <button type="button" data-open-profile="${f.id}" class="rounded-2xl bg-surface border border-border hover:border-border-light p-4 flex items-center gap-3 text-left transition">
                     <img src="${DC.esc(f.avatar)}" class="w-11 h-11 rounded-full object-cover" />
                     <div>
                       <div class="text-sm font-bold text-ink">${DC.esc(f.name)}</div>
                       <div class="text-xs text-muted">@${DC.esc(f.username)}</div>
                     </div>
                   </button>`
                   )
                   .join("")}
               </div>`
        }
      </div>
    `;

    const newBtn = document.getElementById("profileNewCanvasBtn");
    if (newBtn) newBtn.addEventListener("click", () => openCreateModal());

    root.querySelectorAll("[data-ptab]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.profileTab = btn.dataset.ptab;
        renderProfile(root, id);
      })
    );

    wireCommonCardActions(root, () => renderProfile(root, id));
  }

  // ==========================================
  // VIEW: NOTIFICATIONS
  // ==========================================
  async function renderNotifications(root) {
    const [nData, invData] = await Promise.all([DC.api("/api/notifications"), DC.api("/api/invites")]);

    root.innerHTML = `
      <div class="max-w-3xl space-y-5 animate-fade-in-up">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-2xl font-bold text-ink">Notifications</h1>
            <p class="text-xs text-muted mt-0.5">Invites, friend activity, and canvas reactions</p>
          </div>
          <button type="button" id="markReadBtn" class="px-3.5 py-1.5 rounded-xl bg-surface hover:bg-surface-2 border border-border text-xs font-semibold text-muted hover:text-ink transition">Mark all read</button>
        </div>

        ${
          invData.invites.length
            ? `<div class="space-y-2.5">
                <h2 class="text-xs font-bold uppercase tracking-wider text-muted">Pending Canvas Invites</h2>
                ${invData.invites
                  .map(
                    (inv) => `
                <div class="rounded-2xl bg-surface border border-indigoAccent/35 p-4 flex items-center justify-between gap-4">
                  <div class="flex items-center gap-3 min-w-0">
                    <img src="${DC.esc(inv.from.avatar)}" class="w-10 h-10 rounded-full object-cover" />
                    <div class="min-w-0">
                      <p class="text-sm font-semibold text-ink truncate">${DC.esc(inv.from.name)} invited you to <span class="text-cyanAccent">'${DC.esc(inv.title)}'</span></p>
                      <p class="text-[11px] text-muted">${DC.esc(inv.ratioLabel)} • ${DC.esc(inv.surface)} surface</p>
                    </div>
                  </div>
                  <div class="flex gap-2 shrink-0">
                    <button data-invite-act="accept" data-inv-id="${inv.id}" class="px-3.5 py-1.5 rounded-lg duo-gradient text-white text-xs font-semibold">Accept</button>
                    <button data-invite-act="decline" data-inv-id="${inv.id}" class="px-3.5 py-1.5 rounded-lg bg-surface-2 border border-border text-muted text-xs font-semibold">Decline</button>
                  </div>
                </div>`
                  )
                  .join("")}
              </div>`
            : ""
        }

        <div class="space-y-2">
          ${
            nData.notifications.length === 0
              ? `<div class="rounded-2xl bg-surface border border-border p-10 text-center text-sm text-muted">You're all caught up!</div>`
              : nData.notifications
                  .map(
                    (n) => `
            <div class="rounded-xl bg-surface border ${n.read ? "border-border" : "border-pinkAccent/40"} p-3.5 flex items-center gap-3">
              ${n.from ? `<img src="${DC.esc(n.from.avatar)}" class="w-9 h-9 rounded-full object-cover" />` : `<span class="w-9 h-9 rounded-full bg-indigoAccent/20 flex items-center justify-center text-indigoAccent">${DC.icons.bell}</span>`}
              <div class="flex-1 min-w-0">
                <p class="text-sm text-ink">${DC.esc(n.text)}</p>
                <p class="text-[11px] text-muted">${DC.timeAgo(n.createdAt)}</p>
              </div>
              ${!n.read ? `<span class="w-2 h-2 rounded-full bg-pinkAccent"></span>` : ""}
            </div>`
                  )
                  .join("")
          }
        </div>
      </div>
    `;

    document.getElementById("markReadBtn").addEventListener("click", async () => {
      await DC.api("/api/notifications/read-all", { method: "POST" });
      state.unreadCount = 0;
      renderSidebar();
      renderNotifications(root);
      DC.toast("All notifications marked as read", "success");
    });

    wireCommonCardActions(root, () => renderNotifications(root));
  }

  // ==========================================
  // VIEW: SETTINGS
  // ==========================================
  async function renderSettings(root) {
    if (!state.meta.avatars.length) {
      state.meta = await DC.api("/api/meta");
    }
    let selectedAvatar = state.me.avatar;
    let selectedBanner = state.me.banner;
    let selectedColor = state.me.accentColor || "#EC4899";

    root.innerHTML = `
      <div class="max-w-2xl space-y-6 animate-fade-in-up">
        <div>
          <h1 class="text-2xl font-bold text-ink">Profile & Studio Settings</h1>
          <p class="text-xs text-muted mt-0.5">Customize how friends see you on DuoCanvas</p>
        </div>

        <form id="settingsForm" class="rounded-2xl bg-surface border border-border p-6 space-y-5">
          <div class="grid sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-semibold text-muted mb-1.5">Display Name</label>
              <input id="setName" type="text" value="${DC.esc(state.me.name)}" required class="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-border text-sm text-ink outline-none focus:border-indigoAccent" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-muted mb-1.5">Specialty</label>
              <input id="setSpecialty" type="text" value="${DC.esc(state.me.specialty || "")}" placeholder="Watercolor & Glow" class="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-border text-sm text-ink outline-none focus:border-indigoAccent" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-muted mb-1.5">Bio</label>
            <textarea id="setBio" rows="3" class="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-border text-sm text-ink outline-none focus:border-indigoAccent">${DC.esc(state.me.bio || "")}</textarea>
          </div>

          <div>
            <label class="block text-xs font-semibold text-muted mb-1.5">Style Tags (comma separated)</label>
            <input id="setTags" type="text" value="${DC.esc((state.me.tags || []).join(", "))}" class="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-border text-sm text-ink outline-none focus:border-indigoAccent" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-muted mb-2">Avatar</label>
            <div id="setAvatarGrid" class="flex flex-wrap gap-2.5"></div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-muted mb-2">Profile Banner</label>
            <div id="setBannerGrid" class="grid grid-cols-3 sm:grid-cols-4 gap-2"></div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-muted mb-2">Cursor Accent Color</label>
            <div class="flex gap-2.5">
              ${["#EC4899", "#22D3EE", "#6366F1", "#A855F7", "#22C55E", "#F59E0B"]
                .map(
                  (c) => `<button type="button" data-color="${c}" class="w-8 h-8 rounded-full border-2 transition ${
                    c === selectedColor ? "border-white scale-110" : "border-transparent"
                  }" style="background:${c}"></button>`
                )
                .join("")}
            </div>
          </div>

          <div class="pt-3 border-t border-border flex items-center justify-between gap-3">
            <button type="button" id="settingsLogoutBtn" class="lg:hidden flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-2 hover:bg-pinkAccent/15 border border-border text-xs font-semibold text-muted hover:text-pinkAccent transition">${DC.icons.logout}<span>Sign Out</span></button>
            <button type="submit" class="ml-auto px-5 py-2.5 rounded-xl duo-gradient duo-gradient-hover text-white text-sm font-semibold shadow-glow transition">Save Changes</button>
          </div>
        </form>
      </div>
    `;

    const sOut = document.getElementById("settingsLogoutBtn");
    if (sOut) {
      sOut.addEventListener("click", async () => {
        await DC.api("/api/auth/logout", { method: "POST" });
        DC.setToken("");
        window.location.href = "/";
      });
    }

    const drawAvatars = () => {
      const grid = document.getElementById("setAvatarGrid");
      grid.innerHTML = state.meta.avatars
        .map(
          (src) => `
        <button type="button" data-sav="${src}" class="rounded-full p-[2.5px] transition ${
            src === selectedAvatar ? "duo-ring scale-105" : "bg-border"
          }"><img src="${src}" class="w-12 h-12 rounded-full object-cover" /></button>`
        )
        .join("");
      grid.querySelectorAll("[data-sav]").forEach((b) =>
        b.addEventListener("click", () => {
          selectedAvatar = b.dataset.sav;
          drawAvatars();
        })
      );
    };
    const drawBanners = () => {
      const grid = document.getElementById("setBannerGrid");
      grid.innerHTML = state.meta.banners
        .slice(0, 8)
        .map(
          (src) => `
        <button type="button" data-sban="${src}" class="rounded-lg overflow-hidden h-14 border-2 transition ${
            src === selectedBanner ? "border-pinkAccent" : "border-border"
          }"><img src="${src}" class="w-full h-full object-cover" /></button>`
        )
        .join("");
      grid.querySelectorAll("[data-sban]").forEach((b) =>
        b.addEventListener("click", () => {
          selectedBanner = b.dataset.sban;
          drawBanners();
        })
      );
    };
    drawAvatars();
    drawBanners();

    root.querySelectorAll("[data-color]").forEach((b) =>
      b.addEventListener("click", () => {
        selectedColor = b.dataset.color;
        root.querySelectorAll("[data-color]").forEach((x) => {
          x.classList.toggle("border-white", x.dataset.color === selectedColor);
          x.classList.toggle("scale-110", x.dataset.color === selectedColor);
          x.classList.toggle("border-transparent", x.dataset.color !== selectedColor);
        });
      })
    );

    document.getElementById("settingsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const res = await DC.api("/api/profile", {
          method: "PUT",
          body: {
            name: document.getElementById("setName").value,
            specialty: document.getElementById("setSpecialty").value,
            bio: document.getElementById("setBio").value,
            tags: document
              .getElementById("setTags")
              .value.split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            avatar: selectedAvatar,
            banner: selectedBanner,
            accentColor: selectedColor,
          },
        });
        state.me = res.user;
        renderSidebar();
        DC.toast("Profile updated!", "success");
      } catch (err) {
        DC.toast(err.message, "error");
      }
    });
  }

  // ==========================================
  // COMMON CARD / INVITE ACTIONS
  // ==========================================
  function wireCommonCardActions(root, reloadFn) {
    root.querySelectorAll("[data-open-profile]").forEach((el) =>
      el.addEventListener("click", () => {
        window.location.hash = `#profile/${el.dataset.openProfile}`;
      })
    );

    root.querySelectorAll("[data-add-friend]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        try {
          const res = await DC.api("/api/friends/request", {
            method: "POST",
            body: { targetId: btn.dataset.addFriend },
          });
          DC.toast(res.message || "Friend request sent!", "success");
          reloadFn();
        } catch (err) {
          DC.toast(err.message, "error");
        }
      })
    );

    root.querySelectorAll("[data-invite-friend]").forEach((btn) =>
      btn.addEventListener("click", () => {
        openCreateModal({
          partnerId: btn.dataset.inviteFriend,
          partnerName: btn.dataset.inviteName,
        });
      })
    );

    root.querySelectorAll("[data-invite-act]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        try {
          const res = await DC.api("/api/invites/respond", {
            method: "POST",
            body: { inviteId: btn.dataset.invId, action: btn.dataset.inviteAct },
          });
          if (btn.dataset.inviteAct === "accept" && res.canvasId) {
            DC.toast("Opening Duo Canvas Studio!", "success");
            window.location.href = `/studio/${res.canvasId}`;
          } else {
            DC.toast("Invite declined");
            reloadFn();
          }
        } catch (err) {
          DC.toast(err.message, "error");
        }
      })
    );

    root.querySelectorAll("[data-like-canvas]").forEach((btn) =>
      btn.addEventListener("click", async (e) => {
        e.preventDefault();
        const res = await DC.api(`/api/canvases/${btn.dataset.likeCanvas}/like`, { method: "POST" });
        btn.querySelector("span").textContent = res.likes;
        btn.classList.add("text-pinkAccent");
      })
    );

    root.querySelectorAll("[data-del-canvas]").forEach((btn) =>
      btn.addEventListener("click", async (e) => {
        e.preventDefault();
        if (!confirm("Delete this canvas?")) return;
        await DC.api(`/api/canvases/${btn.dataset.delCanvas}`, { method: "DELETE" });
        DC.toast("Canvas deleted");
        reloadFn();
      })
    );
  }

  // ==========================================
  // CREATE NEW DUO CANVAS MODAL (Mockup #4)
  // ==========================================
  const RATIO_PRESETS = [
    { label: "1:1 Square", sub: "1080 × 1080", w: 1080, h: 1080, cls: "w-5 h-5" },
    { label: "16:9 Wide", sub: "1280 × 720", w: 1280, h: 720, cls: "w-7 h-4" },
    { label: "4:3 Classic", sub: "1200 × 900", w: 1200, h: 900, cls: "w-6 h-[18px]" },
    { label: "9:16 Story", sub: "720 × 1280", w: 720, h: 1280, cls: "w-3.5 h-6" },
  ];

  const SURFACES = [
    { id: "white", label: "Pure White", cls: "surface-white" },
    { id: "paper", label: "Paper Grain", cls: "surface-paper" },
    { id: "dark", label: "Midnight Dark", cls: "surface-dark" },
    { id: "dotgrid", label: "Dot Grid", cls: "surface-dotgrid" },
    { id: "blueprint", label: "Blueprint", cls: "surface-blueprint" },
  ];

  const createModal = document.getElementById("createModal");

  async function openCreateModal(preset = {}) {
    if (!state.friendsCache.length) {
      const f = await DC.api("/api/friends");
      state.friendsCache = f.friends;
    }
    state.modal.partnerId = preset.partnerId || state.friendsCache[0]?.id || null;
    state.modal.partnerName =
      preset.partnerName || state.friendsCache.find((f) => f.id === state.modal.partnerId)?.name || "";
    state.modal.friendFilter = "";
    document.getElementById("newCanvasTitle").value = "";
    document.getElementById("modalFriendSearch").value = "";
    renderCreateModalParts();
    createModal.classList.remove("hidden");
  }

  function closeCreateModal() {
    createModal.classList.add("hidden");
  }

  function renderCreateModalParts() {
    // Friends
    const filter = state.modal.friendFilter.toLowerCase();
    const list = state.friendsCache.filter((f) => f.name.toLowerCase().includes(filter));
    const fg = document.getElementById("modalFriendGrid");
    fg.innerHTML =
      list
        .map((f) => {
          const selected = f.id === state.modal.partnerId;
          return `
        <button type="button" data-pick-partner="${f.id}" data-pick-name="${DC.esc(f.name)}" class="flex flex-col items-center gap-1.5 shrink-0 group">
          <div class="relative rounded-full p-[2.5px] transition ${selected ? "duo-ring scale-105 shadow-glow-cyan" : "bg-border"}">
            <img src="${DC.esc(f.avatar)}" alt="${DC.esc(f.name)}" class="w-12 h-12 rounded-full object-cover bg-surface-2 block" />
            ${f.online ? `<span class="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-online ring-2 ring-surface"></span>` : ""}
            ${selected ? `<span class="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-indigoAccent text-white flex items-center justify-center ring-2 ring-surface">${DC.icons.check}</span>` : ""}
          </div>
          <span class="text-[11px] font-semibold ${selected ? "text-ink" : "text-muted"}">${DC.esc(f.name.split(" ")[0])}</span>
        </button>`;
        })
        .join("") || `<p class="text-xs text-muted py-2">No friends found.</p>`;

    fg.querySelectorAll("[data-pick-partner]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (state.modal.partnerId === btn.dataset.pickPartner) {
          state.modal.partnerId = null;
          state.modal.partnerName = "";
        } else {
          state.modal.partnerId = btn.dataset.pickPartner;
          state.modal.partnerName = btn.dataset.pickName;
        }
        renderCreateModalParts();
      })
    );

    // Ratios
    const sg = document.getElementById("modalSizeGrid");
    sg.innerHTML = RATIO_PRESETS.map((r) => {
      const selected = r.label === state.modal.ratioLabel;
      return `
      <button type="button" data-pick-ratio="${r.label}" class="relative p-3 rounded-xl border text-center transition ${
        selected
          ? "bg-indigoAccent/15 border-indigoAccent shadow-[0_0_18px_-6px_rgba(99,102,241,0.85)]"
          : "bg-obsidian/70 border-border hover:border-border-light"
      }">
        ${selected ? `<span class="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigoAccent text-white flex items-center justify-center">${DC.icons.check}</span>` : ""}
        <div class="h-7 flex items-center justify-center mb-1.5">
          <span class="rounded-[3px] border-2 ${selected ? "border-indigo-300" : "border-muted/60"} ${r.cls}"></span>
        </div>
        <div class="text-[11px] font-bold text-ink">${r.label}</div>
        <div class="text-[10px] text-muted">${r.sub}</div>
      </button>`;
    }).join("");
    sg.querySelectorAll("[data-pick-ratio]").forEach((b) =>
      b.addEventListener("click", () => {
        state.modal.ratioLabel = b.dataset.pickRatio;
        renderCreateModalParts();
      })
    );

    // Surfaces
    const sfg = document.getElementById("modalSurfaceGrid");
    sfg.innerHTML = SURFACES.map((s) => {
      const selected = s.id === state.modal.surface;
      return `
      <button type="button" data-pick-surface="${s.id}" class="p-1.5 rounded-xl border text-center transition ${
        selected ? "border-indigoAccent bg-indigoAccent/10" : "border-border hover:border-border-light"
      }">
        <div class="h-10 rounded-lg ${s.cls} border border-white/10 mb-1.5"></div>
        <div class="text-[10px] font-medium ${selected ? "text-ink" : "text-muted"}">${s.label}</div>
      </button>`;
    }).join("");
    sfg.querySelectorAll("[data-pick-surface]").forEach((b) =>
      b.addEventListener("click", () => {
        state.modal.surface = b.dataset.pickSurface;
        renderCreateModalParts();
      })
    );

    // Toggles
    createModal.querySelectorAll("[data-fx]").forEach((el) => {
      const key = el.dataset.fx;
      el.classList.toggle("on", Boolean(state.modal.effects[key]));
    });

    // CTA label
    const first = state.modal.partnerName ? state.modal.partnerName.split(" ")[0] : "";
    document.getElementById("createBtnLabel").textContent = first
      ? `Create & Invite ${first}`
      : "Create & Open Studio";
  }

  document.getElementById("modalFriendSearch").addEventListener("input", (e) => {
    state.modal.friendFilter = e.target.value;
    renderCreateModalParts();
  });

  createModal.querySelectorAll("[data-fx]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const key = el.dataset.fx;
      state.modal.effects[key] = !state.modal.effects[key];
      el.classList.toggle("on", state.modal.effects[key]);
    })
  );

  document.getElementById("closeCreateModal").addEventListener("click", closeCreateModal);
  document.getElementById("cancelCreateBtn").addEventListener("click", closeCreateModal);
  createModal.addEventListener("click", (e) => {
    if (e.target === createModal) closeCreateModal();
  });

  document.getElementById("createCanvasForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("newCanvasTitle").value.trim() || "Untitled Duo Canvas";
    const ratio = RATIO_PRESETS.find((r) => r.label === state.modal.ratioLabel) || RATIO_PRESETS[1];
    try {
      const res = await DC.api("/api/canvases", {
        method: "POST",
        body: {
          title,
          partnerId: state.modal.partnerId,
          ratioLabel: ratio.label,
          width: ratio.w,
          height: ratio.h,
          surface: state.modal.surface,
          effects: state.modal.effects,
        },
      });
      DC.toast("Canvas created! Launching studio...", "success");
      window.location.href = `/studio/${res.canvas.id}`;
    } catch (err) {
      DC.toast(err.message, "error");
    }
  });

  // Sidebar & Mobile header actions
  document.getElementById("selfProfileBtn").addEventListener("click", () => {
    window.location.hash = `#profile/${state.me.id}`;
  });
  const mProfBtn = document.getElementById("mobileProfileBtn");
  if (mProfBtn) {
    mProfBtn.addEventListener("click", () => {
      window.location.hash = `#profile/${state.me.id}`;
    });
  }
  const mNewBtn = document.getElementById("mobileNewCanvasBtn");
  if (mNewBtn) {
    mNewBtn.addEventListener("click", () => openCreateModal());
  }
  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await DC.api("/api/auth/logout", { method: "POST" });
    DC.setToken("");
    window.location.href = "/";
  });

  // Router
  async function renderRoute() {
    parseHash();
    renderSidebar();
    const root = document.getElementById("viewRoot");
    try {
      if (state.route === "home") await renderHome(root);
      else if (state.route === "explore") await renderExplore(root);
      else if (state.route === "friends") await renderFriends(root);
      else if (state.route === "canvases") await renderCanvases(root);
      else if (state.route === "profile") await renderProfile(root, state.profileId);
      else if (state.route === "notifications") await renderNotifications(root);
      else if (state.route === "settings") await renderSettings(root);
    } catch (err) {
      root.innerHTML = `<div class="rounded-2xl bg-surface border border-border p-10 text-center text-pink-200">${DC.esc(err.message)}</div>`;
    }
  }

  window.addEventListener("hashchange", renderRoute);

  async function init() {
    await refreshMe();
    // Live presence socket
    if (typeof io !== "undefined") {
      state.socket = io({ auth: { token: DC.getToken() } });
    }
    await renderRoute();
  }
  init();
})();
