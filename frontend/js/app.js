// =========================================================
// Tournament Arena — Visitor Views + Admin JWT CRUD Controller
// =========================================================

(function () {
  const API = window.TournamentAPI;

  const state = {
    loading: true,
    error: "",
    data: {
      summary: { total_klub: 0, total_pemain: 0, total_pertandingan: 0, total_gol: 0 },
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
    connectionBanner: document.getElementById("connectionBanner"),
    adminToggleBtn: document.getElementById("adminToggleBtn"),
    adminLogoutBtn: document.getElementById("adminLogoutBtn"),
    adminSection: document.getElementById("adminSection"),
    visitorSection: document.getElementById("visitorSection"),
    adminUsernameLabel: document.getElementById("adminUsernameLabel"),
    backToVisitorBtn: document.getElementById("backToVisitorBtn"),
    adminTabs: document.getElementById("adminTabs"),
    adminWorkspace: document.getElementById("adminWorkspace"),

    sumKlub: document.getElementById("sumKlub"),
    sumPemain: document.getElementById("sumPemain"),
    sumPertandingan: document.getElementById("sumPertandingan"),
    sumGol: document.getElementById("sumGol"),

    clubsGrid: document.getElementById("clubsGrid"),
    playerClubFilter: document.getElementById("playerClubFilter"),
    playerPosFilter: document.getElementById("playerPosFilter"),
    playersGrid: document.getElementById("playersGrid"),
    standingsBody: document.getElementById("standingsBody"),
    topScorersList: document.getElementById("topScorersList"),
    scheduleGrid: document.getElementById("scheduleGrid"),
    resultsGrid: document.getElementById("resultsGrid"),
    knockoutBracket: document.getElementById("knockoutBracket"),

    loginModal: document.getElementById("loginModal"),
    closeLoginModal: document.getElementById("closeLoginModal"),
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

  function renderLogo(logoPath, name, small = false) {
    const cls = small ? "club-logo-sm" : "club-logo";
    if (logoPath) {
      return `<img src="${esc(API.getAssetUrl(logoPath))}" alt="Logo ${esc(name)}" class="${cls}" />`;
    }
    const code = (name || "KB").replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase() || "KB";
    return `<span class="${cls}">${esc(code)}</span>`;
  }

  function renderPlayerPhoto(fotoPath, name) {
    if (fotoPath) {
      return `<img src="${esc(API.getAssetUrl(fotoPath))}" alt="${esc(name)}" class="player-photo" />`;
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

  // =========================================================
  // Visitor Views (8 Fitur Halaman Pengunjung)
  // =========================================================
  function renderVisitorViews() {
    if (state.loading) {
      els.sumKlub.textContent = "...";
      els.sumPemain.textContent = "...";
      els.sumPertandingan.textContent = "...";
      els.sumGol.textContent = "...";
      els.clubsGrid.innerHTML = `<div class="empty-box loading-state"><span class="spinner" aria-hidden="true"></span>Memuat data klub...</div>`;
      els.playersGrid.innerHTML = `<div class="empty-box loading-state"><span class="spinner" aria-hidden="true"></span>Memuat data pemain...</div>`;
      els.standingsBody.innerHTML = `<tr><td colspan="7" class="loading-table">Memuat klasemen...</td></tr>`;
      els.topScorersList.innerHTML = `<div class="empty-box loading-state">Memuat top skor...</div>`;
      els.scheduleGrid.innerHTML = `<div class="empty-box loading-state">Memuat jadwal...</div>`;
      els.resultsGrid.innerHTML = `<div class="empty-box loading-state">Memuat hasil...</div>`;
      els.knockoutBracket.innerHTML = `<div class="empty-box loading-state">Memuat bagan gugur...</div>`;
      return;
    }

    // 1. Beranda Summary
    const s = state.data.summary || {};
    els.sumKlub.textContent = s.total_klub ?? 0;
    els.sumPemain.textContent = s.total_pemain ?? 0;
    els.sumPertandingan.textContent = s.total_pertandingan ?? 0;
    els.sumGol.textContent = s.total_gol ?? 0;

    renderClubs();
    populatePlayerClubFilter();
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
      <div class="club-card ${String(state.selectedClubFilter) === String(c.id_klub) ? "active" : ""}" data-filter-club="${c.id_klub}">
        ${renderLogo(c.logo, c.nama_klub)}
        <div>
          <strong>${esc(c.nama_klub)}</strong>
          <div class="muted-text">${esc(c.negara)}</div>
        </div>
      </div>
    `
      )
      .join("");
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
      const okPos = !state.selectedPosFilter || p.posisi.toUpperCase() === state.selectedPosFilter;
      return okClub && okPos;
    });

    if (!list.length) {
      els.playersGrid.innerHTML = `<div class="empty-box">Belum ada profil pemain yang sesuai filter.</div>`;
      return;
    }

    els.playersGrid.innerHTML = list
      .map(
        (p) => `
      <article class="player-card">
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
    const upcoming = matches.filter((m) => m.skor_home === null || m.skor_away === null);
    const finished = matches.filter((m) => m.skor_home !== null && m.skor_away !== null);

    els.scheduleGrid.innerHTML = upcoming.length
      ? upcoming.map((m) => renderMatchCard(m, false)).join("")
      : `<div class="empty-box">Belum ada jadwal pertandingan yang akan berlangsung.</div>`;

    els.resultsGrid.innerHTML = finished.length
      ? finished.map((m) => renderMatchCard(m, true)).join("")
      : `<div class="empty-box">Belum ada hasil pertandingan yang selesai.</div>`;
  }

  function renderMatchCard(m, isFinished) {
    const homeWin = isFinished && Number(m.skor_home) > Number(m.skor_away);
    const awayWin = isFinished && Number(m.skor_away) > Number(m.skor_home);
    return `
      <article class="match-card">
        <div class="match-top">
          <span class="badge-stage">${esc(m.babak)}</span>
          <span>${esc(formatDateTime(m.tanggal))}</span>
        </div>
        <div class="match-row ${homeWin ? "winner" : ""}">
          <div class="team-inline">
            ${renderLogo(m.logo_home, m.nama_home, true)}
            <strong>${esc(m.nama_home)}</strong>
          </div>
          <span class="match-score">${m.skor_home !== null ? m.skor_home : "-"}</span>
        </div>
        <div class="match-row ${awayWin ? "winner" : ""}">
          <div class="team-inline">
            ${renderLogo(m.logo_away, m.nama_away, true)}
            <strong>${esc(m.nama_away)}</strong>
          </div>
          <span class="match-score">${m.skor_away !== null ? m.skor_away : "-"}</span>
        </div>
      </article>
    `;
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
          <div class="bracket-round">
            <div class="bracket-round-title">${esc(roundName)}</div>
            <div class="bracket-matches">
              ${grouped[roundName]
                .map((m) => {
                  const done = m.skor_home !== null && m.skor_away !== null;
                  const hWin = done && Number(m.skor_home) > Number(m.skor_away);
                  const aWin = done && Number(m.skor_away) > Number(m.skor_home);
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
      els.adminUsernameLabel.textContent = API.getUsername() || "admin";
    } else {
      els.adminToggleBtn.textContent = "Login Admin";
      els.adminLogoutBtn.classList.add("hidden");
    }
  }

  function setAdminView(open) {
    state.adminViewOpen = open && isLoggedIn();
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
    window.scrollTo({ top: 0, behavior: "smooth" });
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
      els.loginSubmitBtn.textContent = "Masuk & Dapatkan JWT";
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
      try {
        const path = await API.uploadImage(f, "logo");
        document.getElementById("klubLogoInput").value = path;
        showToast("Logo klub berhasil diunggah.");
      } catch (err) {
        handleApiError(err);
      }
    });

    document.getElementById("formKlub").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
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
                  ${["GK", "DF", "MF", "FW"].map((pos) => `<option value="${pos}" ${item?.posisi === pos ? "selected" : ""}>${pos}</option>`).join("")}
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
      try {
        const path = await API.uploadImage(f, "player");
        document.getElementById("pemainFotoInput").value = path;
        showToast("Foto pemain berhasil diunggah.");
      } catch (err) {
        handleApiError(err);
      }
    });

    document.getElementById("formPemain").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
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

    const cancel = document.getElementById("cancelPemainEdit");
    if (cancel) cancel.addEventListener("click", () => { state.editing.pemain = null; renderAdminPemain(); });
  }

  // 3. CRUD JADWAL & HASIL PERTANDINGAN
  function renderAdminPertandingan() {
    const editId = state.editing.pertandingan;
    const item = editId ? state.data.pertandingan.find((m) => String(m.id_pertandingan) === String(editId)) : null;
    const dtVal = item?.tanggal ? String(item.tanggal).replace(" ", "T").slice(0, 16) : "";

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
              <div class="form-group"><label>Skor Home (kosongkan jika jadwal)</label><input type="number" name="skor_home" min="0" value="${item?.skor_home ?? ""}" placeholder="Kosong" /></div>
              <div class="form-group"><label>Skor Away (kosongkan jika jadwal)</label><input type="number" name="skor_away" min="0" value="${item?.skor_away ?? ""}" placeholder="Kosong" /></div>
            </div>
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
              <thead><tr><th class="text-left">Pertandingan</th><th>Skor</th><th>Babak</th><th>Tanggal</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.data.pertandingan.length ? state.data.pertandingan.map((m) => `
                  <tr>
                    <td class="text-left"><strong>${esc(m.nama_home)} vs ${esc(m.nama_away)}</strong></td>
                    <td>${m.skor_home !== null && m.skor_away !== null ? `<strong>${m.skor_home} - ${m.skor_away}</strong>` : `<span class="muted-text">Jadwal</span>`}</td>
                    <td><span class="badge-stage">${esc(m.babak)}</span></td>
                    <td>${esc(formatDateTime(m.tanggal))}</td>
                    <td><div class="row-actions"><button class="btn-xs" data-edit-match="${m.id_pertandingan}">Edit</button><button class="btn-xs del" data-del-match="${m.id_pertandingan}">Hapus</button></div></td>
                  </tr>
                `).join("") : `<tr><td colspan="5" style="padding:24px;color:var(--text-muted);">Belum ada jadwal atau hasil pertandingan.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById("formPertandingan").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const sh = String(fd.get("skor_home") || "").trim();
      const sa = String(fd.get("skor_away") || "").trim();
      const payload = {
        id_klub_home: Number(fd.get("id_klub_home")),
        id_klub_away: Number(fd.get("id_klub_away")),
        skor_home: sh === "" ? null : Number(sh),
        skor_away: sa === "" ? null : Number(sa),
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

    document.getElementById("formKlasemen").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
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
          <h3>${item ? "Edit Jumlah Gol Pemain" : "Atur Statistik Gol Pemain"}</h3>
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
            <div style="display:flex;gap:8px;">
              <button type="submit" class="btn btn-accent btn-sm" style="flex:1;">Simpan Statistik Gol</button>
              ${item ? `<button type="button" class="btn btn-ghost btn-sm" id="cancelStatEdit">Batal</button>` : ""}
            </div>
          </form>
        </div>

        <div class="admin-card">
          <h3>Statistik Gol &amp; Top Skor (${stats.length})</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th class="text-left">Pemain</th><th class="text-left">Klub</th><th>Gol</th><th>Aksi</th></tr></thead>
              <tbody>
                ${stats.length ? stats.map((s, idx) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td class="text-left"><strong>${esc(s.nama_pemain)}</strong></td>
                    <td class="text-left">${esc(s.nama_klub)}</td>
                    <td><strong style="color:var(--accent-bright);">${s.jumlah_gol}</strong></td>
                    <td>
                      <div class="row-actions">
                        <button class="btn-xs" data-inc-gol="${s.id_statistik}" data-cur-gol="${s.jumlah_gol}">+1 Gol</button>
                        <button class="btn-xs" data-edit-stat="${s.id_statistik}">Edit</button>
                        <button class="btn-xs del" data-del-stat="${s.id_statistik}">Hapus</button>
                      </div>
                    </td>
                  </tr>
                `).join("") : `<tr><td colspan="5" style="padding:24px;color:var(--text-muted);">Belum ada statistik pemain.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById("formStatistik").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = { id_pemain: Number(fd.get("id_pemain")), jumlah_gol: Number(fd.get("jumlah_gol")) };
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

    document.addEventListener("error", (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement)) return;
      if (image.dataset.fallbackApplied === "true") return;
      image.dataset.fallbackApplied = "true";
      image.alt = "Gambar tidak tersedia";
      image.style.objectFit = "contain";
      image.style.visibility = "hidden";
    }, true);

    els.mainNav.addEventListener("click", (e) => {
      const link = e.target.closest(".nav-link");
      if (!link) return;
      if (state.adminViewOpen) setAdminView(false);
      els.mainNav.querySelectorAll(".nav-link").forEach((a) => a.classList.remove("active"));
      link.classList.add("active");
      els.mainNav.classList.remove("open");
      els.mobileMenuBtn.setAttribute("aria-expanded", "false");
    });

    els.clubsGrid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-filter-club]");
      if (!card) return;
      const cid = card.dataset.filterClub;
      state.selectedClubFilter = String(state.selectedClubFilter) === String(cid) ? "" : cid;
      renderClubs();
      els.playerClubFilter.value = state.selectedClubFilter;
      renderPlayers();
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
  }

  init();
})();