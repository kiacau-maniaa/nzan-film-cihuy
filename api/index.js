import {
  scrapeMovies,
  searchMovies,
  scrapeDetail,
  isValidSourceUrl
} from "../lib/scraper.js";

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const { action, q, url, page } = req.query || {};

  try {
    if (action === "home") {
      const movies = await scrapeMovies(page || "");
      return res.status(200).json({
        success: true,
        total: movies.length,
        data: movies
      });
    }

    if (action === "search") {
      if (!q || !String(q).trim()) {
        return res.status(400).json({
          success: false,
          message: "Parameter pencarian 'q' wajib diisi."
        });
      }
      const results = await searchMovies(String(q));
      return res.status(200).json({
        success: true,
        query: String(q).trim(),
        total: results.length,
        data: results
      });
    }

    if (action === "detail") {
      if (!url || !isValidSourceUrl(String(url))) {
        return res.status(400).json({
          success: false,
          message: "Parameter 'url' tidak valid atau bukan dari domain sumber."
        });
      }
      const detail = await scrapeDetail(String(url));
      return res.status(200).json({
        success: true,
        data: detail
      });
    }

    return res.status(400).json({
      success: false,
      message: "Action tidak valid. Gunakan: home, search, atau detail."
    });
  } catch (error) {
    return res.status(502).json({
      success: false,
      message: "Gagal mengambil data dari sumber.",
      error: error?.message || "Unknown error"
    });
  }
}
