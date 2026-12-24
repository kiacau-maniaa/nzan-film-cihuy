const WATCHLIST_KEY = "cihuy_lita_watchlist";
const HISTORY_KEY = "cihuy_lita_history";

let catalogCache = [];
let activeMovie = null;

const readStorage = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
};

const writeStorage = (key, data) => {
  localStorage.setItem(key, JSON.stringify(data));
};

async function safeFetchJson(endpoint) {
  const res = await fetch(endpoint);
  const rawText = await res.text();

  try {
    return JSON.parse(rawText);
  } catch {
    throw new Error(
      `Respons server bukan JSON valid (HTTP ${res.status}): ${rawText.slice(0, 140)}`
    );
  }
}

const loadingScreen = document.getElementById("loading-screen");
const progressFill = document.getElementById("progress-fill");
const progressText = document.getElementById("progress-text");
const appEl = document.getElementById("app");

const movieGrid = document.getElementById("movie-grid");
const skeletonGrid = document.getElementById("skeleton-grid");
const errorBox = document.getElementById("error-box");
const errorMessage = document.getElementById("error-message");
const emptyState = document.getElementById("empty-state");
const emptyMessage = document.getElementById("empty-message");
const sectionTitle = document.getElementById("section-title");
const catalogCount = document.getElementById("catalog-count");
const statusBar = document.getElementById("status-bar");
const statusText = document.getElementById("status-text");
const recommendSection = document.getElementById("recommend-section");
const recommendGrid = document.getElementById("recommend-grid");
const watchlistCount = document.getElementById("watchlist-count");

const detailModal = document.getElementById("detail-modal");
const modalLoading = document.getElementById("modal-loading");
const modalBody = document.getElementById("modal-body");
const modalPoster = document.getElementById("modal-poster");
const modalTitle = document.getElementById("modal-title");
const modalGenres = document.getElementById("modal-genres");
const modalDescription = document.getElementById("modal-description");
const modalSourceBtn = document.getElementById("modal-source-btn");
const modalWatchlistBtn = document.getElementById("modal-watchlist-btn");

function startLoadingAnimation() {
  let percent = 1;
  const timer = setInterval(() => {
    percent += Math.floor(Math.random() * 4) + 2;
    if (percent >= 100) {
      percent = 100;
      clearInterval(timer);
      progressFill.style.width = "100%";
      progressText.textContent = "100%";
      setTimeout(() => {
        loadingScreen.classList.add("fade-out");
        appEl.classList.remove("hidden");
        loadHomeCatalog();
      }, 350);
    } else {
      progressFill.style.width = `${percent}%`;
      progressText.textContent = `${percent}%`;
    }
  }, 45);
}

function updateWatchlistBadge() {
  watchlistCount.textContent = readStorage(WATCHLIST_KEY).length;
}

function setActiveNav(view) {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === view);
  });
}

function showSkeleton(show) {
  skeletonGrid.classList.toggle("hidden", !show);
  if (show) {
    movieGrid.classList.add("hidden");
    errorBox.classList.add("hidden");
    emptyState.classList.add("hidden");
  }
}

function renderMovies(container, movies) {
  container.innerHTML = "";
  movies.forEach((movie) => {
    const card = document.createElement("article");
    card.className = "movie-card";
    card.innerHTML = `
      <div class="poster-box">
        <img src="${movie.thumbnail}" alt="${movie.title}" loading="lazy" />
      </div>
      <div class="movie-meta">
        <h3 class="movie-title">${movie.title}</h3>
      </div>
    `;
    card.addEventListener("click", () => openDetailModal(movie));
    container.appendChild(card);
  });
}

async function loadHomeCatalog() {
  setActiveNav("home");
  statusBar.classList.add("hidden");
  sectionTitle.textContent = "Koleksi Film Terbaru";
  showSkeleton(true);

  try {
    const json = await safeFetchJson("/api?action=home");
    if (!json.success) throw new Error(json.message || "Gagal memuat katalog.");

    catalogCache = json.data || [];
    showSkeleton(false);

    if (!catalogCache.length) {
      emptyMessage.textContent = "Belum ada film ditemukan dari sumber.";
      emptyState.classList.remove("hidden");
      catalogCount.textContent = "0 film";
      return;
    }

    catalogCount.textContent = `${catalogCache.length} film`;
    renderMovies(movieGrid, catalogCache);
    movieGrid.classList.remove("hidden");

    const recs = catalogCache.slice(0, 6);
    if (recs.length) {
      renderMovies(recommendGrid, recs);
      recommendSection.classList.remove("hidden");
    }
  } catch (err) {
    showSkeleton(false);
    errorMessage.textContent = err.message || "Sumber film sedang tidak tersedia.";
    errorBox.classList.remove("hidden");
  }
}

async function performSearch(query) {
  const q = query.trim();
  if (!q) return loadHomeCatalog();

  statusBar.classList.remove("hidden");
  statusText.textContent = `Hasil pencarian untuk: "${q}"`;
  sectionTitle.textContent = "Hasil Pencarian";
  recommendSection.classList.add("hidden");
  showSkeleton(true);

  try {
    const json = await safeFetchJson(`/api?action=search&q=${encodeURIComponent(q)}`);
    if (!json.success) throw new Error(json.message || "Gagal mencari film.");

    const results = json.data || [];
    showSkeleton(false);
    catalogCount.textContent = `${results.length} film`;

    if (!results.length) {
      emptyMessage.textContent = `Film dengan judul "${q}" tidak ditemukan.`;
      emptyState.classList.remove("hidden");
      return;
    }

    renderMovies(movieGrid, results);
    movieGrid.classList.remove("hidden");
  } catch (err) {
    showSkeleton(false);
    errorMessage.textContent = err.message;
    errorBox.classList.remove("hidden");
  }
}

