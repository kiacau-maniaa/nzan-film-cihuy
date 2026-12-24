const STORAGE_KEYS = {
  watchlist: 'cihuy_lita_watchlist_v1',
  history: 'cihuy_lita_history_v1',
};

const state = {
  latest: [],
  popular: [],
  currentView: 'home',
};

const els = {
  loadingScreen: document.getElementById('loadingScreen'),
  progressBar: document.getElementById('progressBar'),
  progressPercent: document.getElementById('progressPercent'),
  catalogGrid: document.getElementById('catalogGrid'),
  popularSection: document.getElementById('popularSection'),
  popularGrid: document.getElementById('popularGrid'),
  recommendSection: document.getElementById('recommendSection'),
  recommendGrid: document.getElementById('recommendGrid'),
  sectionTitle: document.getElementById('sectionTitle'),
  sectionCount: document.getElementById('sectionCount'),
  statusBar: document.getElementById('statusBar'),
  statusText: document.getElementById('statusText'),
  resetViewBtn: document.getElementById('resetViewBtn'),
  watchlistBadge: document.getElementById('watchlistBadge'),
  searchForm: document.getElementById('searchForm'),
  searchInput: document.getElementById('searchInput'),
  navBtns: document.querySelectorAll('.nav-btn'),
  navLinks: document.getElementById('navLinks'),
  menuToggle: document.getElementById('menuToggle'),
  heroWatchlistBtn: document.getElementById('heroWatchlistBtn'),
  homeLink: document.getElementById('homeLink'),
  modal: document.getElementById('movieModal'),
  modalBackdrop: document.getElementById('modalBackdrop'),
  modalClose: document.getElementById('modalClose'),
  modalBody: document.getElementById('modalBody'),
};

function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Abaikan jika storage penuh
  }
}

function getWatchlist() {
  return readStorage(STORAGE_KEYS.watchlist);
}

function getHistory() {
  return readStorage(STORAGE_KEYS.history);
}

function isInWatchlist(url) {
  return getWatchlist().some((item) => item.url === url);
}

function toggleWatchlist(movie) {
  const list = getWatchlist();
  const idx = list.findIndex((item) => item.url === movie.url);
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.unshift({
      title: movie.title,
      poster: movie.poster || '',
      url: movie.url,
      genre: movie.genre || 'Film',
      year: movie.year || '',
    });
  }
  writeStorage(STORAGE_KEYS.watchlist, list);
  updateWatchlistBadge();
  return idx < 0;
}

function addToHistory(movie) {
  const list = getHistory().filter((item) => item.url !== movie.url);
  list.unshift({
    title: movie.title,
    poster: movie.poster || '',
    url: movie.url,
    genre: movie.genre || 'Film',
    year: movie.year || '',
    openedAt: Date.now(),
  });
  writeStorage(STORAGE_KEYS.history, list.slice(0, 30));
}

function updateWatchlistBadge() {
  els.watchlistBadge.textContent = String(getWatchlist().length);
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderSkeletons(container, count = 8) {
  container.innerHTML = Array.from({ length: count })
    .map(() => '<div class="skeleton" aria-hidden="true"></div>')
    .join('');
}

function renderEmptyState(container, title, message) {
  container.innerHTML = `
    <div class="state-box">
      <h4>${escapeHtml(title)}</h4>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

function createMovieCard(movie) {
  const card = document.createElement('article');
  card.className = 'movie-card';

  const saved = isInWatchlist(movie.url);
  const posterHtml = movie.poster
    ? `<img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" />`
    : `<div class="state-box" style="padding:20px;border:none;">Tanpa Poster</div>`;

  card.innerHTML = `
    <div class="poster-wrap">
      ${posterHtml}
      ${movie.quality ? `<span class="poster-badge">${escapeHtml(movie.quality)}</span>` : ''}
      <button type="button" class="fav-toggle ${saved ? 'saved' : ''}" aria-label="Simpan ke Watchlist" title="Watchlist">
        ${saved ? '★' : '☆'}
      </button>
    </div>
    <div class="movie-info">
      <div class="movie-title">${escapeHtml(movie.title)}</div>
      <div class="movie-meta">${escapeHtml([movie.genre, movie.year].filter(Boolean).join(' • ') || 'Film')}</div>
    </div>
  `;

  card.querySelector('.fav-toggle').addEventListener('click', (e) => {
    e.stopPropagation();
    const added = toggleWatchlist(movie);
    e.currentTarget.classList.toggle('saved', added);
    e.currentTarget.textContent = added ? '★' : '☆';
    if (state.currentView === 'watchlist') {
      renderWatchlistView();
    }
  });

  card.addEventListener('click', () => openMovieDetail(movie));
  return card;
}

function renderMovies(container, movies, emptyTitle, emptyMsg) {
  if (!movies || movies.length === 0) {
    renderEmptyState(container, emptyTitle, emptyMsg);
    return;
  }
  container.innerHTML = '';
  movies.forEach((m) => container.appendChild(createMovieCard(m)));
}

function setActiveNav(view) {
  state.currentView = view;
  els.navBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.view === view));
  els.navLinks.classList.remove('open');
}

