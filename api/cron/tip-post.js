import { TIPS, buildTipContent, tipTitle } from "../../lib/tips.js";
import { buildSitemap } from "../../lib/sitemap.js";

const OWNER = "phillius99-dot";
const REPO = "landing_page";
const POSTS_PATH = "data/posts.json";
const PROGRESS_PATH = "data/tip_progress.json";
const SITEMAP_PATH = "sitemap.xml";

function b64encode(str) {
  return Buffer.from(str, "utf-8").toString("base64");
}

function b64decode(base64) {
  return Buffer.from(base64.replace(/\n/g, ""), "base64").toString("utf-8");
}

async function fetchFile(token, path) {
  const url = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}`;
  const res = await fetch(url, {
    headers: { Authorization: `token ${token}`, Accept: "application/vnd.github+json" },
  });
  if (res.status === 404) return { text: null, sha: null };
  if (!res.ok) throw new Error(`${path} 조회 실패: ${res.status}`);
  const data = await res.json();
  let text = b64decode(data.content || "");
  // 1MB 넘는 파일은 Contents API 가 content 를 비워서 준다 → raw 로 다시 받음 (2026-11-09 posts.json 259편 → 1편 덮어쓰기 사고)
  if (!text && data.size > 0) {
    const raw = await fetch(url, { headers: { Authorization: `token ${token}`, Accept: "application/vnd.github.raw" } });
    if (!raw.ok) throw new Error(`${path} 원문 조회 실패: ${raw.status}`);
    text = await raw.text();
  }
  if (!text && data.size > 0) throw new Error(`${path} 내용을 읽지 못함 (덮어쓰기 방지로 중단)`);
  return { text, sha: data.sha };
}

async function writeFile(token, path, content, sha, message) {
  const url = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}`;
  const body = { message, content: b64encode(content) };
  if (sha) body.sha = sha;
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `token ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${path} 저장 실패: ${res.status} ${text}`);
  }
  return res.json();
}

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.authorization || "";
    if (auth !== `Bearer ${secret}`) {
      res.status(401).json({ error: "인증 실패" });
      return;
    }
  }

  try {
    const token = (process.env.GITHUB_TOKEN || "").trim();
    if (!token) throw new Error("GITHUB_TOKEN 환경변수가 설정되지 않았습니다.");

    // 1) 진행 순번 읽기 (없으면 0부터 시작)
    const { text: progressText, sha: progressSha } = await fetchFile(token, PROGRESS_PATH);
    const progress = progressText ? JSON.parse(progressText) : { index: 0 };

    // 2) posts.json 읽고, 아직 안 올린 상식 글을 순번대로 찾는다.
    //    (2026-11-30: 예전엔 102개를 다 쓰면 index % 길이로 처음부터 다시 올려 같은 글이 20편 중복됨 → 다 쓰면 멈춤)
    const { text: postsText, sha: postsSha } = await fetchFile(token, POSTS_PATH);
    const posts = postsText ? JSON.parse(postsText) : [];
    const postedTitles = new Set(posts.map((p) => p.title));
    let idx = -1;
    for (let i = Math.max(0, progress.index || 0); i < TIPS.length; i++) {
      if (!postedTitles.has(tipTitle(TIPS[i]))) { idx = i; break; }
    }
    if (idx < 0) {
      res.status(200).json({ posted: false, reason: `준비된 상식 글 ${TIPS.length}개를 모두 올렸습니다. lib/tips.js 에 새 주제를 추가하면 이어서 올라갑니다.` });
      return;
    }
    const tip = TIPS[idx];

    const today = new Date().toISOString().slice(0, 10);
    const post = {
      id: String(Date.now()),
      title: tipTitle(tip),
      category: "부동산 상식",
      date: today,
      content: buildTipContent(tip),
    };
    posts.push(post);
    await writeFile(token, POSTS_PATH, JSON.stringify(posts, null, 2), postsSha, `feat: add daily tip post "${post.title}"`);

    // 3) 진행 순번 갱신
    const newProgress = { index: idx + 1 };
    await writeFile(
      token,
      PROGRESS_PATH,
      JSON.stringify(newProgress, null, 2),
      progressSha,
      "chore: update tip progress"
    );

    // 4) sitemap 갱신 (실패해도 게시 자체는 성공 처리)
    try {
      const { sha: sitemapSha } = await fetchFile(token, SITEMAP_PATH);
      await writeFile(token, SITEMAP_PATH, buildSitemap(posts), sitemapSha, "chore: update sitemap.xml");
    } catch (sitemapErr) {
      res.status(200).json({
        posted: true,
        title: post.title,
        tipIndex: idx,
        sitemapWarning: String(sitemapErr && sitemapErr.message ? sitemapErr.message : sitemapErr),
      });
      return;
    }

    res.status(200).json({ posted: true, title: post.title, tipIndex: idx });
  } catch (err) {
    res.status(500).json({ error: String(err && err.message ? err.message : err) });
  }
}