function showWatchlist() {
  setActiveNav("watchlist");
  statusBar.classList.remove("hidden");
  statusText.textContent = "Daftar film yang Anda simpan di perangkat ini";
  sectionTitle.textContent = "Watchlist Saya";
  recommendSection.classList.add("hidden");
  errorBox.classList.add("hidden");
  skeletonGrid.classList.add("hidden");

  const list = readStorage(WATCHLIST_KEY);
  catalogCount.textContent = `${list.length} film`;

  if (!list.length) {
    movieGrid.classList.add("hidden");
    emptyMessage.textContent = "Watchlist Anda masih kosong.";
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  renderMovies(movieGrid, list);
  movieGrid.classList.remove("hidden");
}

function showHistory() {
  setActiveNav("history");
  statusBar.classList.remove("hidden");
  statusText.textContent = "Riwayat film yang pernah Anda buka";
  sectionTitle.textContent = "Riwayat Tontonan";
  recommendSection.classList.add("hidden");
  errorBox.classList.add("hidden");
  skeletonGrid.classList.add("hidden");

  const list = readStorage(HISTORY_KEY);
  catalogCount.textContent = `${list.length} film`;

  if (!list.length) {
    movieGrid.classList.add("hidden");
    emptyMessage.textContent = "Belum ada riwayat film yang dibuka.";
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  renderMovies(movieGrid, list);
  movieGrid.classList.remove("hidden");
}

function saveToHistory(movie) {
  let history = readStorage(HISTORY_KEY).filter((m) => m.url !== movie.url);
  history.unshift({
    title: movie.title,
    thumbnail: movie.thumbnail,
    url: movie.url
  });
  writeStorage(HISTORY_KEY, history.slice(0, 30));
}

function isInWatchlist(url) {
  return readStorage(WATCHLIST_KEY).some((m) => m.url === url);
}

function updateWatchlistButton(movie) {
  if (isInWatchlist(movie.url)) {
    modalWatchlistBtn.textContent = "✓ Hapus dari Watchlist";
  } else {
    modalWatchlistBtn.textContent = "+ Tambah ke Watchlist";
  }
}

function toggleWatchlist(movie) {
  let list = readStorage(WATCHLIST_KEY);
  if (list.some((m) => m.url === movie.url)) {
    list = list.filter((m) => m.url !== movie.url);
  } else {
    list.unshift({
      title: movie.title,
      thumbnail: movie.thumbnail,
      url: movie.url
    });
  }
  writeStorage(WATCHLIST_KEY, list);
  updateWatchlistBadge();
  updateWatchlistButton(movie);
}

async function openDetailModal(movie) {
  activeMovie = movie;
  saveToHistory(movie);

  detailModal.classList.remove("hidden");
  modalBody.classList.add("hidden");
  modalLoading.classList.remove("hidden");

  try {
    const json = await safeFetchJson(`/api?action=detail&url=${encodeURIComponent(movie.url)}`);
    const detail = json.success ? json.data : movie;

    modalPoster.src = detail.thumbnail || movie.thumbnail;
    modalPoster.alt = detail.title || movie.title;
    modalTitle.textContent = detail.title || movie.title;
    modalDescription.textContent = detail.description || "Sinopsis tidak tersedia.";
    modalSourceBtn.href = detail.url || movie.url;

    modalGenres.innerHTML = "";
    (detail.genres || []).forEach((g) => {
      const span = document.createElement("span");
      span.className = "genre-tag";
      span.textContent = g;
      modalGenres.appendChild(span);
    });

    updateWatchlistButton(movie);
    modalLoading.classList.add("hidden");
    modalBody.classList.remove("hidden");
  } catch {
    modalPoster.src = movie.thumbnail;
    modalTitle.textContent = movie.title;
    modalDescription.textContent =
      "Gagal memuat detail tambahan. Anda dapat membuka halaman sumber secara langsung.";
    modalSourceBtn.href = movie.url;
    modalGenres.innerHTML = "";
    updateWatchlistButton(movie);
    modalLoading.classList.add("hidden");
    modalBody.classList.remove("hidden");
  }
}

function closeModal() {
  detailModal.classList.add("hidden");
}

document.getElementById("search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  performSearch(document.getElementById("search-input").value);
});

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const view = btn.dataset.view;
    if (view === "home") loadHomeCatalog();
    if (view === "watchlist") showWatchlist();
    if (view === "history") showHistory();
    document.getElementById("nav-links").classList.remove("open");
  });
});

document.getElementById("brand-home").addEventListener("click", (e) => {
  e.preventDefault();
  loadHomeCatalog();
});
document.getElementById("back-home-btn").addEventListener("click", loadHomeCatalog);
document.getElementById("empty-home-btn").addEventListener("click", loadHomeCatalog);
document.getElementById("retry-btn").addEventListener("click", loadHomeCatalog);
document.getElementById("hero-watchlist-btn").addEventListener("click", showWatchlist);

document.getElementById("modal-close").addEventListener("click", closeModal);
document.getElementById("modal-backdrop").addEventListener("click", closeModal);
modalWatchlistBtn.addEventListener("click", () => {
  if (activeMovie) toggleWatchlist(activeMovie);
});

document.getElementById("mobile-menu-btn").addEventListener("click", () => {
  document.getElementById("nav-links").classList.toggle("open");
});

updateWatchlistBadge();
startLoadingAnimation();