function renderHomeView() {
  setActiveNav('home');
  els.statusBar.hidden = true;
  els.sectionTitle.textContent = 'Koleksi Film Terbaru';
  els.sectionCount.textContent = state.latest.length ? `${state.latest.length} film` : '';
  renderMovies(
    els.catalogGrid,
    state.latest,
    'Belum ada film tersedia',
    'Sumber katalog belum mengembalikan daftar film saat ini.'
  );

  if (state.popular.length > 0) {
    els.popularSection.hidden = false;
    renderMovies(els.popularGrid, state.popular, '', '');
  } else {
    els.popularSection.hidden = true;
  }

  const recommended = [...state.latest].reverse().slice(0, 6);
  if (recommended.length > 0) {
    els.recommendSection.hidden = false;
    renderMovies(els.recommendGrid, recommended, '', '');
  } else {
    els.recommendSection.hidden = true;
  }
}

function renderWatchlistView() {
  setActiveNav('watchlist');
  const list = getWatchlist();
  els.statusBar.hidden = false;
  els.statusText.textContent = 'Menampilkan film yang Anda simpan di Watchlist.';
  els.popularSection.hidden = true;
  els.recommendSection.hidden = true;
  els.sectionTitle.textContent = 'Watchlist Saya';
  els.sectionCount.textContent = `${list.length} tersimpan`;
  renderMovies(
    els.catalogGrid,
    list,
    'Watchlist masih kosong',
    'Klik ikon bintang pada poster film untuk menyimpannya ke Watchlist.'
  );
}

function renderHistoryView() {
  setActiveNav('history');
  const list = getHistory();
  els.statusBar.hidden = false;
  els.statusText.textContent = 'Riwayat film yang pernah Anda buka di perangkat ini.';
  els.popularSection.hidden = true;
  els.recommendSection.hidden = true;
  els.sectionTitle.textContent = 'Riwayat Menjelajah';
  els.sectionCount.textContent = `${list.length} film`;
  renderMovies(
    els.catalogGrid,
    list,
    'Belum ada riwayat film',
    'Film yang Anda buka detailnya akan otomatis muncul di sini.'
  );
}

async function loadHomeCatalog() {
  renderSkeletons(els.catalogGrid, 10);
  try {
    const res = await fetch('/api?action=home');
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Gagal memuat katalog dari sumber.');
    }
    state.latest = data.latest || [];
    state.popular = data.popular || [];
    renderHomeView();
  } catch (err) {
    renderEmptyState(
      els.catalogGrid,
      'Sumber film tidak tersedia',
      err.message || 'Terjadi kesalahan saat menghubungi API scraper.'
    );
  }
}

async function handleSearch(query) {
  const clean = query.trim();
  if (!clean) {
    renderHomeView();
    return;
  }

  setActiveNav('home');
  els.statusBar.hidden = false;
  els.statusText.textContent = `Hasil pencarian untuk: "${clean}"`;
  els.popularSection.hidden = true;
  els.recommendSection.hidden = true;
  els.sectionTitle.textContent = 'Hasil Pencarian';
  els.sectionCount.textContent = 'Mencari...';
  renderSkeletons(els.catalogGrid, 6);

  try {
    const res = await fetch(`/api?action=search&q=${encodeURIComponent(clean)}`);
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Pencarian gagal dilakukan.');
    }
    const results = data.results || [];
    els.sectionCount.textContent = `${results.length} ditemukan`;
    renderMovies(
      els.catalogGrid,
      results,
      'Film tidak ditemukan',
      `Tidak ada hasil untuk kata kunci "${clean}".`
    );
  } catch (err) {
    els.sectionCount.textContent = '';
    renderEmptyState(els.catalogGrid, 'Pencarian gagal', err.message);
  }
}

