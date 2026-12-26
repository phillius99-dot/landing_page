// /properties → 매물 카드를 서버에서 HTML로 완성해 내려줍니다 (vercel.json의 rewrite 참고).
// 예전엔 브라우저가 JSON을 읽어 그려서, 검색엔진에는 매물도 매물 링크도 없는 페이지로 보였습니다 (2026-12-26).
import { escapeHtml } from "../lib/markdown.js";
import { AGENT_LD, SITE_NAME, OFFICE_PHONE, jsonLd } from "../lib/layout.js";
import { SITE_URL, postUrl } from "../lib/sitemap.js";
import { loadBundledPosts, loadBundledProperties } from "../lib/posts-data.js";
import { floorText, renderCard } from "../lib/property-card.js";
import { fillTemplate, sendPage } from "../lib/template.js";

const TITLE = "하남 미사 상가임대·사무실 임대 매물 | 왕가부동산";
const DESC = `하남 미사역·미사강변도시 상가임대, 사무실 임대 매물을 층·면적·보증금·월세와 함께 확인하세요. 미사 상가전문 ${SITE_NAME} ${OFFICE_PHONE}`;
// 층별·업종별 안내. 매물 건수는 쓰지 않습니다(대표 요청). 해당 매물이 없는 항목은 자동으로 빠집니다.
const floorOf = (p) => {
  const m = floorText(p.area_floor).match(/(지하)?(\d+)층/);
  return m ? (m[1] ? -Number(m[2]) : Number(m[2])) : null;
};
const FLOORS = [
  { h: "1층 상가", t: "지나가는 손님이 바로 들어올 수 있어 음식점·카페·배달 전문점이 많이 찾는 자리입니다. 급배수와 배기, 간판 위치를 먼저 보세요.", f: (p) => floorOf(p) === 1 },
  { h: "2층 상가", t: "1층보다 넓은 면적을 구하기 좋아 미용실·병원·사무실 자리로 많이 봅니다. 계단과 엘리베이터 위치, 창문 간판을 확인하세요.", f: (p) => floorOf(p) === 2 },
  { h: "3층 이상 상가·사무실", t: "예약하고 찾아오는 학원·필라테스·의원이나 사무실에 어울립니다. 주차와 건축물 용도를 함께 확인해 드립니다.", f: (p) => floorOf(p) >= 3 },
  { h: "지하 상가", t: "지하 자리는 환기와 배수, 출입 동선을 꼭 현장에서 확인하세요.", f: (p) => floorOf(p) < 0 && floorOf(p) !== null },
];
const USES = [
  { h: "사무실", re: /사무실/ },
  { h: "미용실·뷰티", re: /미용실|뷰티|네일/ },
  { h: "학원", re: /학원/ },
  { h: "병원·의원", re: /병원|의원/ },
  { h: "필라테스·요가·헬스장", re: /필라테스|요가|헬스|체육/ },
  { h: "음식점·카페·베이커리", re: /음식점|식당|고깃집|카페|베이커리|분식|김밥|배달/ },
];

function renderGuide(properties, posts) {
  const open = properties.filter((p) => p.post_id && p.status !== "거래완료");
  const titles = new Map(posts.map((p) => [String(p.id), p.title || ""]));
  const block = (h, t, list) =>
    list.length
      ? `<div class="bg-white rounded-xl border border-divider/30 p-lg">
<h3 class="font-bold text-ink text-lg mb-xs">${escapeHtml(h)}</h3>
${t ? `<p class="text-muted text-sm leading-relaxed mb-sm">${escapeHtml(t)}</p>` : ""}
<ul>${list.slice(0, 5).map((p) => `<li><a class="flex items-center text-primary hover:underline" href="/news/${encodeURIComponent(p.post_id)}">${escapeHtml(p.title)}</a></li>`).join("")}</ul>
</div>`
      : "";
  return `<section class="mt-section">
<h2 class="text-headline-section font-bold text-ink mb-md">층별로 보는 미사 상가임대</h2>
<div class="grid grid-cols-1 md:grid-cols-2 gap-lg">${FLOORS.map((g) => block(g.h, g.t, open.filter(g.f))).join("\n")}</div>
</section>
<section class="mt-section">
<h2 class="text-headline-section font-bold text-ink mb-md">업종별로 찾는 미사 상가 자리</h2>
<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg">${USES.map((g) => block(g.h, "", open.filter((p) => g.re.test(p.title + " " + (titles.get(String(p.post_id)) || ""))))).join("\n")}</div>
</section>
<section class="mt-section bg-ink text-white rounded-2xl p-xl">
<h2 class="text-headline-section font-bold mb-sm">미사 상가 문의는 신소장</h2>
<p class="opacity-80 mb-md">원하는 업종·면적·월세를 말씀해 주시면 맞는 자리를 찾아 드립니다. 내놓으실 미사 상가(공실 임대·매매·양도)도 접수받습니다.</p>
<div class="flex flex-wrap gap-md"><a href="tel:${OFFICE_PHONE}" class="inline-flex items-center bg-primary-container text-ink px-lg rounded-xl font-bold">☎ ${OFFICE_PHONE}</a><a href="/sell" class="inline-flex items-center border border-white/40 px-lg rounded-xl font-bold">매물접수 하기</a></div>
</section>`;
}

function renderTabs(properties) {
  const types = ["전체", ...new Set(properties.map((p) => p.trade_type).filter(Boolean))];
  return types
    .map((t, i) => `<button class="${i === 0 ? "active-filter" : "bg-white text-muted border border-divider"} px-base py-sm rounded-full font-bold text-sm transition-colors" data-type="${escapeHtml(t)}" style="min-height:40px;">${escapeHtml(t)}</button>`)
    .join("");
}

function renderPage(properties, posts) {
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
      ? properties.map((p, i) => renderCard(p, i)).join("\n")
      : '<p class="text-muted col-span-full">등록된 매물이 없습니다.</p>',
    GUIDE: renderGuide(properties, posts),
  };
  return fillTemplate("properties-page.tpl", values);
}

export default function handler(req, res) {
  sendPage(res, () => renderPage(loadBundledProperties(), loadBundledPosts()));
}
