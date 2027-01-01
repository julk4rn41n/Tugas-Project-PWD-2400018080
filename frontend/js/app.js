// =========================================================
// Tournament Arena — Visitor Views + Admin JWT CRUD Controller
// =========================================================

(function () {
  const API = window.TournamentAPI;
  const FOOTBALL_POSITION_GROUPS = [
    {
      filter: "GK",
      label: "Penjaga gawang",
      positions: [{ code: "GK", label: "GK · Kiper" }]
    },
    {
      filter: "DF",
      label: "Bek",
      positions: [
        { code: "CB", label: "CB · Bek tengah" },
        { code: "LB", label: "LB · Bek kiri" },
        { code: "RB", label: "RB · Bek kanan" },
        { code: "LWB", label: "LWB · Bek sayap kiri" },
        { code: "RWB", label: "RWB · Bek sayap kanan" },
        { code: "DF", label: "DF · Bek (umum)" }
      ]
    },
    {
      filter: "MF",
      label: "Gelandang",
      positions: [
        { code: "CDM", label: "CDM · Gelandang bertahan" },
        { code: "CM", label: "CM · Gelandang tengah" },
        { code: "CAM", label: "CAM · Gelandang serang" },
        { code: "LM", label: "LM · Gelandang kiri" },
        { code: "RM", label: "RM · Gelandang kanan" },
        { code: "MF", label: "MF · Gelandang (umum)" }
      ]
    },
    {
      filter: "FW",
      label: "Penyerang",
      positions: [
        { code: "LW", label: "LW · Sayap kiri" },
        { code: "RW", label: "RW · Sayap kanan" },
        { code: "CF", label: "CF · Penyerang tengah" },
        { code: "SS", label: "SS · Penyerang kedua" },
        { code: "ST", label: "ST · Striker" },
        { code: "FW", label: "FW · Penyerang (umum)" }
      ]
    }
  ];
  const FOOTBALL_POSITION_GROUP = Object.fromEntries(
    FOOTBALL_POSITION_GROUPS.flatMap((group) =>
      group.positions.map((position) => [position.code, group.filter])
    )
  );

  const state = {
    loading: true,
    error: "",
    liveRefreshInFlight: false,
    matchDetailRequest: 0,
    matchDetail: null,
    data: {
      klub: [],
      pemain: [],
      pertandingan: [],
      klasemen: [],
      top_skor: []
    },
    selectedClubFilter: "",
    selectedPosFilter: "",
    adminViewOpen: false,
    adminTab: "klub",
    editing: {
      klub: null,
      pemain: null,
      pertandingan: null,
      klasemen: null,
      statistik: null
    }
  };

  const els = {
    mainNav: document.getElementById("mainNav"),
    mobileMenuBtn: document.getElementById("mobileMenuBtn"),
    mobileTabBar: document.getElementById("mobileTabBar"),
    themeToggle: document.getElementById("themeToggle"),
    mobileThemeToggle: document.getElementById("mobileThemeToggle"),
    connectionBanner: document.getElementById("connectionBanner"),
    adminToggleBtn: document.getElementById("adminToggleBtn"),
    adminLogoutBtn: document.getElementById("adminLogoutBtn"),
    adminSection: document.getElementById("adminSection"),
    visitorSection: document.getElementById("visitorSection"),
    backToVisitorBtn: document.getElementById("backToVisitorBtn"),
    adminTabs: document.getElementById("adminTabs"),
    adminWorkspace: document.getElementById("adminWorkspace"),

    clubsGrid: document.getElementById("clubsGrid"),
    playerClubFilter: document.getElementById("playerClubFilter"),
    playerPosFilter: document.getElementById("playerPosFilter"),
    playersGrid: document.getElementById("playersGrid"),
    standingsBody: document.getElementById("standingsBody"),
    topScorersList: document.getElementById("topScorersList"),
    liveMatchesGrid: document.getElementById("liveMatchesGrid"),
    scheduleGrid: document.getElementById("scheduleGrid"),
    resultsGrid: document.getElementById("resultsGrid"),
    knockoutBracket: document.getElementById("knockoutBracket"),

    loginModal: document.getElementById("loginModal"),
    closeLoginModal: document.getElementById("closeLoginModal"),
    imageLightbox: document.getElementById("imageLightbox"),
    imageLightboxContent: document.getElementById("imageLightboxContent"),
    closeImageLightbox: document.getElementById("closeImageLightbox"),
    matchDetailModal: document.getElementById("matchDetailModal"),
    matchDetailContent: document.getElementById("matchDetailContent"),
    closeMatchDetail: document.getElementById("closeMatchDetail"),
    clubDetailModal: document.getElementById("clubDetailModal"),
    clubDetailContent: document.getElementById("clubDetailContent"),
    closeClubDetail: document.getElementById("closeClubDetail"),
    playerProfileModal: document.getElementById("playerProfileModal"),
    playerProfileContent: document.getElementById("playerProfileContent"),
    closePlayerProfile: document.getElementById("closePlayerProfile"),
    adminLoginForm: document.getElementById("adminLoginForm"),
    loginUsername: document.getElementById("loginUsername"),
    loginPassword: document.getElementById("loginPassword"),
    loginError: document.getElementById("loginError"),
    loginSubmitBtn: document.getElementById("loginSubmitBtn"),

    authLoginView: document.getElementById("authLoginView"),
    authForgotView: document.getElementById("authForgotView"),
    authResetView: document.getElementById("authResetView"),
    showForgotBtn: document.getElementById("showForgotBtn"),
    backToLoginFromForgot: document.getElementById("backToLoginFromForgot"),
    backToLoginFromReset: document.getElementById("backToLoginFromReset"),
    forgotPasswordForm: document.getElementById("forgotPasswordForm"),
    forgotEmail: document.getElementById("forgotEmail"),
    forgotError: document.getElementById("forgotError"),
    forgotSubmitBtn: document.getElementById("forgotSubmitBtn"),
    resetPasswordForm: document.getElementById("resetPasswordForm"),
    resetTokenInput: document.getElementById("resetTokenInput"),
    resetNewPassword: document.getElementById("resetNewPassword"),
    resetError: document.getElementById("resetError"),
    resetSubmitBtn: document.getElementById("resetSubmitBtn")
  };

  // =========================================================
  // Utilities
  // =========================================================
  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function applyTheme(theme) {
    const isDark = theme === "dark";
    const selectedTheme = isDark ? "dark" : "light";
    document.documentElement.dataset.theme = selectedTheme;
    localStorage.setItem("ta_theme", selectedTheme);

    [els.themeToggle, els.mobileThemeToggle].forEach((button) => {
      button.setAttribute("aria-pressed", String(isDark));
      button.setAttribute("aria-label", isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap");
      if (button === els.mobileThemeToggle) {
        const label = button.querySelector(".theme-toggle-label");
        if (label) label.textContent = isDark ? "Terang" : "Gelap";
      }
    });
  }

  function initializeTheme() {
    applyTheme(localStorage.getItem("ta_theme") === "dark" ? "dark" : "light");
  }

  function skeletonMarkup(label, type, count) {
    const items = Array.from({ length: count }, () => `
      <div class="skeleton-card skeleton-${type}" aria-hidden="true">
        <span class="skeleton-shape"></span>
        <span class="skeleton-lines"><i></i><i></i><i></i></span>
      </div>
    `).join("");
    return `<span class="sr-only">${label}</span>${items}`;
  }

  function setActiveNavigation(sectionId) {
    document.querySelectorAll("a.nav-link, a.mobile-tab").forEach((link) => {
      const active = link.hash === `#${sectionId}`;
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function updateUploadProgress(fileId, percent, message, failed = false) {
    const progress = document.getElementById(`${fileId}Progress`);
    if (!progress) return;
    const value = Math.max(0, Math.min(100, Math.round(percent)));
    progress.classList.remove("hidden", "is-error", "is-complete");
    if (failed) progress.classList.add("is-error");
    else if (value === 100) progress.classList.add("is-complete");
    progress.setAttribute("aria-valuenow", String(value));
    progress.querySelector(".upload-progress-fill").style.width = `${value}%`;
    progress.querySelector(".upload-progress-value").textContent = `${value}%`;
    progress.querySelector(".upload-progress-message").textContent = message;
  }

  function showToast(msg) {
    const prev = document.querySelector(".toast");
    if (prev) prev.remove();
    const el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  async function withSubmitLoading(form, label, action) {
    if (form.dataset.submitting === "true") return;

    const submitButton = form.querySelector('button[type="submit"]');
    const originalContent = submitButton?.innerHTML;
    form.dataset.submitting = "true";
    form.setAttribute("aria-busy", "true");
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.setAttribute("aria-busy", "true");
      submitButton.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${esc(label)}</span>`;
    }

    try {
      await action();
    } finally {
      if (form.isConnected) {
        delete form.dataset.submitting;
        form.removeAttribute("aria-busy");
      }
      if (submitButton?.isConnected) {
        submitButton.disabled = false;
        submitButton.removeAttribute("aria-busy");
        submitButton.innerHTML = originalContent;
      }
    }
  }

  function renderLogo(logoPath, name, small = false) {
    const cls = small ? "club-logo-sm" : "club-logo";
    if (logoPath) {
      return `<img src="${esc(API.getAssetUrl(logoPath))}" alt="Logo ${esc(name)}" class="${cls}" data-image-zoom tabindex="0" role="button" aria-label="Perbesar logo ${esc(name)}" />`;
    }
    const code = (name || "KB").replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase() || "KB";
    return `<span class="${cls}">${esc(code)}</span>`;
  }

  function renderPlayerPhoto(fotoPath, name) {
    if (fotoPath) {
      return `<img src="${esc(API.getAssetUrl(fotoPath))}" alt="${esc(name)}" class="player-photo" data-image-zoom tabindex="0" role="button" aria-label="Perbesar foto ${esc(name)}" />`;
    }
    const init = (name || "P")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
    return `<span class="player-photo">${esc(init)}</span>`;
  }

  function formatDateTime(dtStr) {
    if (!dtStr) return "-";
    const iso = String(dtStr).replace(" ", "T");
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return dtStr;
    return d.toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function getMatchElapsedMinutes(match) {
    if (!match?.kickoff_at) return 0;
    const value = String(match.kickoff_at).trim().replace(" ", "T");
    const timestamp = Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`);
    if (!Number.isFinite(timestamp)) return 0;
    return Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  }

  function updateMatchClocks() {
    document.querySelectorAll("[data-match-clock]").forEach((clock) => {
      const kickoffAt = clock.dataset.kickoff;
      if (!kickoffAt) {
        clock.textContent = "0′";
        return;
      }
      const minute = getMatchElapsedMinutes({ kickoff_at: kickoffAt });
      clock.textContent = `${minute}′`;
    });
  }

  function handleApiError(err) {
    if (err.status === 401) {
      API.setToken("", "");
      setAdminView(false);
      openLoginModal("Sesi JWT berakhir atau tidak valid. Silakan login kembali.");
      return;
    }
    showToast("Error: " + err.message);
  }

  // =========================================================
  // Data Fetching
  // =========================================================
  async function refreshOverview() {
    state.loading = true;
    state.error = "";
    els.connectionBanner.textContent = "Memuat data turnamen...";
    els.connectionBanner.classList.remove("hidden");
    els.connectionBanner.classList.add("loading");
    renderVisitorViews();

    try {
      const overview = await API.getOverview();
      state.data = overview;
      state.loading = false;
      els.connectionBanner.classList.add("hidden");
      els.connectionBanner.classList.remove("loading");
    } catch (err) {
      state.loading = false;
      state.error = err.message || "Tidak dapat terhubung ke PHP REST API.";
      els.connectionBanner.textContent =
        "Tidak dapat memuat data. Periksa koneksi API/MySQL, lalu coba lagi.";
      els.connectionBanner.classList.remove("hidden");
      els.connectionBanner.classList.remove("loading");
      els.connectionBanner.innerHTML =
        `<span>Gagal memuat data: ${esc(state.error)}</span>` +
        `<button type="button" class="status-retry" id="statusRetryBtn">Coba Lagi</button>`;
      const retryButton = document.getElementById("statusRetryBtn");
      if (retryButton) retryButton.addEventListener("click", refreshOverview);
    }
    renderVisitorViews();
    if (state.adminViewOpen) renderAdminWorkspace();
  }

  async function refreshLiveScores() {
    if (document.hidden || state.loading || state.adminViewOpen || state.liveRefreshInFlight) return;
    state.liveRefreshInFlight = true;
    try {
      const overview = await API.getOverview();
      if (state.adminViewOpen) return;
      const shouldRenderAll = Boolean(state.error);
      state.data = overview;
      state.error = "";
      els.connectionBanner.classList.add("hidden");
      els.connectionBanner.classList.remove("loading");
      if (shouldRenderAll) renderVisitorViews();
      else {
        renderMatches();
        renderKnockoutBracket();
      }
      updateMatchClocks();
      if (
        state.matchDetail
        && !state.adminViewOpen
        && els.matchDetailModal && !els.matchDetailModal.classList.contains("hidden")
        && els.playerProfileModal.classList.contains("hidden")
      ) {
        const matchId = state.matchDetail.match.id_pertandingan;
        const detail = await API.getMatchDetail(matchId);
        if (
          state.matchDetail
          && Number(state.matchDetail.match.id_pertandingan) === Number(matchId)
          && !els.matchDetailModal.classList.contains("hidden")
        ) {
          renderMatchDetail(detail);
        }
      }
    } catch (_err) {
      if (!state.error) {
        els.connectionBanner.textContent = "Skor belum berhasil diperbarui. Data terakhir tetap ditampilkan.";
        els.connectionBanner.classList.remove("hidden", "loading");
      }
    } finally {
      state.liveRefreshInFlight = false;
    }
  }

  // =========================================================
  // Visitor Views (8 Fitur Halaman Pengunjung)
  // =========================================================
  function renderVisitorViews() {
    if (state.loading) {
      [els.clubsGrid, els.playersGrid, els.standingsBody, els.topScorersList,
        els.liveMatchesGrid, els.scheduleGrid, els.resultsGrid, els.knockoutBracket].forEach((element) => {
        element.setAttribute("aria-busy", "true");
      });
      els.clubsGrid.innerHTML = skeletonMarkup("Memuat data klub...", "club", 3);
      els.playersGrid.innerHTML = skeletonMarkup("Memuat data pemain...", "player", 3);
      els.standingsBody.innerHTML = `<tr><td colspan="7" class="loading-table" aria-label="Memuat klasemen"><span class="skeleton-line"></span></td></tr>`;
      els.topScorersList.innerHTML = skeletonMarkup("Memuat top skor...", "row", 3);
      els.liveMatchesGrid.innerHTML = skeletonMarkup("Memuat pertandingan langsung...", "match", 1);
      els.scheduleGrid.innerHTML = skeletonMarkup("Memuat jadwal...", "match", 2);
      els.resultsGrid.innerHTML = skeletonMarkup("Memuat hasil...", "match", 2);
      els.knockoutBracket.innerHTML = skeletonMarkup("Memuat bagan gugur...", "match", 2);
      return;
    }

    [els.clubsGrid, els.playersGrid, els.standingsBody, els.topScorersList,
      els.liveMatchesGrid, els.scheduleGrid, els.resultsGrid, els.knockoutBracket].forEach((element) => {
      element.setAttribute("aria-busy", "false");
    });

    renderClubs();
    populatePlayerClubFilter();
    populatePlayerPositionFilter();
    renderPlayers();
    renderStandings();
    renderTopScorers();
    renderMatches();
    renderKnockoutBracket();
  }

  // 2. Daftar Klub
  function renderClubs() {
    const clubs = state.data.klub || [];
    if (!clubs.length) {
      els.clubsGrid.innerHTML = `<div class="empty-box">Belum ada klub terdaftar pada turnamen.</div>`;
      return;
    }
    els.clubsGrid.innerHTML = clubs
      .map(
        (c) => `
      <button type="button" class="club-card motion-reveal spotlight-card ${String(state.selectedClubFilter) === String(c.id_klub) ? "active" : ""}" data-club-detail="${esc(c.id_klub)}" aria-label="Lihat detail tim ${esc(c.nama_klub)}">
        ${renderLogo(c.logo, c.nama_klub)}
        <div>
          <strong>${esc(c.nama_klub)}</strong>
          <div class="muted-text">${esc(c.negara)}</div>
        </div>
        <span class="club-card-hint">Lihat detail tim</span>
      </button>
    `
      )
      .join("");
  }

  function renderClubDetail(club) {
    const standings = state.data.klasemen || [];
    const standingIndex = standings.findIndex((row) => Number(row.id_klub) === Number(club.id_klub));
    const standing = standingIndex >= 0 ? standings[standingIndex] : null;
    const upcoming = (state.data.pertandingan || []).filter((match) =>
      getMatchStatus(match) === "scheduled"
      && [match.id_klub_home, match.id_klub_away].some((id) => Number(id) === Number(club.id_klub))
    );
    const historyMarkup = `<p class="muted-text">Belum ada riwayat posisi kejuaraan. Data historis dapat ditampilkan setelah tersedia dari pengelolaan admin.</p>`;

    els.clubDetailContent.innerHTML = `
      <div class="match-detail-heading">
        <div>
          <span class="badge-stage">${esc(club.negara || "Tim turnamen")}</span>
          <h2 id="clubDetailTitle" class="modal-title">${esc(club.nama_klub)}</h2>
        </div>
      </div>
      <section class="match-detail-section">
        <h3>Posisi klasemen saat ini</h3>
        ${standing
          ? `<div class="club-standing-summary">
              <strong class="club-standing-rank">#${standingIndex + 1}</strong>
              <div><strong>${Number(standing.poin) || 0} poin</strong>
                <span class="muted-text">${Number(standing.main) || 0} dimainkan · ${Number(standing.menang) || 0} menang · ${Number(standing.seri) || 0} seri · ${Number(standing.kalah) || 0} kalah</span>
              </div>
            </div>`
          : `<p class="muted-text">Data klasemen tim ini belum tersedia.</p>`}
      </section>
      <section class="match-detail-section">
        <h3>Jadwal yang akan datang</h3>
        ${upcoming.length
          ? `<ul class="club-upcoming-list">${upcoming.map((match) => `
              <li>
                <span>${esc(formatDateTime(match.tanggal))}</span>
                <strong>${esc(match.nama_home)} vs ${esc(match.nama_away)}</strong>
                <small>${esc(match.babak)}</small>
              </li>`).join("")}</ul>`
          : `<p class="muted-text">Belum ada jadwal pertandingan mendatang untuk tim ini.</p>`}
      </section>
      <section class="match-detail-section">
        <h3>Riwayat posisi kejuaraan</h3>
        ${historyMarkup}
      </section>
      <button type="button" class="btn btn-outline btn-sm" data-filter-club="${esc(club.id_klub)}">Lihat pemain tim</button>
    `;
  }

  function openClubDetail(clubId, trigger = document.activeElement) {
    const club = (state.data.klub || []).find((item) => Number(item.id_klub) === Number(clubId));
    if (!club) return;
    clubDetailTrigger = trigger;
    renderClubDetail(club);
    els.clubDetailModal.classList.remove("hidden");
    document.body.classList.add("match-dialog-open");
    els.closeClubDetail.focus();
  }

  function closeClubDetail() {
    els.clubDetailModal.classList.add("hidden");
    document.body.classList.remove("match-dialog-open");
    if (clubDetailTrigger?.isConnected) clubDetailTrigger.focus();
    clubDetailTrigger = null;
  }

  function populatePlayerPositionFilter() {
    const options = FOOTBALL_POSITION_GROUPS.map((group) => `
      <optgroup label="${group.label}">
        <option value="group:${group.filter}">Semua ${group.label.toLowerCase()}</option>
        ${group.positions.map((position) =>
          `<option value="${position.code}">${position.label}</option>`
        ).join("")}
      </optgroup>
    `).join("");
    els.playerPosFilter.innerHTML = `<option value="">Semua Posisi</option>${options}`;
    els.playerPosFilter.value = state.selectedPosFilter;
  }

  function footballPositionOptionsHtml(selectedPosition = "") {
    return FOOTBALL_POSITION_GROUPS.map((group) => `
      <optgroup label="${group.label}">
        ${group.positions.map((position) => `
          <option value="${position.code}" ${selectedPosition === position.code ? "selected" : ""}>${position.label}</option>
        `).join("")}
      </optgroup>
    `).join("");
  }

  // 3. Profil Pemain
  function populatePlayerClubFilter() {
    const clubs = state.data.klub || [];
    els.playerClubFilter.innerHTML =
      `<option value="">Semua Klub</option>` +
      clubs.map((c) => `<option value="${c.id_klub}">${esc(c.nama_klub)}</option>`).join("");
    els.playerClubFilter.value = state.selectedClubFilter;
  }

  function renderPlayers() {
    const list = (state.data.pemain || []).filter((p) => {
      const okClub = !state.selectedClubFilter || String(p.id_klub) === String(state.selectedClubFilter);
      const position = String(p.posisi || "").toUpperCase();
      const selectedPosition = state.selectedPosFilter;
      const okPos = !selectedPosition
        || (selectedPosition.startsWith("group:")
          ? FOOTBALL_POSITION_GROUP[position] === selectedPosition.slice(6)
          : position === selectedPosition);
      return okClub && okPos;
    });

    if (!list.length) {
      els.playersGrid.innerHTML = `<div class="empty-box">Belum ada profil pemain yang sesuai filter.</div>`;
      return;
    }

    els.playersGrid.innerHTML = list
      .map(
        (p) => `
      <article class="player-card motion-reveal spotlight-card">
        ${renderPlayerPhoto(p.foto, p.nama_pemain)}
        <div class="player-info">
          <strong>${esc(p.nama_pemain)}</strong>
          <div class="player-club-line">
            ${renderLogo(p.logo_klub, p.nama_klub, true)}
            <span>${esc(p.nama_klub)}</span>
          </div>
          <div class="player-badges">
            <span class="tag">${esc(p.posisi)}</span>
            <span class="tag">#${esc(p.nomor_punggung)}</span>
            <span class="tag tag-goal">${p.jumlah_gol} Gol</span>
            <span class="tag">${p.jumlah_assist || 0} Assist</span>
          </div>
        </div>
      </article>
    `
      )
      .join("");
  }

  // 4. Klasemen
  function renderStandings() {
    const rows = state.data.klasemen || [];
    if (!rows.length) {
      els.standingsBody.innerHTML = `<tr><td colspan="7" style="padding:26px;color:var(--text-muted);">Belum ada data klasemen.</td></tr>`;
      return;
    }
    els.standingsBody.innerHTML = rows
      .map(
        (r, idx) => `
      <tr>
        <td><strong>${idx + 1}</strong></td>
        <td class="text-left">
          <div class="team-inline">
            ${renderLogo(r.logo, r.nama_klub, true)}
            <span>${esc(r.nama_klub)}</span>
          </div>
        </td>
        <td>${r.main}</td>
        <td>${r.menang}</td>
        <td>${r.seri}</td>
        <td>${r.kalah}</td>
        <td><strong style="color:var(--accent-bright);">${r.poin}</strong></td>
      </tr>
    `
      )
      .join("");
  }

  // 5. Top Skor
  function renderTopScorers() {
    const rows = state.data.top_skor || [];
    if (!rows.length) {
      els.topScorersList.innerHTML = `<div style="padding:24px;text-align:center;color:var(--text-muted);">Belum ada data top skor.</div>`;
      return;
    }
    els.topScorersList.innerHTML = rows
      .slice(0, 10)
      .map(
        (r, idx) => `
      <div class="scorer-row">
        <div class="scorer-left">
          <span class="scorer-rank">${idx + 1}</span>
          ${renderLogo(r.logo_klub, r.nama_klub, true)}
          <div>
            <strong>${esc(r.nama_pemain)}</strong>
            <div class="muted-text" style="font-size:0.76rem;">${esc(r.nama_klub)} • ${esc(r.posisi)} #${r.nomor_punggung}</div>
            <div class="muted-text" style="font-size:0.72rem;">${Number(r.jumlah_assist) || 0} assist</div>
          </div>
        </div>
        <div class="scorer-goals">
          <strong>${r.jumlah_gol}</strong>
          <span>Gol</span>
        </div>
      </div>
    `
      )
      .join("");
  }

  // 6. Jadwal Pertandingan & 7. Hasil Pertandingan
  function renderMatches() {
    const matches = state.data.pertandingan || [];
    const live = matches.filter((m) => getMatchStatus(m) === "live");
    const upcoming = matches.filter((m) => getMatchStatus(m) === "scheduled");
    const finished = matches.filter((m) => getMatchStatus(m) === "finished");

    els.liveMatchesGrid.innerHTML = live.length
      ? live.map((m) => renderMatchCard(m)).join("")
      : `<div class="empty-box">Belum ada pertandingan yang sedang berlangsung.</div>`;
    els.scheduleGrid.innerHTML = upcoming.length
      ? upcoming.map((m) => renderMatchCard(m)).join("")
      : `<div class="empty-box">Belum ada jadwal pertandingan yang akan berlangsung.</div>`;

    els.resultsGrid.innerHTML = finished.length
      ? finished.map((m) => renderMatchCard(m)).join("")
      : `<div class="empty-box">Belum ada hasil pertandingan yang selesai.</div>`;
  }

  function getMatchStatus(match) {
    const status = String(match.status_pertandingan || "").toLowerCase();
    if (["scheduled", "live", "finished"].includes(status)) return status;
    const hasScore = match.skor_home !== null && match.skor_home !== undefined
      && match.skor_away !== null && match.skor_away !== undefined;
    return hasScore ? "finished" : "scheduled";
  }

  function getMatchStatusLabel(status) {
    return {
      scheduled: "Terjadwal",
      live: "Berlangsung",
      finished: "Selesai"
    }[status] || "Terjadwal";
  }

  function renderMatchCard(m) {
    const status = getMatchStatus(m);
    const hasScore = m.skor_home !== null && m.skor_home !== undefined
      && m.skor_away !== null && m.skor_away !== undefined;
    const hasPenaltyScore = m.skor_penalti_home !== null && m.skor_penalti_home !== undefined
      && m.skor_penalti_away !== null && m.skor_penalti_away !== undefined;
    const penaltyHome = hasPenaltyScore ? Number(m.skor_penalti_home) : null;
    const penaltyAway = hasPenaltyScore ? Number(m.skor_penalti_away) : null;
    const penaltyHomeWin = hasPenaltyScore && penaltyHome > penaltyAway;
    const penaltyAwayWin = hasPenaltyScore && penaltyAway > penaltyHome;
    const homeWin = status === "finished" && hasScore
      && (Number(m.skor_home) > Number(m.skor_away) || (Number(m.skor_home) === Number(m.skor_away) && penaltyHomeWin));
    const awayWin = status === "finished" && hasScore
      && (Number(m.skor_away) > Number(m.skor_home) || (Number(m.skor_home) === Number(m.skor_away) && penaltyAwayWin));
    const penaltyResult = hasPenaltyScore
      ? `<div class="match-penalty">
          <span>Adu penalti: <strong>${penaltyHome} - ${penaltyAway}</strong></span>
          ${status === "finished" && (penaltyHomeWin || penaltyAwayWin)
            ? `<span class="penalty-winner">Menang adu penalti: ${esc(penaltyHomeWin ? m.nama_home : m.nama_away)}</span>`
            : ""}
        </div>`
      : "";
    const liveClock = status === "live"
      ? `<span class="match-clock" data-match-clock data-kickoff="${esc(m.kickoff_at || "")}">${getMatchElapsedMinutes(m)}′</span>`
      : "";
    return `
      <article class="match-card match-card-clickable motion-reveal spotlight-card"
        data-match-detail="${esc(m.id_pertandingan)}" tabindex="0" role="button"
        aria-label="Buka detail pertandingan ${esc(m.nama_home)} melawan ${esc(m.nama_away)}">
        <div class="match-top">
          <span class="badge-stage">${esc(m.babak)}</span>
          <span class="match-status match-status-${status}">${esc(getMatchStatusLabel(status))}</span>
        </div>
        ${liveClock}
        <span class="match-date">${esc(formatDateTime(m.tanggal))}</span>
        <div class="match-row ${homeWin ? "winner" : ""}">
          <div class="team-inline">
            ${renderLogo(m.logo_home, m.nama_home, true)}
            <strong>${esc(m.nama_home)}</strong>
          </div>
          <span class="match-score">${hasScore ? m.skor_home : "-"}</span>
        </div>
        <div class="match-row ${awayWin ? "winner" : ""}">
          <div class="team-inline">
            ${renderLogo(m.logo_away, m.nama_away, true)}
            <strong>${esc(m.nama_away)}</strong>
          </div>
          <span class="match-score">${hasScore ? m.skor_away : "-"}</span>
        </div>
        ${penaltyResult}
        <span class="match-detail-hint">Klik untuk melihat detail pertandingan</span>
      </article>
    `;
  }

  function renderMatchPlayerButton(player, statusText = "") {
    if (!player) return "";
    const initials = String(player.nama_pemain || "P")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0].toUpperCase())
      .join("");
    const photo = player.foto
      ? `<img src="${esc(API.getAssetUrl(player.foto))}" alt="" class="match-player-photo" />`
      : `<span class="match-player-photo match-player-initials">${esc(initials)}</span>`;
    return `
      <button type="button" class="match-player-button" data-match-player="${esc(player.id_pemain)}"
        aria-label="Lihat profil ${esc(player.nama_pemain)}">
        ${photo}
        <span class="match-player-copy">
          <strong>${esc(player.nama_pemain)}</strong>
          <small>#${esc(player.nomor_punggung ?? "-")} · ${esc(player.posisi_lapangan || player.posisi || "-")}</small>
          ${statusText ? `<small class="match-player-status">${esc(statusText)}</small>` : ""}
        </span>
      </button>
    `;
  }

  function getMatchPlayerStatus(playerId, events) {
    let yellowCards = 0;
    let redCard = false;
    let injured = false;
    events.forEach((event) => {
      if (Number(event.id_pemain) !== Number(playerId)) return;
      if (event.jenis_event === "yellow_card") yellowCards++;
      if (event.jenis_event === "red_card") redCard = true;
      if (event.jenis_event === "injury") injured = true;
      if (event.jenis_event === "injury_return") injured = false;
    });
    return [
      yellowCards ? `${yellowCards} kartu kuning` : "",
      redCard ? "Kartu merah" : "",
      injured ? "Cedera" : ""
    ].filter(Boolean).join(" · ");
  }

  function getActiveMatchPlayers(team, events) {
    const active = new Set((team.pemain || [])
      .filter((player) => player.peran === "starter")
      .map((player) => Number(player.id_pemain)));
    events.forEach((event) => {
      if (Number(event.id_klub) !== Number(team.id_klub)) return;
      if (event.jenis_event === "red_card") {
        active.delete(Number(event.id_pemain));
      } else if (event.jenis_event === "substitution") {
        active.delete(Number(event.id_pemain));
        if (event.id_pemain_kedua !== null) active.add(Number(event.id_pemain_kedua));
      }
    });
    return active;
  }

  function renderMatchTeamLineup(team, events) {
    const players = team.pemain || [];
    const activeIds = getActiveMatchPlayers(team, events);
    const activePlayers = players.filter((player) => activeIds.has(Number(player.id_pemain)));
    const positionGroups = FOOTBALL_POSITION_GROUPS.map((group) => {
      const groupPlayers = activePlayers.filter((player) =>
        FOOTBALL_POSITION_GROUP[player.posisi_lapangan] === group.filter
      );
      if (!groupPlayers.length) return "";
      return `
        <div class="match-pitch-line">
          <span class="match-pitch-position">${group.label}</span>
          <div class="match-pitch-players">
            ${groupPlayers.map((player) => renderMatchPlayerButton(
              player,
              getMatchPlayerStatus(player.id_pemain, events)
            )).join("")}
          </div>
        </div>
      `;
    }).join("");
    const substitutes = players.filter((player) =>
      player.peran === "substitute" && !activeIds.has(Number(player.id_pemain))
    );
    const hadLineup = players.length > 0;
    return `
      <section class="match-team-detail">
        <div class="match-team-heading">
          ${renderLogo(team.logo, team.nama_klub, true)}
          <div><h3>${esc(team.nama_klub)}</h3><span>Formasi ${esc(team.formasi)}</span></div>
        </div>
        <div class="match-pitch">
          ${positionGroups || `<p class="muted-text">${hadLineup ? "Susunan inti belum diatur." : "Susunan pemain belum tersedia."}</p>`}
        </div>
        ${substitutes.length ? `
          <div class="match-bench">
            <h4>Cadangan</h4>
            ${substitutes.map((player) => renderMatchPlayerButton(
              player,
              getMatchPlayerStatus(player.id_pemain, events)
            )).join("")}
          </div>` : ""}
      </section>
    `;
  }

  function getMatchEventLabel(event) {
    const player = esc(event.nama_pemain || "Pemain");
    const second = esc(event.nama_pemain_kedua || "Pemain");
    switch (event.jenis_event) {
      case "goal": return `Gol ${player}${event.nama_pemain_kedua ? ` · Assist ${second}` : ""}`;
      case "penalty_goal": return `Gol penalti masuk · ${player}`;
      case "penalty_miss": return `Penalti tidak masuk · ${player}`;
      case "shootout_goal": return `Adu penalti masuk · ${player}`;
      case "shootout_miss": return `Adu penalti tidak masuk · ${player}`;
      case "yellow_card": return `Kartu kuning · ${player}`;
      case "red_card": return `Kartu merah · ${player}`;
      case "injury": return `Cedera · ${player}`;
      case "injury_return": return `Kembali bermain · ${player}`;
      case "substitution": return `${player} keluar · ${second} masuk`;
      default: return player;
    }
  }

  function renderMatchEvent(event, isAdmin) {
    const eventClasses = {
      goal: "event-goal",
      penalty_goal: "event-goal",
      shootout_goal: "event-goal",
      yellow_card: "event-yellow",
      red_card: "event-red",
      injury: "event-injury"
    };
    return `
      <li class="match-event-row ${eventClasses[event.jenis_event] || ""}">
        <span class="match-event-minute">${Number(event.menit)}′</span>
        <div class="match-event-main">
          <strong>${esc(getMatchEventLabel(event))}</strong>
          <span>${esc(event.nama_klub)}</span>
          ${event.catatan ? `<small>${esc(event.catatan)}</small>` : ""}
        </div>
        ${isAdmin ? `<button type="button" class="btn-xs del" data-delete-match-event="${esc(event.id_event)}">Hapus</button>` : ""}
      </li>
    `;
  }

  function renderMatchLineupEditor(detail) {
    const teams = detail.teams || [];
    const players = state.data.pemain || [];
    return `
      <form id="matchLineupsForm" class="match-admin-form">
        <h3>Formasi &amp; susunan pemain</h3>
        <p class="muted-text">Pilih pemain inti dan cadangan untuk tiap klub. Foto pemain dapat diklik pada susunan pertandingan untuk membuka profil.</p>
        <div class="match-lineup-edit-grid">
          ${teams.map((team) => {
            const saved = new Map((team.pemain || []).map((player) => [String(player.id_pemain), player]));
            const clubPlayers = players.filter((player) => Number(player.id_klub) === Number(team.id_klub));
            return `
              <section class="match-lineup-edit-team" data-lineup-team="${esc(team.id_klub)}">
                <div class="form-group">
                  <label>Formasi ${esc(team.nama_klub)}</label>
                  <input type="text" maxlength="20" name="formasi" data-lineup-formation value="${esc(team.formasi || "4-4-2")}" required />
                </div>
                ${clubPlayers.length ? clubPlayers.map((player, index) => {
                  const row = saved.get(String(player.id_pemain));
                  return `
                    <div class="lineup-admin-player" data-lineup-player="${esc(player.id_pemain)}">
                      <span>${esc(player.nama_pemain)} <small>#${esc(player.nomor_punggung)}</small></span>
                      <select aria-label="Peran ${esc(player.nama_pemain)}" data-lineup-role>
                        <option value="" ${!row ? "selected" : ""}>Tidak dipilih</option>
                        <option value="starter" ${row?.peran === "starter" ? "selected" : ""}>Pemain inti</option>
                        <option value="substitute" ${row?.peran === "substitute" ? "selected" : ""}>Cadangan</option>
                      </select>
                      <select aria-label="Posisi ${esc(player.nama_pemain)}" data-lineup-position>
                        ${footballPositionOptionsHtml(row?.posisi_lapangan || player.posisi)}
                      </select>
                      <input type="hidden" data-lineup-order value="${row?.urutan ?? index}" />
                    </div>
                  `;
                }).join("") : `<p class="muted-text">Belum ada pemain terdaftar pada klub ini.</p>`}
              </section>
            `;
          }).join("")}
        </div>
        <button type="submit" class="btn btn-accent btn-sm">Simpan formasi &amp; susunan</button>
      </form>
    `;
  }

  function renderMatchEventEditor(detail) {
    const match = detail.match;
    const options = (detail.teams || []).map((team) =>
      `<option value="${esc(team.id_klub)}">${esc(team.nama_klub)}</option>`
    ).join("");
    if (getMatchStatus(match) === "scheduled") {
      return `<p class="muted-text">Ubah status pertandingan menjadi Berlangsung sebelum mencatat event. Timer kick-off dimulai otomatis saat disimpan.</p>`;
    }
    return `
      <form id="matchEventForm" class="match-admin-form">
        <h3>Catat event pertandingan</h3>
        <div class="form-row-2">
          <div class="form-group"><label for="matchEventType">Jenis event</label>
            <select id="matchEventType" name="jenis_event" required>
              <option value="goal">Gol</option>
              <option value="penalty_goal">Penalti pertandingan masuk</option>
              <option value="penalty_miss">Penalti pertandingan tidak masuk</option>
              <option value="shootout_goal">Adu penalti masuk</option>
              <option value="shootout_miss">Adu penalti tidak masuk</option>
              <option value="yellow_card">Kartu kuning</option>
              <option value="red_card">Kartu merah</option>
              <option value="injury">Cedera</option>
              <option value="injury_return">Kembali bermain setelah cedera</option>
              <option value="substitution">Pergantian pemain</option>
            </select>
          </div>
          <div class="form-group"><label for="matchEventTeam">Klub</label>
            <select id="matchEventTeam" name="id_klub" required>${options}</select>
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group"><label id="matchEventPlayerLabel" for="matchEventPlayer">Pemain</label>
            <select id="matchEventPlayer" name="id_pemain" required></select>
          </div>
          <div class="form-group"><label id="matchEventSecondLabel" for="matchEventSecond">Assist (opsional)</label>
            <select id="matchEventSecond" name="id_pemain_kedua"></select>
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group"><label for="matchEventMinute">Menit</label>
            <input id="matchEventMinute" name="menit" type="number" min="0" max="200" value="${getMatchElapsedMinutes(match)}" required />
          </div>
          <div class="form-group"><label for="matchEventNote">Catatan (opsional)</label>
            <input id="matchEventNote" name="catatan" maxlength="255" />
          </div>
        </div>
        <button type="submit" class="btn btn-accent btn-sm">Simpan event</button>
      </form>
    `;
  }

  function renderMatchDetail(detail) {
    state.matchDetail = detail;
    const match = detail.match;
    const events = detail.events || [];
    const teams = detail.teams || [];
    const homeTeam = teams.find((team) => Number(team.id_klub) === Number(match.id_klub_home));
    const awayTeam = teams.find((team) => Number(team.id_klub) === Number(match.id_klub_away));
    const hasScore = match.skor_home !== null && match.skor_away !== null;
    const hasPenalty = match.skor_penalti_home !== null && match.skor_penalti_away !== null;
    const injuries = new Map();
    events.forEach((event) => {
      if (event.jenis_event === "injury") injuries.set(Number(event.id_pemain), event);
      if (event.jenis_event === "injury_return") injuries.delete(Number(event.id_pemain));
    });
    const cards = events.filter((event) => ["yellow_card", "red_card"].includes(event.jenis_event));
    const isAdmin = isLoggedIn();
    const liveClock = getMatchStatus(match) === "live"
      ? `<span class="match-clock match-detail-clock" data-match-clock data-kickoff="${esc(match.kickoff_at || "")}">${getMatchElapsedMinutes(match)}′</span>`
      : "";
    els.matchDetailContent.innerHTML = `
      <div class="match-detail-heading">
        <div><span class="badge-stage">${esc(match.babak)}</span><h2 id="matchDetailTitle" class="modal-title">${esc(match.nama_home)} vs ${esc(match.nama_away)}</h2></div>
        <span class="match-status match-status-${getMatchStatus(match)}">${esc(getMatchStatusLabel(getMatchStatus(match)))}</span>
      </div>
      <div class="match-detail-scoreboard">
        <div class="match-detail-team-score">${renderLogo(match.logo_home, match.nama_home, true)}<strong>${hasScore ? Number(match.skor_home) : "-"}</strong></div>
        <span class="match-detail-separator">—</span>
        <div class="match-detail-team-score"><strong>${hasScore ? Number(match.skor_away) : "-"}</strong>${renderLogo(match.logo_away, match.nama_away, true)}</div>
        ${liveClock}
        ${hasPenalty ? `<div class="match-detail-penalty">Adu penalti ${Number(match.skor_penalti_home)} - ${Number(match.skor_penalti_away)}</div>` : ""}
      </div>
      <p class="muted-text">${esc(formatDateTime(match.tanggal))}</p>
      <div class="match-detail-summary">
        <div><strong>${cards.length}</strong><span>Kartu</span></div>
        <div><strong>${injuries.size}</strong><span>Pemain cedera</span></div>
        <div><strong>${events.filter((event) => ["goal", "penalty_goal", "shootout_goal"].includes(event.jenis_event)).length}</strong><span>Gol / penalti masuk</span></div>
      </div>
      <section class="match-detail-section">
        <h3>Formasi &amp; pemain di lapangan</h3>
        <div class="match-lineups">${homeTeam ? renderMatchTeamLineup(homeTeam, events) : ""}${awayTeam ? renderMatchTeamLineup(awayTeam, events) : ""}</div>
      </section>
      ${injuries.size ? `
        <section class="match-detail-section">
          <h3>Status cedera</h3>
          <div class="match-injury-list">${Array.from(injuries.values()).map((event) => `
            <div class="match-injury-item">${renderMatchPlayerButton(event, "Cedera")}</div>
          `).join("")}</div>
        </section>` : ""}
      <section class="match-detail-section">
        <h3>Timeline pertandingan</h3>
        ${events.length
          ? `<ol class="match-event-timeline">${events.map((event) => renderMatchEvent(event, isAdmin)).join("")}</ol>`
          : `<p class="empty-box">Belum ada event yang dicatat.</p>`}
      </section>
      ${isAdmin ? `
        <section class="match-detail-section match-admin-detail">
          ${renderMatchLineupEditor(detail)}
          ${renderMatchEventEditor(detail)}
        </section>` : ""}
    `;
    bindMatchDetailForms(detail);
    updateMatchClocks();
  }

  function populateMatchEventPlayers(detail) {
    const form = document.getElementById("matchEventForm");
    if (!form) return;
    const teamSelect = form.elements.id_klub;
    const team = (detail.teams || []).find((item) => Number(item.id_klub) === Number(teamSelect.value));
    const roster = (state.data.pemain || []).filter((player) => Number(player.id_klub) === Number(teamSelect.value));
    const type = form.elements.jenis_event.value;
    const firstLabel = document.getElementById("matchEventPlayerLabel");
    const secondLabel = document.getElementById("matchEventSecondLabel");
    const secondSelect = form.elements.id_pemain_kedua;
    if (type === "substitution") {
      firstLabel.textContent = "Pemain yang keluar";
      secondLabel.textContent = "Pemain pengganti yang masuk";
      secondSelect.required = true;
    } else if (type === "goal") {
      firstLabel.textContent = "Pencetak gol";
      secondLabel.textContent = "Assist (opsional)";
      secondSelect.required = false;
    } else {
      firstLabel.textContent = "Pemain";
      secondLabel.textContent = "Tidak digunakan";
      secondSelect.required = false;
    }
    const playerOptions = roster.map((player) =>
      `<option value="${esc(player.id_pemain)}">#${esc(player.nomor_punggung)} · ${esc(player.nama_pemain)}</option>`
    ).join("");
    form.elements.id_pemain.innerHTML = `<option value="">-- Pilih pemain --</option>${playerOptions}`;
    secondSelect.innerHTML = `<option value="">-- Pilih pemain --</option>${playerOptions}`;
    secondSelect.disabled = !["goal", "substitution"].includes(type);
    if (team && !roster.length) {
      form.elements.id_pemain.innerHTML = `<option value="">Belum ada pemain pada klub ini</option>`;
    }
  }

  function bindMatchDetailForms(detail) {
    const lineupsForm = document.getElementById("matchLineupsForm");
    if (lineupsForm) {
      lineupsForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        await withSubmitLoading(lineupsForm, "Menyimpan susunan...", async () => {
          const teams = Array.from(lineupsForm.querySelectorAll("[data-lineup-team]")).map((teamElement) => ({
            id_klub: Number(teamElement.dataset.lineupTeam),
            formasi: teamElement.querySelector("[data-lineup-formation]").value.trim(),
            pemain: Array.from(teamElement.querySelectorAll("[data-lineup-player]"))
              .map((playerElement) => ({
                id_pemain: Number(playerElement.dataset.lineupPlayer),
                peran: playerElement.querySelector("[data-lineup-role]").value,
                posisi_lapangan: playerElement.querySelector("[data-lineup-position]").value,
                urutan: Number(playerElement.querySelector("[data-lineup-order]").value)
              }))
              .filter((player) => player.peran)
          }));
          try {
            const response = await API.saveMatchLineups(detail.match.id_pertandingan, { teams });
            renderMatchDetail(response.detail);
            showToast("Formasi dan susunan pemain disimpan.");
          } catch (err) {
            handleApiError(err);
          }
        });
      });
    }

    const eventForm = document.getElementById("matchEventForm");
    if (eventForm) {
      populateMatchEventPlayers(detail);
      eventForm.elements.id_klub.addEventListener("change", () => populateMatchEventPlayers(detail));
      eventForm.elements.jenis_event.addEventListener("change", () => populateMatchEventPlayers(detail));
      eventForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        await withSubmitLoading(eventForm, "Mencatat event...", async () => {
          const formData = new FormData(eventForm);
          const player2 = String(formData.get("id_pemain_kedua") || "");
          const payload = {
            id_klub: Number(formData.get("id_klub")),
            jenis_event: String(formData.get("jenis_event")),
            menit: Number(formData.get("menit")),
            id_pemain: Number(formData.get("id_pemain")),
            id_pemain_kedua: player2 ? Number(player2) : null,
            catatan: String(formData.get("catatan") || "").trim()
          };
          try {
            const response = await API.createMatchEvent(detail.match.id_pertandingan, payload);
            state.data = response.overview;
            renderPlayers();
            renderTopScorers();
            renderMatchDetail(response.detail);
            renderMatches();
            renderKnockoutBracket();
            showToast("Event pertandingan dicatat.");
          } catch (err) {
            handleApiError(err);
          }
        });
      });
    }

    els.matchDetailContent.querySelectorAll("[data-delete-match-event]").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!confirm("Hapus event ini dan koreksi skor/statistik terkait?")) return;
        try {
          const response = await API.deleteMatchEvent(button.dataset.deleteMatchEvent);
          state.data = response.overview;
          renderPlayers();
          renderTopScorers();
          renderMatchDetail(response.detail);
          renderMatches();
          renderKnockoutBracket();
          showToast("Event pertandingan dihapus.");
        } catch (err) {
          handleApiError(err);
        }
      });
    });
  }

  async function openMatchDetail(matchId, trigger = document.activeElement) {
    const requestId = ++state.matchDetailRequest;
    matchDetailTrigger = trigger;
    els.matchDetailContent.innerHTML = `<p class="muted-text">Memuat detail pertandingan...</p>`;
    els.matchDetailModal.classList.remove("hidden");
    document.body.classList.add("match-dialog-open");
    els.closeMatchDetail.focus();
    try {
      const detail = await API.getMatchDetail(matchId);
      if (requestId !== state.matchDetailRequest) return;
      renderMatchDetail(detail);
    } catch (err) {
      if (requestId !== state.matchDetailRequest) return;
      els.matchDetailContent.innerHTML = `<p class="form-error" role="alert">Detail pertandingan gagal dimuat: ${esc(err.message)}</p>`;
    }
  }

  function closeMatchDetail() {
    const matchId = state.matchDetail?.match?.id_pertandingan;
    state.matchDetailRequest++;
    els.playerProfileModal.classList.add("hidden");
    els.matchDetailModal.classList.add("hidden");
    document.body.classList.remove("match-dialog-open");
    state.matchDetail = null;
    if (state.adminViewOpen && state.adminTab === "pertandingan") {
      renderAdminWorkspace();
      const matchButton = els.adminWorkspace.querySelector(`[data-match-detail="${matchId}"]`);
      if (matchButton) matchButton.focus();
    } else if (matchDetailTrigger?.isConnected) {
      matchDetailTrigger.focus();
    }
    matchDetailTrigger = null;
  }

  function openMatchPlayerProfile(playerId, trigger = document.activeElement) {
    const player = (state.data.pemain || []).find((item) => Number(item.id_pemain) === Number(playerId));
    if (!player) {
      showToast("Profil pemain tidak tersedia.");
      return;
    }
    const photo = player.foto
      ? `<img class="player-profile-photo" src="${esc(API.getAssetUrl(player.foto))}" alt="${esc(player.nama_pemain)}" />`
      : `<div class="player-profile-photo player-profile-initials">${esc(String(player.nama_pemain).split(/\s+/).slice(0, 2).map((word) => word[0]).join(""))}</div>`;
    els.playerProfileContent.innerHTML = `
      ${photo}
      <h2 id="playerProfileTitle" class="modal-title">${esc(player.nama_pemain)}</h2>
      <p class="muted-text">${esc(player.nama_klub)} · ${esc(player.posisi)} · #${esc(player.nomor_punggung)}</p>
      <div class="player-profile-stats">
        <div><strong>${Number(player.jumlah_gol) || 0}</strong><span>Gol</span></div>
        <div><strong>${Number(player.jumlah_assist) || 0}</strong><span>Assist</span></div>
      </div>
    `;
    playerProfileTrigger = trigger;
    els.playerProfileModal.classList.remove("hidden");
    els.closePlayerProfile.focus();
  }

  function closeMatchPlayerProfile() {
    els.playerProfileModal.classList.add("hidden");
    if (playerProfileTrigger?.isConnected) playerProfileTrigger.focus();
    playerProfileTrigger = null;
  }

  // 8. Bagan Sistem Gugur (Knockout Bracket berdasarkan kolom babak)
  function renderKnockoutBracket() {
    const matches = state.data.pertandingan || [];
    const knockoutMatches = matches.filter((m) => !/grup|penyisihan|liga/i.test(m.babak));

    if (!knockoutMatches.length) {
      els.knockoutBracket.innerHTML = `<div class="empty-box">Belum ada pertandingan fase sistem gugur (contoh babak: 16 Besar, Perempat Final, Semifinal, Final).</div>`;
      return;
    }

    const roundOrder = ["32 Besar", "16 Besar", "Perempat Final", "Semifinal", "Final"];
    const grouped = {};
    knockoutMatches.forEach((m) => {
      const b = m.babak || "Babak Gugur";
      if (!grouped[b]) grouped[b] = [];
      grouped[b].push(m);
    });

    const sortedRounds = Object.keys(grouped).sort((a, b) => {
      const ia = roundOrder.findIndex((r) => r.toLowerCase() === a.toLowerCase());
      const ib = roundOrder.findIndex((r) => r.toLowerCase() === b.toLowerCase());
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    els.knockoutBracket.innerHTML = `
      <div class="bracket-board">
        ${sortedRounds
          .map(
            (roundName) => `
          <div class="bracket-round motion-reveal spotlight-card">
            <div class="bracket-round-title">${esc(roundName)}</div>
            <div class="bracket-matches">
              ${grouped[roundName]
                .map((m) => {
                  const done = m.skor_home !== null && m.skor_home !== undefined
                    && m.skor_away !== null && m.skor_away !== undefined;
                  const status = getMatchStatus(m);
                  const hasPenaltyScore = m.skor_penalti_home !== null && m.skor_penalti_home !== undefined
                    && m.skor_penalti_away !== null && m.skor_penalti_away !== undefined;
                  const penaltyHome = hasPenaltyScore ? Number(m.skor_penalti_home) : null;
                  const penaltyAway = hasPenaltyScore ? Number(m.skor_penalti_away) : null;
                  const hWin = status === "finished" && done
                    && (Number(m.skor_home) > Number(m.skor_away)
                      || (Number(m.skor_home) === Number(m.skor_away) && penaltyHome !== null && penaltyHome > penaltyAway));
                  const aWin = status === "finished" && done
                    && (Number(m.skor_away) > Number(m.skor_home)
                      || (Number(m.skor_home) === Number(m.skor_away) && penaltyAway !== null && penaltyAway > penaltyHome));
                  return `
                  <div class="bracket-match-box">
                    <div class="bracket-team ${hWin ? "win" : ""}">
                      <div class="team-inline">${renderLogo(m.logo_home, m.nama_home, true)}<span>${esc(m.nama_home)}</span></div>
                      <strong>${m.skor_home !== null ? m.skor_home : "-"}</strong>
                    </div>
                    <div class="bracket-team ${aWin ? "win" : ""}">
                      <div class="team-inline">${renderLogo(m.logo_away, m.nama_away, true)}<span>${esc(m.nama_away)}</span></div>
                      <strong>${m.skor_away !== null ? m.skor_away : "-"}</strong>
                    </div>
                    ${hasPenaltyScore ? `<div class="bracket-penalty">Adu penalti ${penaltyHome} - ${penaltyAway}</div>` : ""}
                  </div>
                `;
                })
                .join("")}
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    `;
  }

  // =========================================================
  // Autentikasi Admin & View Toggle
  // =========================================================
  function isLoggedIn() {
    return Boolean(API.getToken());
  }

  function updateHeaderAuthUI() {
    if (isLoggedIn()) {
      els.adminToggleBtn.textContent = state.adminViewOpen ? "Halaman Pengunjung" : "Dashboard Admin";
      els.adminLogoutBtn.classList.remove("hidden");
    } else {
      els.adminToggleBtn.textContent = "Login Admin";
      els.adminLogoutBtn.classList.add("hidden");
    }
  }

  function setAdminView(open) {
    state.adminViewOpen = open && isLoggedIn();
    document.body.classList.toggle("admin-mode", state.adminViewOpen);
    if (state.adminViewOpen) {
      els.visitorSection.classList.add("hidden");
      els.adminSection.classList.remove("hidden");
      renderAdminWorkspace();
    } else {
      els.adminSection.classList.add("hidden");
      els.visitorSection.classList.remove("hidden");
      renderVisitorViews();
    }
    updateHeaderAuthUI();
    if (window.TALenis) window.TALenis.scrollTo(0);
    else {
      const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      window.scrollTo({ top: 0, behavior });
    }
  }

  function showAuthView(view) {
    els.authLoginView.classList.toggle("hidden", view !== "login");
    els.authForgotView.classList.toggle("hidden", view !== "forgot");
    els.authResetView.classList.toggle("hidden", view !== "reset");
  }

  function openLoginModal(errMsg = "") {
    showAuthView("login");
    els.loginError.textContent = errMsg;
    els.loginUsername.value = "";
    els.loginPassword.value = "";
    els.loginModal.classList.remove("hidden");
    els.loginUsername.focus();
  }

  function closeLoginModal() {
    els.loginModal.classList.add("hidden");
  }

  let imageLightboxTrigger = null;
  let matchDetailTrigger = null;
  let clubDetailTrigger = null;
  let playerProfileTrigger = null;

  function openImageLightbox(image) {
    imageLightboxTrigger = image;
    els.imageLightboxContent.src = image.currentSrc || image.src;
    els.imageLightboxContent.alt = image.alt;
    els.imageLightbox.classList.remove("hidden");
    document.body.classList.add("lightbox-open");
    els.closeImageLightbox.focus();
  }

  function closeImageLightbox() {
    els.imageLightbox.classList.add("hidden");
    document.body.classList.remove("lightbox-open");
    els.imageLightboxContent.removeAttribute("src");
    els.imageLightboxContent.alt = "";
    if (imageLightboxTrigger?.isConnected) imageLightboxTrigger.focus();
    imageLightboxTrigger = null;
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    els.loginError.textContent = "";
    els.loginSubmitBtn.disabled = true;
    els.loginSubmitBtn.textContent = "Memverifikasi...";

    try {
      const res = await API.login(els.loginUsername.value.trim(), els.loginPassword.value);
      API.setToken(res.token, res.admin?.username);
      closeLoginModal();
      setAdminView(true);
      showToast("Login berhasil! JWT aktif.");
    } catch (err) {
      els.loginError.textContent = err.message;
    } finally {
      els.loginSubmitBtn.disabled = false;
      els.loginSubmitBtn.textContent = "Masuk";
    }
  }

  async function handleForgotSubmit(e) {
    e.preventDefault();
    els.forgotError.textContent = "";
    els.forgotSubmitBtn.disabled = true;
    els.forgotSubmitBtn.textContent = "Memproses...";
    try {
      const data = await API.forgotPassword(els.forgotEmail.value.trim());
      els.resetTokenInput.value = "";
      els.resetNewPassword.value = "";
      els.resetError.textContent = "";
      showAuthView("reset");
      els.resetError.textContent = data.message || "Jika email terdaftar, instruksi reset akan dikirim.";
      showToast("Permintaan reset diproses.");
    } catch (err) {
      els.forgotError.textContent = err.message;
    } finally {
      els.forgotSubmitBtn.disabled = false;
      els.forgotSubmitBtn.textContent = "Kirim Permintaan Reset";
    }
  }

  async function handleResetSubmit(e) {
    e.preventDefault();
    els.resetError.textContent = "";
    els.resetSubmitBtn.disabled = true;
    els.resetSubmitBtn.textContent = "Menyimpan...";
    try {
      await API.resetPassword(els.resetTokenInput.value.trim(), els.resetNewPassword.value);
      showAuthView("login");
      els.loginError.textContent = "";
      showToast("Password berhasil diubah! Silakan login.");
    } catch (err) {
      els.resetError.textContent = err.message;
    } finally {
      els.resetSubmitBtn.disabled = false;
      els.resetSubmitBtn.textContent = "Simpan Password Baru";
    }
  }

  // =========================================================
  // Dashboard Pengelolaan Admin (5 Tab CRUD)
  // =========================================================
  function clubOptionsHtml(selectedId = "") {
    const clubs = state.data.klub || [];
    if (!clubs.length) return `<option value="">-- Tambah Klub Terlebih Dahulu --</option>`;
    return (
      `<option value="">-- Pilih Klub --</option>` +
      clubs
        .map((c) => `<option value="${c.id_klub}" ${String(c.id_klub) === String(selectedId) ? "selected" : ""}>${esc(c.nama_klub)}</option>`)
        .join("")
    );
  }

  function renderAdminWorkspace() {
    els.adminTabs.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.adminTab === state.adminTab);
    });

    if (state.adminTab === "klub") renderAdminKlub();
    else if (state.adminTab === "pemain") renderAdminPemain();
    else if (state.adminTab === "pertandingan") renderAdminPertandingan();
    else if (state.adminTab === "klasemen") renderAdminKlasemen();
    else if (state.adminTab === "statistik") renderAdminStatistik();
  }

  // 1. CRUD KLUB
  function renderAdminKlub() {
    const editId = state.editing.klub;
    const item = editId ? state.data.klub.find((c) => String(c.id_klub) === String(editId)) : null;

    els.adminWorkspace.innerHTML = `
      <div class="admin-grid">
        <div class="admin-card">
          <h3>${item ? "Edit Data Klub" : "Tambah Klub Baru"}</h3>
          <form id="formKlub" class="crud-form">
            <div class="form-group">
              <label>Nama Klub</label>
              <input type="text" name="nama_klub" value="${esc(item?.nama_klub || "")}" placeholder="Masukkan nama klub..." required />
            </div>
            <div class="form-group">
              <label>Negara</label>
              <input type="text" name="negara" value="${esc(item?.negara || "")}" placeholder="Masukkan negara asal klub..." required />
            </div>
            <div class="form-group">
              <label>Logo Klub (Lokasi file / URL / Upload)</label>
              <input type="text" name="logo" id="klubLogoInput" value="${esc(item?.logo || "")}" placeholder="uploads/logos/... atau upload file" />
              <input type="file" id="klubLogoFile" accept="image/*" style="margin-top:4px;" />
              <div class="upload-progress hidden" id="klubLogoFileProgress" role="progressbar" aria-label="Progres unggah logo klub" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                <div class="upload-progress-track"><span class="upload-progress-fill"></span></div>
                <span class="upload-progress-value">0%</span>
                <span class="upload-progress-message" aria-live="polite"></span>
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="submit" class="btn btn-accent btn-sm" style="flex:1;">${item ? "Simpan Perubahan" : "Simpan Klub"}</button>
              ${item ? `<button type="button" class="btn btn-ghost btn-sm" id="cancelKlubEdit">Batal</button>` : ""}
            </div>
          </form>
        </div>

        <div class="admin-card">
          <h3>Daftar Klub (${state.data.klub.length})</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th class="text-left">Klub</th><th>Negara</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.data.klub.length ? state.data.klub.map((c) => `
                  <tr>
                    <td class="text-left"><div class="team-inline">${renderLogo(c.logo, c.nama_klub, true)}<strong>${esc(c.nama_klub)}</strong></div></td>
                    <td>${esc(c.negara)}</td>
                    <td><div class="row-actions"><button class="btn-xs" data-edit-klub="${c.id_klub}">Edit</button><button class="btn-xs del" data-del-klub="${c.id_klub}">Hapus</button></div></td>
                  </tr>
                `).join("") : `<tr><td colspan="3" style="padding:24px;color:var(--text-muted);">Belum ada data klub.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById("klubLogoFile").addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      updateUploadProgress("klubLogoFile", 0, "Menyiapkan unggahan...");
      try {
        const path = await API.uploadImage(f, "logo", (percent) => {
          updateUploadProgress("klubLogoFile", percent, "Mengunggah logo klub...");
        });
        document.getElementById("klubLogoInput").value = path;
        updateUploadProgress("klubLogoFile", 100, "Unggah selesai.");
        showToast("Logo klub berhasil diunggah.");
      } catch (err) {
        updateUploadProgress("klubLogoFile", 0, err.message || "Unggah gagal.", true);
        handleApiError(err);
      }
    });

    const form = document.getElementById("formKlub");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      await withSubmitLoading(form, "Menyimpan klub...", async () => {
        const fd = new FormData(form);
        const payload = {
          nama_klub: String(fd.get("nama_klub")).trim(),
          negara: String(fd.get("negara")).trim(),
          logo: String(fd.get("logo") || "").trim()
        };
        try {
          const res = editId ? await API.updateKlub(editId, payload) : await API.createKlub(payload);
          state.data = res.overview;
          state.editing.klub = null;
          showToast(editId ? "Klub diperbarui!" : "Klub ditambahkan!");
          renderAdminWorkspace();
        } catch (err) {
          handleApiError(err);
        }
      });
    });

    const cancel = document.getElementById("cancelKlubEdit");
    if (cancel) cancel.addEventListener("click", () => { state.editing.klub = null; renderAdminKlub(); });
  }

  // 2. CRUD PEMAIN
  function renderAdminPemain() {
    const editId = state.editing.pemain;
    const item = editId ? state.data.pemain.find((p) => String(p.id_pemain) === String(editId)) : null;

    els.adminWorkspace.innerHTML = `
      <div class="admin-grid">
        <div class="admin-card">
          <h3>${item ? "Edit Data Pemain" : "Tambah Pemain Baru"}</h3>
          <form id="formPemain" class="crud-form">
            <div class="form-group">
              <label>Klub</label>
              <select name="id_klub" required>${clubOptionsHtml(item?.id_klub || "")}</select>
            </div>
            <div class="form-group">
              <label>Nama Pemain</label>
              <input type="text" name="nama_pemain" value="${esc(item?.nama_pemain || "")}" placeholder="Masukkan nama pemain..." required />
            </div>
            <div class="form-row-2">
              <div class="form-group">
                <label>Posisi</label>
                <select name="posisi" required>
                  <option value="">-- Pilih Posisi --</option>
                  ${footballPositionOptionsHtml(item?.posisi || "GK")}
                </select>
              </div>
              <div class="form-group">
                <label>Nomor Punggung</label>
                <input type="number" name="nomor_punggung" min="1" max="99" value="${item?.nomor_punggung ?? ""}" placeholder="1 - 99" required />
              </div>
            </div>
            <div class="form-group">
              <label>Foto Pemain (Lokasi file / URL / Upload)</label>
              <input type="text" name="foto" id="pemainFotoInput" value="${esc(item?.foto || "")}" placeholder="uploads/players/... atau upload file" />
              <input type="file" id="pemainFotoFile" accept="image/*" style="margin-top:4px;" />
              <div class="upload-progress hidden" id="pemainFotoFileProgress" role="progressbar" aria-label="Progres unggah foto pemain" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                <div class="upload-progress-track"><span class="upload-progress-fill"></span></div>
                <span class="upload-progress-value">0%</span>
                <span class="upload-progress-message" aria-live="polite"></span>
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="submit" class="btn btn-accent btn-sm" style="flex:1;">${item ? "Simpan Perubahan" : "Simpan Pemain"}</button>
              ${item ? `<button type="button" class="btn btn-ghost btn-sm" id="cancelPemainEdit">Batal</button>` : ""}
            </div>
          </form>
        </div>

        <div class="admin-card">
          <h3>Daftar Pemain (${state.data.pemain.length})</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th class="text-left">Pemain</th><th class="text-left">Klub</th><th>Posisi</th><th>No</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.data.pemain.length ? state.data.pemain.map((p) => `
                  <tr>
                    <td class="text-left"><div class="team-inline">${renderPlayerPhoto(p.foto, p.nama_pemain)}<strong>${esc(p.nama_pemain)}</strong></div></td>
                    <td class="text-left">${esc(p.nama_klub)}</td>
                    <td>${esc(p.posisi)}</td>
                    <td>#${esc(p.nomor_punggung)}</td>
                    <td><div class="row-actions"><button class="btn-xs" data-edit-pemain="${p.id_pemain}">Edit</button><button class="btn-xs del" data-del-pemain="${p.id_pemain}">Hapus</button></div></td>
                  </tr>
                `).join("") : `<tr><td colspan="5" style="padding:24px;color:var(--text-muted);">Belum ada data pemain.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById("pemainFotoFile").addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      updateUploadProgress("pemainFotoFile", 0, "Menyiapkan unggahan...");
      try {
        const path = await API.uploadImage(f, "player", (percent) => {
          updateUploadProgress("pemainFotoFile", percent, "Mengunggah foto pemain...");
        });
        document.getElementById("pemainFotoInput").value = path;
        updateUploadProgress("pemainFotoFile", 100, "Unggah selesai.");
        showToast("Foto pemain berhasil diunggah.");
      } catch (err) {
        updateUploadProgress("pemainFotoFile", 0, err.message || "Unggah gagal.", true);
        handleApiError(err);
      }
    });

    const form = document.getElementById("formPemain");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      await withSubmitLoading(form, "Menyimpan pemain...", async () => {
        const fd = new FormData(form);
        const payload = {
          id_klub: Number(fd.get("id_klub")),
          nama_pemain: String(fd.get("nama_pemain")).trim(),
          posisi: String(fd.get("posisi")).trim(),
          nomor_punggung: Number(fd.get("nomor_punggung")),
          foto: String(fd.get("foto") || "").trim()
        };
        try {
          const res = editId ? await API.updatePemain(editId, payload) : await API.createPemain(payload);
          state.data = res.overview;
          state.editing.pemain = null;
          showToast(editId ? "Pemain diperbarui!" : "Pemain ditambahkan!");
          renderAdminWorkspace();
        } catch (err) {
          handleApiError(err);
        }
      });
    });

    const cancel = document.getElementById("cancelPemainEdit");
    if (cancel) cancel.addEventListener("click", () => { state.editing.pemain = null; renderAdminPemain(); });
  }

  // 3. CRUD JADWAL & HASIL PERTANDINGAN
  function renderAdminPertandingan() {
    const editId = state.editing.pertandingan;
    const item = editId ? state.data.pertandingan.find((m) => String(m.id_pertandingan) === String(editId)) : null;
    const dtVal = item?.tanggal ? String(item.tanggal).replace(" ", "T").slice(0, 16) : "";
    const scoreLocked = Number(item?.event_score_count) > 0;
    const shootoutLocked = Number(item?.event_shootout_count) > 0;

    els.adminWorkspace.innerHTML = `
      <div class="admin-grid">
        <div class="admin-card">
          <h3>${item ? "Edit Pertandingan" : "Tambah Jadwal / Hasil Pertandingan"}</h3>
          <form id="formPertandingan" class="crud-form">
            <div class="form-row-2">
              <div class="form-group"><label>Klub Kandang (Home)</label><select name="id_klub_home" required>${clubOptionsHtml(item?.id_klub_home || "")}</select></div>
              <div class="form-group"><label>Klub Tandang (Away)</label><select name="id_klub_away" required>${clubOptionsHtml(item?.id_klub_away || "")}</select></div>
            </div>
            <div class="form-row-2">
              <div class="form-group"><label>Skor Home ${scoreLocked ? "(dari event gol)" : "(isi 0 jika belum mencetak gol)"}</label><input type="number" name="skor_home" min="0" value="${item?.skor_home ?? ""}" placeholder="Kosong" ${scoreLocked ? "readonly" : ""} /></div>
              <div class="form-group"><label>Skor Away ${scoreLocked ? "(dari event gol)" : "(isi 0 jika belum mencetak gol)"}</label><input type="number" name="skor_away" min="0" value="${item?.skor_away ?? ""}" placeholder="Kosong" ${scoreLocked ? "readonly" : ""} /></div>
            </div>
            <div class="form-group">
              <label>Status Pertandingan</label>
              <select name="status_pertandingan" required>
                <option value="scheduled" ${getMatchStatus(item || {}) === "scheduled" ? "selected" : ""}>Terjadwal</option>
                <option value="live" ${getMatchStatus(item || {}) === "live" ? "selected" : ""}>Berlangsung</option>
                <option value="finished" ${getMatchStatus(item || {}) === "finished" ? "selected" : ""}>Selesai</option>
              </select>
            </div>
            <div class="form-row-2">
              <div class="form-group"><label>Skor penalti Home</label><input type="number" name="skor_penalti_home" min="0" value="${item?.skor_penalti_home ?? ""}" placeholder="Opsional" ${shootoutLocked ? "readonly" : ""} /></div>
              <div class="form-group"><label>Skor penalti Away</label><input type="number" name="skor_penalti_away" min="0" value="${item?.skor_penalti_away ?? ""}" placeholder="Opsional" ${shootoutLocked ? "readonly" : ""} /></div>
            </div>
            <p class="muted-text">Skor adu penalti hanya diisi saat skor reguler imbang. Setelah event gol/tendangan dicatat, skor terkait diperbarui otomatis dari detail pertandingan.</p>
            ${item ? `<button type="button" class="btn btn-outline btn-sm" data-match-detail="${item.id_pertandingan}">Kelola detail, susunan &amp; event pertandingan</button>` : ""}
            <div class="form-group">
              <label>Tanggal &amp; Waktu Pertandingan</label>
              <input type="datetime-local" name="tanggal" value="${esc(dtVal)}" required />
            </div>
            <div class="form-group">
              <label>Babak Pertandingan</label>
              <input type="text" name="babak" list="babakList" value="${esc(item?.babak || "")}" placeholder="cth: Penyisihan Grup / 16 Besar / Perempat Final / Semifinal / Final" required />
              <datalist id="babakList">
                <option value="Penyisihan Grup"></option>
                <option value="16 Besar"></option>
                <option value="Perempat Final"></option>
                <option value="Semifinal"></option>
                <option value="Final"></option>
              </datalist>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="submit" class="btn btn-accent btn-sm" style="flex:1;">${item ? "Simpan Perubahan" : "Simpan Pertandingan"}</button>
              ${item ? `<button type="button" class="btn btn-ghost btn-sm" id="cancelMatchEdit">Batal</button>` : ""}
            </div>
          </form>
        </div>

        <div class="admin-card">
          <h3>Daftar Pertandingan (${state.data.pertandingan.length})</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th class="text-left">Pertandingan</th><th>Skor</th><th>Status</th><th>Babak</th><th>Tanggal</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.data.pertandingan.length ? state.data.pertandingan.map((m) => `
                  <tr>
                    <td class="text-left"><strong>${esc(m.nama_home)} vs ${esc(m.nama_away)}</strong></td>
                    <td>${m.skor_home !== null && m.skor_away !== null ? `<strong>${m.skor_home} - ${m.skor_away}</strong>${m.skor_penalti_home !== null && m.skor_penalti_away !== null ? `<br><small class="muted-text">Penalti ${m.skor_penalti_home} - ${m.skor_penalti_away}</small>` : ""}` : `<span class="muted-text">-</span>`}</td>
                    <td><span class="match-status match-status-${getMatchStatus(m)}">${esc(getMatchStatusLabel(getMatchStatus(m)))}</span></td>
                    <td><span class="badge-stage">${esc(m.babak)}</span></td>
                    <td>${esc(formatDateTime(m.tanggal))}</td>
                    <td><div class="row-actions"><button class="btn-xs" data-match-detail="${m.id_pertandingan}">Detail</button><button class="btn-xs" data-edit-match="${m.id_pertandingan}">Edit</button><button class="btn-xs del" data-del-match="${m.id_pertandingan}">Hapus</button></div></td>
                  </tr>
                `).join("") : `<tr><td colspan="6" style="padding:24px;color:var(--text-muted);">Belum ada jadwal atau hasil pertandingan.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    const form = document.getElementById("formPertandingan");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      await withSubmitLoading(form, "Menyimpan pertandingan...", async () => {
        const fd = new FormData(form);
        const sh = String(fd.get("skor_home") || "").trim();
        const sa = String(fd.get("skor_away") || "").trim();
        const sph = String(fd.get("skor_penalti_home") || "").trim();
        const spa = String(fd.get("skor_penalti_away") || "").trim();
        const payload = {
          id_klub_home: Number(fd.get("id_klub_home")),
          id_klub_away: Number(fd.get("id_klub_away")),
          skor_home: sh === "" ? null : Number(sh),
          skor_away: sa === "" ? null : Number(sa),
          status_pertandingan: String(fd.get("status_pertandingan") || "scheduled"),
          skor_penalti_home: sph === "" ? null : Number(sph),
          skor_penalti_away: spa === "" ? null : Number(spa),
          tanggal: String(fd.get("tanggal")).trim(),
          babak: String(fd.get("babak")).trim()
        };
        try {
          const res = editId ? await API.updatePertandingan(editId, payload) : await API.createPertandingan(payload);
          state.data = res.overview;
          state.editing.pertandingan = null;
          showToast(editId ? "Pertandingan diperbarui!" : "Pertandingan ditambahkan!");
          renderAdminWorkspace();
        } catch (err) {
          handleApiError(err);
        }
      });
    });

    const cancel = document.getElementById("cancelMatchEdit");
    if (cancel) cancel.addEventListener("click", () => { state.editing.pertandingan = null; renderAdminPertandingan(); });
  }

  // 4. CRUD KLASEMEN
  function renderAdminKlasemen() {
    const editId = state.editing.klasemen;
    const item = editId ? state.data.klasemen.find((k) => String(k.id_klasemen) === String(editId)) : null;

    els.adminWorkspace.innerHTML = `
      <div class="admin-grid">
        <div class="admin-card">
          <h3>${item ? "Edit Klasemen Klub" : "Simpan Data Klasemen"}</h3>
          <form id="formKlasemen" class="crud-form">
            <div class="form-group"><label>Klub</label><select name="id_klub" required>${clubOptionsHtml(item?.id_klub || "")}</select></div>
            <div class="form-row-3">
              <div class="form-group"><label>Main</label><input type="number" name="main" min="0" value="${item?.main ?? ""}" placeholder="0" required /></div>
              <div class="form-group"><label>Menang</label><input type="number" name="menang" min="0" value="${item?.menang ?? ""}" placeholder="0" required /></div>
              <div class="form-group"><label>Seri</label><input type="number" name="seri" min="0" value="${item?.seri ?? ""}" placeholder="0" required /></div>
            </div>
            <div class="form-row-2">
              <div class="form-group"><label>Kalah</label><input type="number" name="kalah" min="0" value="${item?.kalah ?? ""}" placeholder="0" required /></div>
              <div class="form-group"><label>Poin</label><input type="number" name="poin" min="0" value="${item?.poin ?? ""}" placeholder="0" required /></div>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="submit" class="btn btn-accent btn-sm" style="flex:1;">Simpan Klasemen</button>
              ${item ? `<button type="button" class="btn btn-ghost btn-sm" id="cancelKlasemenEdit">Batal</button>` : ""}
            </div>
          </form>
        </div>

        <div class="admin-card">
          <div class="section-head compact">
            <h3>Tabel Klasemen (${state.data.klasemen.length})</h3>
            <button type="button" class="btn btn-outline btn-sm" id="recalcKlasemenBtn">Hitung Otomatis dari Hasil</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th class="text-left">Klub</th><th>M</th><th>Mng</th><th>S</th><th>K</th><th>Poin</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.data.klasemen.length ? state.data.klasemen.map((r, i) => `
                  <tr>
                    <td>${i + 1}</td>
                    <td class="text-left"><div class="team-inline">${renderLogo(r.logo, r.nama_klub, true)}<span>${esc(r.nama_klub)}</span></div></td>
                    <td>${r.main}</td><td>${r.menang}</td><td>${r.seri}</td><td>${r.kalah}</td>
                    <td><strong style="color:var(--accent-bright);">${r.poin}</strong></td>
                    <td><div class="row-actions"><button class="btn-xs" data-edit-klasemen="${r.id_klasemen}">Edit</button><button class="btn-xs del" data-del-klasemen="${r.id_klasemen}">Hapus</button></div></td>
                  </tr>
                `).join("") : `<tr><td colspan="8" style="padding:24px;color:var(--text-muted);">Belum ada data klasemen.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById("recalcKlasemenBtn").addEventListener("click", async () => {
      try {
        const res = await API.recalculateKlasemen();
        state.data = res.overview;
        showToast("Klasemen dihitung ulang dari hasil pertandingan!");
        renderAdminWorkspace();
      } catch (err) {
        handleApiError(err);
      }
    });

    const form = document.getElementById("formKlasemen");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      await withSubmitLoading(form, "Menyimpan klasemen...", async () => {
        const fd = new FormData(form);
        const payload = {
          id_klub: Number(fd.get("id_klub")),
          main: Number(fd.get("main")),
          menang: Number(fd.get("menang")),
          seri: Number(fd.get("seri")),
          kalah: Number(fd.get("kalah")),
          poin: Number(fd.get("poin"))
        };
        try {
          const res = await API.saveKlasemen(payload, editId);
          state.data = res.overview;
          state.editing.klasemen = null;
          showToast("Klasemen disimpan!");
          renderAdminWorkspace();
        } catch (err) {
          handleApiError(err);
        }
      });
    });

    const cancel = document.getElementById("cancelKlasemenEdit");
    if (cancel) cancel.addEventListener("click", () => { state.editing.klasemen = null; renderAdminKlasemen(); });
  }

  // 5. CRUD STATISTIK GOL PEMAIN
  function renderAdminStatistik() {
    const players = state.data.pemain || [];
    const stats = state.data.top_skor || [];
    const editId = state.editing.statistik;
    const item = editId ? stats.find((s) => String(s.id_statistik) === String(editId)) : null;

    els.adminWorkspace.innerHTML = `
      <div class="admin-grid">
        <div class="admin-card">
          <h3>${item ? "Edit Statistik Pemain" : "Atur Statistik Pemain"}</h3>
          <form id="formStatistik" class="crud-form">
            <div class="form-group">
              <label>Pemain</label>
              <select name="id_pemain" required>
                <option value="">-- Pilih Pemain --</option>
                ${players.map((p) => `<option value="${p.id_pemain}" ${String(p.id_pemain) === String(item?.id_pemain || "") ? "selected" : ""}>${esc(p.nama_pemain)} (${esc(p.nama_klub)})</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label>Jumlah Gol</label>
              <input type="number" name="jumlah_gol" min="0" value="${item?.jumlah_gol ?? ""}" placeholder="0" required />
            </div>
            <div class="form-group">
              <label>Jumlah Assist</label>
              <input type="number" name="jumlah_assist" min="0" value="${item?.jumlah_assist ?? ""}" placeholder="0" required />
            </div>
            <div style="display:flex;gap:8px;">
              <button type="submit" class="btn btn-accent btn-sm" style="flex:1;">Simpan Statistik</button>
              ${item ? `<button type="button" class="btn btn-ghost btn-sm" id="cancelStatEdit">Batal</button>` : ""}
            </div>
          </form>
        </div>

        <div class="admin-card">
          <h3>Statistik Gol &amp; Top Skor (${stats.length})</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th class="text-left">Pemain</th><th class="text-left">Klub</th><th>Gol</th><th>Assist</th><th>Aksi</th></tr></thead>
              <tbody>
                ${stats.length ? stats.map((s, idx) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td class="text-left"><strong>${esc(s.nama_pemain)}</strong></td>
                    <td class="text-left">${esc(s.nama_klub)}</td>
                    <td><strong style="color:var(--accent-bright);">${s.jumlah_gol}</strong></td>
                    <td>${Number(s.jumlah_assist) || 0}</td>
                    <td>
                      <div class="row-actions">
                        <button class="btn-xs" data-inc-gol="${s.id_statistik}" data-cur-gol="${s.jumlah_gol}">+1 Gol</button>
                        <button class="btn-xs" data-inc-assist="${s.id_statistik}" data-cur-assist="${s.jumlah_assist || 0}">+1 Assist</button>
                        <button class="btn-xs" data-edit-stat="${s.id_statistik}">Edit</button>
                        <button class="btn-xs del" data-del-stat="${s.id_statistik}">Hapus</button>
                      </div>
                    </td>
                  </tr>
                `).join("") : `<tr><td colspan="6" style="padding:24px;color:var(--text-muted);">Belum ada statistik pemain.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    const form = document.getElementById("formStatistik");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      await withSubmitLoading(form, "Menyimpan statistik...", async () => {
        const fd = new FormData(form);
        const payload = {
          id_pemain: Number(fd.get("id_pemain")),
          jumlah_gol: Number(fd.get("jumlah_gol")),
          jumlah_assist: Number(fd.get("jumlah_assist"))
        };
        try {
          const res = await API.saveStatistikGol(payload, editId);
          state.data = res.overview;
          state.editing.statistik = null;
          showToast("Statistik gol diperbarui!");
          renderAdminWorkspace();
        } catch (err) {
          handleApiError(err);
        }
      });
    });

    const cancel = document.getElementById("cancelStatEdit");
    if (cancel) cancel.addEventListener("click", () => { state.editing.statistik = null; renderAdminStatistik(); });
  }

  // =========================================================
  // Event Binding
  // =========================================================
  function bindEvents() {
    els.mobileMenuBtn.addEventListener("click", () => {
      const open = els.mainNav.classList.toggle("open");
      els.mobileMenuBtn.setAttribute("aria-expanded", String(open));
    });

    const toggleTheme = () => {
      applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    };
    els.themeToggle.addEventListener("click", toggleTheme);
    els.mobileThemeToggle.addEventListener("click", toggleTheme);

    if (window.Lenis && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.TALenis = new window.Lenis({ autoRaf: true, anchors: true });
    }

    if ("IntersectionObserver" in window) {
      const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveNavigation(entry.target.id);
        });
      }, { rootMargin: "-24% 0px -66% 0px" });
      document.querySelectorAll("#visitorSection section[id]").forEach((section) => {
        sectionObserver.observe(section);
      });
    }

    document.addEventListener("pointermove", (event) => {
      const card = event.target.closest?.(".spotlight-card");
      if (!card) return;
      const bounds = card.getBoundingClientRect();
      card.style.setProperty("--spotlight-x", `${event.clientX - bounds.left}px`);
      card.style.setProperty("--spotlight-y", `${event.clientY - bounds.top}px`);
    }, { passive: true });

    document.addEventListener("error", (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement)) return;
      if (image.dataset.fallbackApplied === "true") return;
      image.dataset.fallbackApplied = "true";
      image.alt = "Gambar tidak tersedia";
      image.removeAttribute("data-image-zoom");
      image.removeAttribute("tabindex");
      image.removeAttribute("role");
      image.style.objectFit = "contain";
      image.style.visibility = "hidden";
    }, true);

    document.addEventListener("click", (event) => {
      const image = event.target.closest?.("img[data-image-zoom]");
      if (!image) return;
      event.preventDefault();
      event.stopPropagation();
      openImageLightbox(image);
    }, true);

    document.addEventListener("keydown", (event) => {
      if (els.imageLightbox.classList.contains("hidden")) {
        const image = event.target.closest?.("img[data-image-zoom]");
        if (image && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          openImageLightbox(image);
        }
        return;
      }

      if (event.key === "Escape") {
        closeImageLightbox();
      } else if (event.key === "Tab") {
        event.preventDefault();
        els.closeImageLightbox.focus();
      }
    });

    els.closeImageLightbox.addEventListener("click", closeImageLightbox);
    els.imageLightbox.addEventListener("click", (event) => {
      if (event.target === els.imageLightbox) closeImageLightbox();
    });

    els.closeMatchDetail.addEventListener("click", closeMatchDetail);
    els.matchDetailModal.addEventListener("click", (event) => {
      if (event.target === els.matchDetailModal) closeMatchDetail();
    });
    els.closeClubDetail.addEventListener("click", closeClubDetail);
    els.clubDetailModal.addEventListener("click", (event) => {
      if (event.target === els.clubDetailModal) closeClubDetail();
      const filterButton = event.target.closest("[data-filter-club]");
      if (!filterButton) return;
      state.selectedClubFilter = String(filterButton.dataset.filterClub);
      renderClubs();
      els.playerClubFilter.value = state.selectedClubFilter;
      renderPlayers();
      closeClubDetail();
      document.getElementById("pemain").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    els.closePlayerProfile.addEventListener("click", closeMatchPlayerProfile);
    els.playerProfileModal.addEventListener("click", (event) => {
      if (event.target === els.playerProfileModal) closeMatchPlayerProfile();
    });
    const trapDialogFocus = (event, modal, close) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(modal.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      )).filter((element) => !element.classList.contains("hidden") && element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    els.matchDetailModal.addEventListener("keydown", (event) => {
      trapDialogFocus(event, els.matchDetailModal, closeMatchDetail);
    });
    els.clubDetailModal.addEventListener("keydown", (event) => {
      trapDialogFocus(event, els.clubDetailModal, closeClubDetail);
    });
    els.playerProfileModal.addEventListener("keydown", (event) => {
      event.stopPropagation();
      trapDialogFocus(event, els.playerProfileModal, closeMatchPlayerProfile);
    });
    document.addEventListener("click", (event) => {
      const playerButton = event.target.closest?.("[data-match-player]");
      if (playerButton) {
        event.preventDefault();
        event.stopPropagation();
        openMatchPlayerProfile(playerButton.dataset.matchPlayer, playerButton);
        return;
      }
      const matchCard = event.target.closest?.("[data-match-detail]");
      if (matchCard && !state.adminViewOpen) {
        openMatchDetail(matchCard.dataset.matchDetail, matchCard);
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (event.target.closest?.("[data-image-zoom], [data-match-player]")) return;
      const matchCard = event.target.closest?.("[data-match-detail]");
      if (!matchCard || state.adminViewOpen) return;
      event.preventDefault();
      openMatchDetail(matchCard.dataset.matchDetail, matchCard);
    });

    els.mainNav.addEventListener("click", (e) => {
      const link = e.target.closest(".nav-link");
      if (!link) return;
      if (state.adminViewOpen) setAdminView(false);
      els.mainNav.querySelectorAll(".nav-link").forEach((a) => a.classList.remove("active"));
      link.classList.add("active");
      els.mainNav.classList.remove("open");
      els.mobileMenuBtn.setAttribute("aria-expanded", "false");
      setActiveNavigation(link.hash.slice(1));
    });

    els.mobileTabBar.addEventListener("click", (event) => {
      const link = event.target.closest("a.mobile-tab");
      if (!link) return;
      setActiveNavigation(link.hash.slice(1));
      els.mainNav.classList.remove("open");
      els.mobileMenuBtn.setAttribute("aria-expanded", "false");
    });

    els.clubsGrid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-club-detail]");
      if (!card) return;
      openClubDetail(card.dataset.clubDetail, card);
    });

    els.playerClubFilter.addEventListener("change", (e) => {
      state.selectedClubFilter = e.target.value;
      renderClubs();
      renderPlayers();
    });

    els.playerPosFilter.addEventListener("change", (e) => {
      state.selectedPosFilter = e.target.value;
      renderPlayers();
    });

    els.adminToggleBtn.addEventListener("click", () => {
      if (!isLoggedIn()) openLoginModal();
      else setAdminView(!state.adminViewOpen);
    });

    els.adminLogoutBtn.addEventListener("click", () => {
      API.setToken("", "");
      setAdminView(false);
      showToast("Logout berhasil.");
    });

    els.backToVisitorBtn.addEventListener("click", () => setAdminView(false));
    els.closeLoginModal.addEventListener("click", closeLoginModal);
    els.loginModal.addEventListener("click", (e) => { if (e.target === els.loginModal) closeLoginModal(); });
    els.loginModal.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeLoginModal();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(els.loginModal.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      )).filter((element) => !element.classList.contains("hidden") && element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    els.adminLoginForm.addEventListener("submit", handleLoginSubmit);

    els.showForgotBtn.addEventListener("click", () => {
      els.forgotError.textContent = "";
      showAuthView("forgot");
    });
    els.backToLoginFromForgot.addEventListener("click", () => showAuthView("login"));
    els.backToLoginFromReset.addEventListener("click", () => showAuthView("login"));
    els.forgotPasswordForm.addEventListener("submit", handleForgotSubmit);
    els.resetPasswordForm.addEventListener("submit", handleResetSubmit);

    els.adminTabs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-admin-tab]");
      if (!btn) return;
      state.adminTab = btn.dataset.adminTab;
      renderAdminWorkspace();
    });

    els.adminWorkspace.addEventListener("click", async (e) => {
      try {
        const ek = e.target.closest("[data-edit-klub]");
        if (ek) { state.editing.klub = ek.dataset.editKlub; renderAdminKlub(); return; }
        const dk = e.target.closest("[data-del-klub]");
        if (dk && confirm("Hapus klub ini? Semua pemain, klasemen, dan laga terkait akan terhapus.")) {
          state.data = (await API.deleteKlub(dk.dataset.delKlub)).overview;
          showToast("Klub dihapus."); renderAdminWorkspace(); return;
        }

        const ep = e.target.closest("[data-edit-pemain]");
        if (ep) { state.editing.pemain = ep.dataset.editPemain; renderAdminPemain(); return; }
        const dp = e.target.closest("[data-del-pemain]");
        if (dp && confirm("Hapus pemain ini?")) {
          state.data = (await API.deletePemain(dp.dataset.delPemain)).overview;
          showToast("Pemain dihapus."); renderAdminWorkspace(); return;
        }

        const matchDetail = e.target.closest("[data-match-detail]");
        if (matchDetail) { openMatchDetail(matchDetail.dataset.matchDetail, matchDetail); return; }

        const em = e.target.closest("[data-edit-match]");
        if (em) { state.editing.pertandingan = em.dataset.editMatch; renderAdminPertandingan(); return; }
        const dm = e.target.closest("[data-del-match]");
        if (dm && confirm("Hapus pertandingan ini?")) {
          state.data = (await API.deletePertandingan(dm.dataset.delMatch)).overview;
          showToast("Pertandingan dihapus."); renderAdminWorkspace(); return;
        }

        const ekl = e.target.closest("[data-edit-klasemen]");
        if (ekl) { state.editing.klasemen = ekl.dataset.editKlasemen; renderAdminKlasemen(); return; }
        const dkl = e.target.closest("[data-del-klasemen]");
        if (dkl && confirm("Hapus baris klasemen ini?")) {
          state.data = (await API.deleteKlasemen(dkl.dataset.delKlasemen)).overview;
          showToast("Klasemen dihapus."); renderAdminWorkspace(); return;
        }

        const inc = e.target.closest("[data-inc-gol]");
        if (inc) {
          const newGol = Number(inc.dataset.curGol) + 1;
          state.data = (await API.saveStatistikGol({ jumlah_gol: newGol }, inc.dataset.incGol)).overview;
          showToast("Gol ditambahkan (+1)!"); renderAdminWorkspace(); return;
        }
        const incAssist = e.target.closest("[data-inc-assist]");
        if (incAssist) {
          const newAssist = Number(incAssist.dataset.curAssist) + 1;
          state.data = (await API.saveStatistikGol({
            jumlah_gol: Number(incAssist.closest("tr").querySelector("[data-cur-gol]")?.dataset.curGol || 0),
            jumlah_assist: newAssist
          }, incAssist.dataset.incAssist)).overview;
          showToast("Assist ditambahkan (+1)!"); renderAdminWorkspace(); return;
        }
        const est = e.target.closest("[data-edit-stat]");
        if (est) { state.editing.statistik = est.dataset.editStat; renderAdminStatistik(); return; }
        const dst = e.target.closest("[data-del-stat]");
        if (dst && confirm("Hapus data statistik ini?")) {
          state.data = (await API.deleteStatistikGol(dst.dataset.delStat)).overview;
          showToast("Statistik dihapus."); renderAdminWorkspace();
        }
      } catch (err) {
        handleApiError(err);
      }
    });
  }

  async function init() {
    initializeTheme();
    if (isLoggedIn()) {
      try {
        await API.checkSession();
      } catch (_err) {
        API.setToken("", "");
      }
    }
    updateHeaderAuthUI();
    bindEvents();
    await refreshOverview();
    window.setInterval(refreshLiveScores, 15000);
    window.setInterval(updateMatchClocks, 1000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshLiveScores();
    });
  }

  init();
})();