// /properties → 매물 카드를 서버에서 HTML로 완성해 내려줍니다 (vercel.json의 rewrite 참고).
// 예전엔 브라우저가 JSON을 읽어 그려서, 검색엔진에는 매물도 매물 링크도 없는 페이지로 보였습니다 (2026-12-26).
import fs from "fs";
import path from "path";
import { escapeHtml } from "../lib/markdown.js";
import { AGENT_LD, SITE_NAME, OFFICE_PHONE, jsonLd } from "../lib/layout.js";
import { SITE_URL, postUrl } from "../lib/sitemap.js";
import { loadBundledProperties } from "../lib/posts-data.js";

const TITLE = "하남 미사 상가임대·사무실 임대 매물 | 왕가부동산";
const DESC = `하남 미사역·미사강변도시 상가임대, 사무실 임대 매물을 층·면적·보증금·월세와 함께 확인하세요. 미사 상가전문 ${SITE_NAME} ${OFFICE_PHONE}`;
const TAG_COLORS = { 매매: "bg-ink/70", 전세: "bg-secondary", 월세: "bg-primary", 급매: "bg-error" };

function renderCard(p, i) {
  const e = (v) => escapeHtml(v || "");
  const sold = p.status === "거래완료";
  const inner = `<div class="h-48 relative overflow-hidden">
<img class="w-full h-full object-cover${sold ? " grayscale opacity-60" : ""}" alt="${e(p.title)}" src="${e(p.image_url)}"${i >= 4 ? ' loading="lazy"' : ""}>
${sold ? '<div class="absolute inset-0 flex items-center justify-center"><span class="bg-ink/80 text-white font-extrabold text-xl px-lg py-sm rounded-lg tracking-wider">거래완료</span></div>' : ""}
<div class="absolute top-md left-md ${TAG_COLORS[p.trade_type] || "bg-ink/70"} text-white px-sm py-xs text-xs rounded font-bold backdrop-blur-sm">${e(p.trade_type)}</div>
</div>
<div class="p-md">
<h2 class="font-bold text-lg mb-xs truncate ${sold ? "text-muted" : "text-ink"}">${sold ? "[거래완료] " : ""}${e(p.title)}</h2>
<p class="text-muted text-sm mb-md flex items-center gap-xs"><span class="material-symbols-outlined text-sm" aria-hidden="true">location_on</span> ${e(p.address)}</p>
<div class="flex justify-between items-center border-t border-divider pt-md">
<span class="text-ink font-extrabold text-xl">${e(p.price)}</span>
<span class="text-muted text-xs">${e(p.area_floor)}</span>
</div>
</div>`;
  const cls = "bg-white rounded-xl shadow-[0_1px_3px_0_rgba(0,0,0,0.16)] overflow-hidden transition-transform hover:-translate-y-2";
  return p.post_id
    ? `<a href="/news/${encodeURIComponent(p.post_id)}" data-type="${e(p.trade_type)}" class="${cls} block">${inner}</a>`
    : `<div data-type="${e(p.trade_type)}" class="${cls}">${inner}</div>`;
}

function renderTabs(properties) {
  const types = ["전체", ...new Set(properties.map((p) => p.trade_type).filter(Boolean))];
  return types
    .map((t, i) => `<button class="${i === 0 ? "active-filter" : "bg-white text-muted border border-divider"} px-base py-sm rounded-full font-bold text-sm transition-colors" data-type="${escapeHtml(t)}" style="min-height:40px;">${escapeHtml(t)}</button>`)
    .join("");
}

function renderPage(properties) {
  const linked = properties.filter((p) => p.post_id && p.status !== "거래완료");
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "하남 미사 상가임대·사무실 매물",
    description: DESC,
    url: `${SITE_URL}/properties`,
    inLanguage: "ko-KR",
    publisher: AGENT_LD,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: linked.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: postUrl(p.post_id), name: p.title })),
    },
  };
  const values = {
    TITLE: escapeHtml(TITLE),
    DESC: escapeHtml(DESC),
    IMAGE: escapeHtml((linked[0] && linked[0].image_url) || `${SITE_URL}/agent.jpg`),
    LD: jsonLd(ld),
    TABS: renderTabs(properties),
    CARDS: properties.length
      ? properties.map(renderCard).join("\n")
      : '<p class="text-muted col-span-full">등록된 매물이 없습니다.</p>',
  };
  const tpl = fs.readFileSync(path.join(process.cwd(), "lib", "properties-page.tpl"), "utf8");
  return tpl.replace(/\{\{([A-Z]+)\}\}/g, (m, k) => (k in values ? values[k] : m));
}

export default function handler(req, res) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  try {
    const html = renderPage(loadBundledProperties());
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    res.status(200).send(html);
  } catch (err) {
    res.setHeader("Cache-Control", "no-store");
    res.status(500).send("매물을 불러오지 못했습니다. 010-3366-7187 로 문의해 주세요.");
  }
}