async function openMovieDetail(movie) {
  els.modal.classList.add('open');
  els.modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';

  els.modalBody.innerHTML = `<div class="state-box" style="border:none;">Memuat detail film...</div>`;

  try {
    const res = await fetch(`/api?action=detail&url=${encodeURIComponent(movie.url)}`);
    const json = await res.json();
    const detail = res.ok && json.ok ? json.data : movie;

    addToHistory({
      title: detail.title || movie.title,
      poster: detail.poster || movie.poster,
      url: detail.url || movie.url,
      genre: detail.genre || movie.genre,
      year: detail.year || movie.year,
    });

    const saved = isInWatchlist(movie.url);

    els.modalBody.innerHTML = `
      <div class="detail-layout">
        ${
          detail.poster
            ? `<img class="detail-poster" src="${escapeHtml(detail.poster)}" alt="${escapeHtml(detail.title)}" />`
            : `<div class="detail-poster state-box">Tanpa Poster</div>`
        }
        <div class="detail-content">
          <h3>${escapeHtml(detail.title || movie.title)}</h3>
          <div class="detail-tags">
            ${detail.genre ? `<span class="tag">${escapeHtml(detail.genre)}</span>` : ''}
            ${detail.year ? `<span class="tag">${escapeHtml(detail.year)}</span>` : ''}
          </div>
          <p class="detail-synopsis">${escapeHtml(detail.synopsis || 'Sinopsis belum tersedia.')}</p>
          <div class="detail-actions">
            <a href="${escapeHtml(detail.url || movie.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
              Tonton di Halaman Sumber
            </a>
            <button type="button" class="btn btn-ghost" id="modalWatchlistBtn">
              ${saved ? '★ Hapus dari Watchlist' : '☆ Simpan ke Watchlist'}
            </button>
          </div>
          <p class="detail-note">
            ${escapeHtml(detail.watchNote || 'Pemutaran diarahkan ke halaman sumber asli tanpa bypass DRM atau paywall.')}
          </p>
        </div>
      </div>
    `;

    document.getElementById('modalWatchlistBtn').addEventListener('click', (e) => {
      const added = toggleWatchlist(detail.url ? detail : movie);
      e.currentTarget.textContent = added ? '★ Hapus dari Watchlist' : '☆ Simpan ke Watchlist';
      if (state.currentView === 'watchlist') renderWatchlistView();
    });
  } catch (err) {
    els.modalBody.innerHTML = `
      <div class="state-box" style="border:none;">
        <h4>Detail gagal dimuat</h4>
        <p>${escapeHtml(err.message)}</p>
        <div style="margin-top:16px;">
          <a href="${escapeHtml(movie.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
            Buka Halaman Sumber
          </a>
        </div>
      </div>
    `;
  }
}

function closeModal() {
  els.modal.classList.remove('open');
  els.modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

function runLoadingAnimation() {
  let percent = 1;
  const timer = setInterval(() => {
    percent += Math.floor(Math.random() * 5) + 2;
    if (percent >= 100) {
      percent = 100;
      clearInterval(timer);
      els.progressBar.style.width = '100%';
      els.progressPercent.textContent = '100%';
      setTimeout(() => {
        els.loadingScreen.classList.add('hidden');
      }, 350);
      return;
    }
    els.progressBar.style.width = `${percent}%`;
    els.progressPercent.textContent = `${percent}%`;
  }, 45);
}

// Event Listeners
els.navBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const view = btn.dataset.view;
    if (view === 'home') renderHomeView();
    if (view === 'watchlist') renderWatchlistView();
    if (view === 'history') renderHistoryView();
  });
});

els.heroWatchlistBtn.addEventListener('click', renderWatchlistView);
els.resetViewBtn.addEventListener('click', () => {
  els.searchInput.value = '';
  renderHomeView();
});
els.homeLink.addEventListener('click', (e) => {
  e.preventDefault();
  renderHomeView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

els.searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  handleSearch(els.searchInput.value);
});

els.menuToggle.addEventListener('click', () => {
  els.navLinks.classList.toggle('open');
});

els.modalBackdrop.addEventListener('click', closeModal);
els.modalClose.addEventListener('click', closeModal);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && els.modal.classList.contains('open')) {
    closeModal();
  }
});

// Init
updateWatchlistBadge();
runLoadingAnimation();
loadHomeCatalog();
