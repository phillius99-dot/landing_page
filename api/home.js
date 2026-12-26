// / → 첫 화면. 추천 매물과 최신 소식을 서버에서 HTML로 채워 검색엔진도 읽을 수 있게 합니다.
import { escapeHtml, summaryText } from "../lib/markdown.js";
import { AGENT_LD, PERSON_LD, jsonLd } from "../lib/layout.js";
import { CHANNELS } from "../lib/channels.js";
import { byNewest, loadBundledPosts, loadBundledProperties } from "../lib/posts-data.js";
import { renderCard } from "../lib/property-card.js";
import { fillTemplate, sendPage } from "../lib/template.js";

function newsCard(p) {
  return `<a href="/news/${encodeURIComponent(p.id)}" class="block bg-white rounded-xl shadow-[0_1px_3px_0_rgba(0,0,0,0.16)] overflow-hidden transition-transform hover:-translate-y-2 p-md">
<span class="inline-block bg-primary-tint text-primary text-xs font-bold px-sm py-xs rounded mb-sm">${escapeHtml(p.category || "")}</span>
<h3 class="font-bold text-ink text-lg mb-xs">${escapeHtml(p.title || "")}</h3>
<p class="text-muted text-sm mb-md">${escapeHtml(summaryText(p.content, 60))}</p>
<span class="text-muted text-xs">${escapeHtml(p.date || "")}</span>
</a>`;
}

function renderHome() {
  const properties = loadBundledProperties();
  const listingIds = new Set(properties.map((p) => String(p.post_id)));
  // 매물은 위 추천 매물에 이미 나오므로 소식에는 매물이 아닌 글을 보여줍니다.
  const news = loadBundledPosts().filter((p) => !listingIds.has(String(p.id))).sort(byNewest).slice(0, 6);
  return fillTemplate("home-page.tpl", {
    LD: jsonLd({ "@context": "https://schema.org", "@graph": [AGENT_LD, PERSON_LD] }),
    CARDS: properties.slice(0, 8).map((p, i) => renderCard(p, i, "h3")).join("\n"),
    NEWS: news.map(newsCard).join("\n"),
    CHANNELS: CHANNELS.map((c) => `<a class="px-md bg-on-surface/5 rounded-full flex items-center justify-center text-on-surface text-sm font-bold hover:bg-primary hover:text-white transition-colors" href="${escapeHtml(c.url)}" target="_blank" rel="me noopener">${escapeHtml(c.label)}</a>`).join("\n"),
  });
}

export default function handler(req, res) {
  sendPage(res, renderHome);
}
