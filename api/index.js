const { scrapeHome, scrapeSearch, scrapeDetail, isAllowedUrl } = require('../lib/scraper');

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method tidak diizinkan. Gunakan GET.' });
  }

  const { action = 'home', q = '', url = '' } = req.query || {};

  try {
    if (action === 'home') {
      const data = await scrapeHome();
      return res.status(200).json({ ok: true, action: 'home', ...data });
    }

    if (action === 'search') {
      const data = await scrapeSearch(q);
      return res.status(200).json({ ok: true, action: 'search', ...data });
    }

    if (action === 'detail') {
      if (!url || !isAllowedUrl(url)) {
        return res.status(400).json({
          ok: false,
          error: 'URL detail tidak valid. Hanya domain https://movies.maspaizz.web.id/ yang diizinkan.',
        });
      }
      const data = await scrapeDetail(url);
      return res.status(200).json({ ok: true, action: 'detail', data });
    }

    return res.status(400).json({
      ok: false,
      error: 'Action tidak dikenali. Gunakan home, search, atau detail.',
    });
  } catch (error) {
    const status = error.statusCode || 502;
    return res.status(status).json({
      ok: false,
      error: error.message || 'Gagal mengambil data dari sumber film.',
    });
  }
};
