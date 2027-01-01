// =========================================================
// Tournament Arena — Fetch API Client (PHP REST API + JWT)
// =========================================================

window.TournamentAPI = (function () {
  const API_BASE = window.TA_API_BASE || "api/index.php";

  function getAssetUrl(path) {
    if (!path) return "";
    try {
      const apiUrl = new URL(API_BASE, window.location.href);
      const backendRoot = new URL("../", apiUrl);
      return new URL(path, backendRoot).toString();
    } catch (_err) {
      return path;
    }
  }

  localStorage.removeItem("ta_jwt_token");
  localStorage.removeItem("ta_admin_user");

  function getToken() {
    return sessionStorage.getItem("ta_jwt_token") || "";
  }

  function fallbackErrorMessage(status) {
    if (status === 0 || status === 408) return "Layanan sementara tidak tersedia. Coba lagi nanti.";
    if (status === 400 || status === 422) return "Permintaan tidak dapat diproses. Periksa kembali data.";
    if (status === 401) return "Sesi tidak dapat diverifikasi. Silakan masuk kembali.";
    if (status === 403) return "Permintaan tidak dapat diproses.";
    if (status === 404) return "Data atau halaman yang diminta tidak tersedia.";
    if (status === 409) return "Perubahan tidak dapat diproses. Muat ulang halaman lalu coba lagi.";
    if (status === 429) return "Terlalu banyak percobaan. Silakan coba lagi nanti.";
    if (status >= 500) return "Terjadi gangguan layanan. Silakan coba lagi nanti.";
    return "Permintaan tidak dapat diproses.";
  }

  function apiErrorMessage(message, status) {
    const text = typeof message === "string" ? message.trim() : "";
    return text && !/^HTTP\s+\d{3}\b/i.test(text) ? text : fallbackErrorMessage(status);
  }

  function setToken(token, username) {
    if (token) {
      sessionStorage.setItem("ta_jwt_token", token);
      sessionStorage.setItem("ta_admin_user", username || "admin");
    } else {
      sessionStorage.removeItem("ta_jwt_token");
      sessionStorage.removeItem("ta_admin_user");
    }
  }

  async function request(method, route, body = null, requireAuth = false) {
    const headers = { "Content-Type": "application/json" };
    const token = getToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    } else if (requireAuth) {
      throw Object.assign(new Error("Sesi JWT tidak ditemukan. Silakan login kembali."), { status: 401 });
    }

    const controller = typeof AbortController === "undefined" ? null : new AbortController();
    const timeoutId = controller
      ? setTimeout(() => controller.abort(), 15000)
      : null;
    const opts = { method, headers };
    if (controller) opts.signal = controller.signal;
    if (body !== null) {
      opts.body = JSON.stringify(body);
    }

    const cleanRoute = route.replace(/^\//, "");
    try {
      const res = await fetch(`${API_BASE}?route=${encodeURIComponent(cleanRoute)}`, opts);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(apiErrorMessage(data.error, res.status));
        err.status = res.status;
        throw err;
      }
      return data;
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw Object.assign(new Error("Permintaan API melewati batas waktu 15 detik."), { status: 408 });
      }
      throw err;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  function uploadImage(file, type, onProgress = () => {}) {
    const token = getToken();
    const formData = new FormData();
    formData.append("file", file);
    formData.append("type", type);

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_BASE}?route=upload`);
      xhr.timeout = 30000;
      if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

      xhr.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable) onProgress((event.loaded / event.total) * 100);
      });

      xhr.addEventListener("load", () => {
        let data;
        try {
          data = JSON.parse(xhr.responseText || "{}");
        } catch (_err) {
          reject(Object.assign(new Error("Respons server upload tidak valid."), { status: xhr.status }));
          return;
        }
        if (xhr.status < 200 || xhr.status >= 300) {
          reject(Object.assign(new Error(apiErrorMessage(data.error, xhr.status)), { status: xhr.status }));
          return;
        }
        if (!data.path) {
          reject(Object.assign(new Error(data.error || "Server tidak mengembalikan lokasi file."), { status: xhr.status }));
          return;
        }
        resolve(data.path);
      });
      xhr.addEventListener("timeout", () => {
        reject(Object.assign(new Error("Unggah gambar melewati batas waktu 30 detik."), { status: 408 }));
      });
      xhr.addEventListener("error", () => {
        reject(new Error("Gagal terhubung ke server saat mengunggah gambar."));
      });
      xhr.addEventListener("abort", () => {
        reject(Object.assign(new Error("Unggah gambar dibatalkan."), { status: 408 }));
      });
      xhr.send(formData);
    });
  }

  return {
    getToken,
    setToken,
    getAssetUrl,
    getUsername: () => sessionStorage.getItem("ta_admin_user") || "",
    login: (username, password) => request("POST", "auth/login", { username, password }),
    forgotPassword: (email) => request("POST", "auth/forgot-password", { email }),
    resetPassword: (token, password) => request("POST", "auth/reset-password", { token, password }),
    checkSession: () => request("GET", "auth/me", null, true),
    getOverview: () => request("GET", "overview"),

    createKlub: (payload) => request("POST", "klub", payload, true),
    updateKlub: (id, payload) => request("PUT", `klub/${id}`, payload, true),
    deleteKlub: (id) => request("DELETE", `klub/${id}`, null, true),

    createPemain: (payload) => request("POST", "pemain", payload, true),
    updatePemain: (id, payload) => request("PUT", `pemain/${id}`, payload, true),
    deletePemain: (id) => request("DELETE", `pemain/${id}`, null, true),

    createPertandingan: (payload) => request("POST", "pertandingan", payload, true),
    updatePertandingan: (id, payload) => request("PUT", `pertandingan/${id}`, payload, true),
    deletePertandingan: (id) => request("DELETE", `pertandingan/${id}`, null, true),
    getMatchDetail: (id) => request("GET", `pertandingan/${id}/detail`),
    saveMatchLineups: (id, payload) => request("PUT", `pertandingan/${id}/susunan`, payload, true),
    createMatchEvent: (id, payload) => request("POST", `pertandingan/${id}/events`, payload, true),
    deleteMatchEvent: (id) => request("DELETE", `pertandingan-event/${id}`, null, true),

    saveKlasemen: (payload, id = null) =>
      id ? request("PUT", `klasemen/${id}`, payload, true) : request("POST", "klasemen", payload, true),
    deleteKlasemen: (id) => request("DELETE", `klasemen/${id}`, null, true),
    recalculateKlasemen: () => request("POST", "klasemen/recalculate", {}, true),

    saveStatistikGol: (payload, id = null) =>
      id ? request("PUT", `statistik-pemain/${id}`, payload, true) : request("POST", "statistik-pemain", payload, true),
    deleteStatistikGol: (id) => request("DELETE", `statistik-pemain/${id}`, null, true),

    uploadImage
  };
})();
