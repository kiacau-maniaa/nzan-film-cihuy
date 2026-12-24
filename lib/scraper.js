import axios from "axios";
import * as cheerio from "cheerio";

const BASE_URL = "https://drakorid.to";

const client = axios.create({
  timeout: 25000,
  headers: {
    "user-agent":
      "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36",
    "accept-language": "id-ID,id;q=0.9"
  },
  validateStatus: () => true
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();

const absolute = (url, base = BASE_URL) => {
  if (!url) return null;
  try {
    return new URL(String(url).trim(), base).href;
  } catch {
    return null;
  }
};

const slugOf = (url) => (String(url || "").match(/\/nonton\/([^/?#]+)/) || [])[1] || "";

export function isValidSourceUrl(url) {
  const target = absolute(url);
  if (!target) return false;
  try {
    return new URL(target).hostname === new URL(BASE_URL).hostname;
  } catch {
    return false;
  }
}

async function fetchPage(url, tries = 3) {
  for (let i = 1; ; i++) {
    let res;
    try {
      res = await client.get(url);
    } catch (e) {
      if (i >= tries) throw e;
      await sleep(i * 1000);
      continue;
    }

    if (![429, 502, 503, 504].includes(res.status) || i >= tries) {
      if (res.status !== 200) throw new Error(`${url}: HTTP ${res.status}`);
      return cheerio.load(res.data);
    }

    const wait = Number(res.headers["retry-after"]) * 1000 || i * 1500;
    if (wait > 10000) throw new Error(`${url}: HTTP ${res.status}`);
    await sleep(wait);
  }
}

function parseCards($) {
  const items = [];
  const seen = new Set();

  $(".movie-list-card").each((_, el) => {
    const a = $(el).find('a[href*="/nonton/"]').first();
    const url = absolute(a.attr("href"));
    const slug = slugOf(url);
    if (!slug || seen.has(slug)) return;
    seen.add(slug);

    const img = $(el).find("img").first();
    const rawTitle = clean(
      img.attr("alt") ||
        $(el).find(".movie-list-card__title").attr("data-original-title") ||
        $(el).find(".movie-list-card__title").text()
    );
    const episodeMatch = rawTitle.match(/Episode\s*(\d+)/i);
    const title = rawTitle.replace(/\s*Episode\s*\d+\s*$/i, "") || rawTitle;

    const thumbnail = absolute(img.attr("src") || img.attr("data-src") || "");

    items.push({
      title,
      slug,
      url,
      thumbnail,
      episode: episodeMatch ? Number(episodeMatch[1]) : null
    });
  });

  return items;
}

export async function scrapeMovies(page = "") {
  const pageNum = Math.max(1, Number(page) || 1);
  const $ = await fetchPage(`${BASE_URL}/list/${pageNum}`);
  return parseCards($);
}

export async function searchMovies(query) {
  const q = clean(query);
  if (!q) return [];
  const $ = await fetchPage(`${BASE_URL}/cari.html?q=${encodeURIComponent(q)}`);
  return parseCards($);
}

export async function scrapeDetail(input) {
  const raw = String(input || "").trim();
  const slug = slugOf(raw) || raw.replace(/^\/+|\/+$/g, "");
  if (!slug) throw new Error("slug/url kosong");

  const url = `${BASE_URL}/nonton/${slug}/`;
  const $ = await fetchPage(url);

  const title =
    clean($('meta[property="og:title"]').attr("content")).replace(/\s*Sub Indo.*$/i, "") ||
    $("h2")
      .map((_, el) => clean($(el).text()))
      .get()
      .find((t) => t && !/^(Cast|Daftar Pemeran|Populer)/i.test(t)) ||
    "";

  if (!title) throw new Error("detail: judul kosong");

  const genres = [];
  $('a[href*="/kategori/"]').each((_, el) => {
    const name = clean($(el).text());
    if (name && !genres.includes(name)) genres.push(name);
  });

  const cast = [];
  $('a[href*="/artist/"]').each((_, el) => {
    const name = clean($(el).text());
    const href = absolute($(el).attr("href"));
    if (name && href && !cast.some((c) => c.url === href)) {
      cast.push({ name, url: href });
    }
  });

  const episodes = $(".episode-pick-num")
    .map((_, el) => Number(clean($(el).text())))
    .get()
    .filter(Boolean);

  const year = (title.match(/\((\d{4})\)/) || [])[1];

  return {
    title,
    slug,
    url,
    year: year ? Number(year) : null,
    thumbnail: absolute($('meta[property="og:image"]').attr("content")) || "",
    description:
      clean($('meta[property="og:description"]').attr("content")) ||
      "Sinopsis tidak tersedia.",
    genres,
    cast,
    episodeCount: episodes.length,
    episodes
  };
}

export { BASE_URL };
