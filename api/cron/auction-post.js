import { collectWeeklyAuctionPost, isAlreadyPosted } from "../../lib/auction.js";

const OWNER = "phillius99-dot";
const REPO = "landing_page";
const POSTS_PATH = "data/posts.json";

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
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `token ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message, content: b64encode(content), sha }),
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
    const draft = await collectWeeklyAuctionPost();
    if (!draft) {
      res.status(200).json({ posted: false, reason: "이번 주 하남시 낙찰 건 없음" });
      return;
    }

    const token = (process.env.GITHUB_TOKEN || "").trim();
    if (!token) throw new Error("GITHUB_TOKEN 환경변수가 설정되지 않았습니다.");

    const { text: postsText, sha: postsSha } = await fetchFile(token, POSTS_PATH);
    const posts = JSON.parse(postsText || "[]");

    if (isAlreadyPosted(posts, draft)) {
      res.status(200).json({ posted: false, reason: "이미 게시됨", title: draft.title });
      return;
    }

    const { caseNos, ...post } = draft;
    posts.push(post);
    await writeFile(token, POSTS_PATH, JSON.stringify(posts, null, 2), postsSha, `feat: add auction post "${post.title}"`);

    res.status(200).json({ posted: true, title: post.title, count: caseNos.length });
  } catch (err) {
    const cause = err && err.cause ? String(err.cause.code || err.cause.message || err.cause) : undefined;
    res.status(500).json({ error: String(err && err.message ? err.message : err), cause });
  }
}
