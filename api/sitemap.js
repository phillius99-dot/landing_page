// /sitemap.xml → 요청 때마다 최신 글·매물 목록으로 생성 (vercel.json의 rewrite 참고).
// 예전엔 정적 파일이라 매물·블로그 글 자동 게시 때 갱신되지 않아 새 매물이 빠져 있었습니다 (2026-12-26).
import { buildSitemap } from "../lib/sitemap.js";
import { loadBundledPosts, loadBundledProperties } from "../lib/posts-data.js";

export default function handler(req, res) {
  try {
    const xml = buildSitemap(loadBundledPosts(), loadBundledProperties());
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    res.status(200).send(xml);
  } catch (err) {
    res.setHeader("Cache-Control", "no-store");
    res.status(500).send("sitemap error");
  }
}
