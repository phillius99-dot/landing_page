// lib/*.tpl 의 {{이름}} 자리를 채웁니다.
import fs from "fs";
import path from "path";

export function fillTemplate(file, values) {
  const tpl = fs.readFileSync(path.join(process.cwd(), "lib", file), "utf8");
  return tpl.replace(/\{\{([A-Z]+)\}\}/g, (m, k) => (k in values ? values[k] : m));
}

export function sendPage(res, render) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  try {
    const html = render();
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    res.status(200).send(html);
  } catch (err) {
    res.setHeader("Cache-Control", "no-store");
    res.status(500).send("페이지를 불러오지 못했습니다. 010-3366-7187 로 문의해 주세요.");
  }
}
