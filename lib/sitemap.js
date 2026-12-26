// sitemap.xml 생성 로직 (api/sitemap.js 가 요청 때마다 최신 글 목록으로 만듭니다)
export const SITE_URL = "https://landing-page-six-virid-72.vercel.app";

export function postUrl(id) {
  return `${SITE_URL}/news/${id}`;
}

export function buildSitemap(posts, properties = []) {
  const listingIds = new Set(properties.map((p) => String(p.post_id)));
  // 실제로 마지막 글이 올라온 날 (매번 '오늘'로 적으면 검색엔진이 lastmod 를 믿지 않음)
  const today = posts.reduce((m, p) => (String(p.date || "") > m ? p.date : m), "") || new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${SITE_URL}/`, lastmod: today, freq: "weekly", priority: "1.0" },
    { loc: `${SITE_URL}/news`, lastmod: today, freq: "daily", priority: "0.8" },
    { loc: `${SITE_URL}/properties`, lastmod: today, freq: "daily", priority: "0.9" },
    { loc: `${SITE_URL}/tips`, lastmod: today, freq: "daily", priority: "0.8" },
    { loc: `${SITE_URL}/auction`, lastmod: today, freq: "weekly", priority: "0.8" },
    { loc: `${SITE_URL}/sell`, lastmod: today, freq: "monthly", priority: "0.7" },
    { loc: `${SITE_URL}/sise`, lastmod: today, freq: "weekly", priority: "0.8" },
    ...posts.map((p) => ({
      loc: postUrl(p.id),
      lastmod: p.date || today,
      freq: "monthly",
      priority: listingIds.has(String(p.id)) ? "0.8" : "0.6",
    })),
  ];
  const body = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${u.loc.replace(/&/g, "&amp;")}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.freq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}
