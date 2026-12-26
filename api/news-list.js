// /news → 글 목록 전체를 서버에서 HTML로 내려줍니다. 분류 탭·검색은 브라우저에서 처리합니다.
import { escapeHtml, summaryText } from "../lib/markdown.js";
import { byNewest, loadBundledPosts } from "../lib/posts-data.js";
import { fillTemplate, sendPage } from "../lib/template.js";

function renderList() {
  const posts = loadBundledPosts().sort(byNewest);
  const cats = ["전체", ...new Set(posts.map((p) => p.category).filter(Boolean))];
  const tabs = cats
    .map((c, i) => `<button class="${i === 0 ? "active-tab" : "text-muted"} hover:text-ink transition-all px-md py-sm font-body-main" data-category="${escapeHtml(c)}" style="min-height:44px;">${escapeHtml(c)}</button>`)
    .join("");
  const items = posts
    .map(
      (p) => `<a href="/news/${encodeURIComponent(p.id)}" data-category="${escapeHtml(p.category || "")}" class="group block p-lg border-b border-divider hover:bg-surface transition-all">
<div class="flex justify-between items-start mb-xs gap-md"><span class="text-primary font-bold text-xs uppercase tracking-wider">${escapeHtml(p.category || "")}</span><span class="font-label-muted text-label-muted text-muted shrink-0">${escapeHtml(p.date || "")}</span></div>
<h2 class="font-headline-section text-ink group-hover:text-primary transition-colors mb-sm">${escapeHtml(p.title || "")}</h2>
<p class="font-body-main text-muted line-clamp-2">${escapeHtml(summaryText(p.content, 100))}</p>
</a>`
    )
    .join("\n");
  return fillTemplate("news-page.tpl", { TABS: tabs, ITEMS: items });
}

export default function handler(req, res) {
  sendPage(res, renderList);
}
