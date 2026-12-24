import axios from "axios";
import * as cheerio from "cheerio";

const BASE_URL = "http://165.227.239.151";

const client = axios.create({
  timeout: 20000,
  headers: {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7"
  }
});

const absolute = (url, base = BASE_URL) => {
  if (!url) return null;
  try {
    return new URL(String(url).trim(), base).href;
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

async function fetchHtml(url) {
  const { data } = await client.get(url);
  return data;
}

function parseMovieList($) {
  const movies = [];
  const seen = new Set();

  $("article.item, main article").each((_, el) => {
    const card = $(el);
    const titleEl = card.find("h2 a, .entry-title a").first();
    const title = clean(titleEl.text());
    const href = absolute(titleEl.attr("href"));
    const img = card.find("img").first();

    const thumbnail = absolute(
      img.attr("data-src") ||
        img.attr("data-lazy-src") ||
        img.attr("data-original") ||
        img.attr("src")
    );

    const rating = clean(card.find(".gmr-rating-item").text());
    const quality = clean(card.find(".gmr-quality-item").text());
    const duration = clean(card.find(".gmr-duration-item").text());

    if (!title || !href || !isValidSourceUrl(href) || seen.has(href)) return;

    seen.add(href);
    movies.push({
      title,
      url: href,
      thumbnail,
      rating,
      quality,
      duration
    });
  });

  return movies;
}

export async function scrapeMovies(page = "") {
  const targetUrl = page ? absolute(page) : `${BASE_URL}/`;
  if (!targetUrl || !isValidSourceUrl(targetUrl)) {
    throw new Error("URL halaman tidak valid atau di luar domain sumber.");
  }

  const html = await fetchHtml(targetUrl);
  const $ = cheerio.load(html);
  return parseMovieList($);
}

export async function searchMovies(query) {
  const q = clean(query);
  if (!q) return [];

  const targetUrl = `${BASE_URL}/?s=${encodeURIComponent(q)}`;
  const html = await fetchHtml(targetUrl);
  const $ = cheerio.load(html);
  return parseMovieList($);
}

export async function scrapeDetail(targetUrl) {
  const validUrl = absolute(targetUrl);
  if (!validUrl || !isValidSourceUrl(validUrl)) {
    throw new Error("URL tidak valid. Hanya domain sumber yang diizinkan.");
  }

  const html = await fetchHtml(validUrl);
  const $ = cheerio.load(html);

  const title =
    clean($("h1.entry-title, h1").first().text()) ||
    clean($("title").text());

  const posterEl = $(".gmr-movie-data img, .post-thumbnail img").first();
  const thumbnail = absolute(
    posterEl.attr("data-src") || posterEl.attr("data-lazy-src") || posterEl.attr("src")
  );

  const description =
    clean($(".entry-content p").first().text()) ||
    "Sinopsis tidak tersedia pada halaman sumber.";

  const genres = [
    ...new Set(
      $("a[rel='category tag'], .gmr-moviedata a[href*='/genre/']")
        .map((_, el) => clean($(el).text()))
        .get()
        .filter(Boolean)
    )
  ];

  const embeds = [
    ...new Set(
      $("iframe")
        .map((_, el) => {
          const src = $(el).attr("src") || $(el).attr("data-src");
          const abs = absolute(src);
          if (!abs) return null;
          if (abs.includes("googletagmanager") || abs.includes("facebook")) return null;
          return abs;
        })
        .get()
        .filter(Boolean)
    )
  ];

  const downloads = [];
  const seenDl = new Set();
  $(".gmr-download-list a, a[href*='download']").each((_, el) => {
    const label = clean($(el).text());
    const href = absolute($(el).attr("href"));
    if (label && href && /^https?:\/\//i.test(href) && !seenDl.has(href)) {
      seenDl.add(href);
      downloads.push({ label, url: href });
    }
  });

  return {
    title,
    thumbnail,
    description,
    genres,
    embeds,
    downloads,
    url: validUrl
  };
}

export { BASE_URL };
