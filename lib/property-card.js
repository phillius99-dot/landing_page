// 매물 카드 HTML (첫 화면 api/home.js 와 매물 목록 api/properties.js 가 함께 사용)
import { escapeHtml } from "./markdown.js";

const TAG_COLORS = { 매매: "bg-ink/70", 전세: "bg-secondary", 월세: "bg-primary", 급매: "bg-error" };

// '-1층' 으로 저장된 지하층을 읽기 쉽게
export function floorText(areaFloor) {
  return String(areaFloor || "").replace(/-(\d+)층/, "지하$1층").trim();
}

export function renderCard(p, i, heading = "h2") {
  const e = (v) => escapeHtml(v || "");
  const sold = p.status === "거래완료";
  const inner = `<div class="h-48 relative overflow-hidden">
<img class="w-full h-full object-cover${sold ? " grayscale opacity-60" : ""}" alt="${e(p.title)}" src="${e(p.image_url)}"${i >= 4 ? ' loading="lazy"' : ""}>
${sold ? '<div class="absolute inset-0 flex items-center justify-center"><span class="bg-ink/80 text-white font-extrabold text-xl px-lg py-sm rounded-lg tracking-wider">거래완료</span></div>' : ""}
<div class="absolute top-md left-md ${TAG_COLORS[p.trade_type] || "bg-ink/70"} text-white px-sm py-xs text-xs rounded font-bold backdrop-blur-sm">${e(p.trade_type)}</div>
</div>
<div class="p-md">
<${heading} class="font-bold text-lg mb-xs truncate ${sold ? "text-muted" : "text-ink"}">${sold ? "[거래완료] " : ""}${e(p.title)}</${heading}>
<p class="text-muted text-sm mb-md flex items-center gap-xs"><span class="material-symbols-outlined text-sm" aria-hidden="true">location_on</span> ${e(p.address)}</p>
<div class="flex justify-between items-center border-t border-divider pt-md">
<span class="text-ink font-extrabold text-xl">${e(p.price)}</span>
<span class="text-muted text-xs">${e(floorText(p.area_floor))}</span>
</div>
</div>`;
  const cls = "bg-white rounded-xl shadow-[0_1px_3px_0_rgba(0,0,0,0.16)] overflow-hidden transition-transform hover:-translate-y-2";
  return p.post_id
    ? `<a href="/news/${encodeURIComponent(p.post_id)}" data-type="${e(p.trade_type)}" class="${cls} block">${inner}</a>`
    : `<div data-type="${e(p.trade_type)}" class="${cls}">${inner}</div>`;
}
