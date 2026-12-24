import axios from "axios";
import * as cheerio from "cheerio";

const BASE_URL = "https://movies.maspaizz.web.id/";

const client = axios.create({
  timeout: 20000,
  headers: {
    "User-Agent":
      "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7"
  }
});

const absolute = (url, base = BASE_URL) => {
  if (!url) return null;
  try {
    return new URL(url.trim(), base).href;
  } catch {
    return null;
  }
};

const clean = (value) => value?.replace(/\s+/g, " ").trim() || null;

export function isValidSourceUrl(url) {
  const target = absolute(url);
  if (!target) return false;
  try {
    const parsedTarget = new URL(target);
    const parsedBase = new URL(BASE_URL);
    return parsedTarget.hostname === parsedBase.hostname;
  } catch {
    return false;
  }
}

export async function scrapeMovies(page = "") {
  const targetUrl = page ? absolute(page) : BASE_URL;
  if (!targetUrl || !isValidSourceUrl(targetUrl)) {
    throw new Error("URL halaman tidak valid atau di luar domain sumber.");
  }

  const { data } = await client.get(targetUrl);
  const $ = cheerio.load(data);

  const movies = [];
  const seen = new Set();

  const candidates = $("article a[href], .movie a[href], .item a[href], a[href]");

  candidates.each((_, el) => {
    const a = $(el);
    const href = absolute(a.attr("href"));

    if (!href || !isValidSourceUrl(href)) return;

    const normalizedBase = BASE_URL.replace(/\/+$/, "");
    if (href.replace(/\/+$/, "") === normalizedBase) return;

    const img = a.find("img").first();
    if (!img.length) return;

    const srcsetFirst = img
      .attr("srcset")
      ?.split(",")[0]
      ?.trim()
      ?.split(/\s+/)[0];

    const thumbnail = absolute(
      img.attr("data-src") ||
        img.attr("data-lazy-src") ||
        img.attr("data-original") ||
        img.attr("src") ||
        srcsetFirst
    );

    const title =
      clean(a.attr("title")) ||
      clean(a.find("h1, h2, h3, h4, .title, .entry-title").first().text()) ||
      clean(img.attr("alt")) ||
      clean(a.text());

    if (!thumbnail || !title || seen.has(href)) return;

    seen.add(href);
    movies.push({
      title,
      thumbnail,
      url: href
    });
  });

  return movies;
}

export async function searchMovies(query) {
  const q = clean(query);
  if (!q) return [];

  const homeMovies = await scrapeMovies("");
  const lower = q.toLowerCase();

  let matched = homeMovies.filter((m) =>
    m.title.toLowerCase().includes(lower)
  );

  if (matched.length === 0) {
    try {
      const searchUrl = `${BASE_URL}?s=${encodeURIComponent(q)}`;
      const remoteResults = await scrapeMovies(searchUrl);
      const seen = new Set();
      for (const item of remoteResults) {
        if (!seen.has(item.url)) {
          seen.add(item.url);
          matched.push(item);
        }
      }
    } catch {
      // Fallback ke hasil filter homepage (kosong)
    }
  }

  return matched;
}

export async function scrapeDetail(url) {
  const target = absolute(url);

  if (!target || !isValidSourceUrl(target)) {
    throw new Error("URL tidak valid. Hanya domain sumber yang diizinkan.");
  }

  const { data } = await client.get(target);
  const $ = cheerio.load(data);

  const meta = (property) =>
    clean($(`meta[property="${property}"]`).attr("content")) ||
    clean($(`meta[name="${property}"]`).attr("content"));

  const title =
    meta("og:title") ||
    clean($("h1").first().text()) ||
    clean($("title").text());

  const thumbnail = absolute(meta("og:image"));

  const description = meta("og:description") || meta("description");

  const genres = [];
  $('a[href*="genre"], a[rel="tag"]').each((_, el) => {
    const genre = clean($(el).text());
    if (genre && !genres.includes(genre)) {
      genres.push(genre);
    }
  });

  return {
    title,
    thumbnail,
    description: description || "Sinopsis tidak tersedia pada halaman sumber.",
    genres,
    url: target
  };
}

export { BASE_URL };
