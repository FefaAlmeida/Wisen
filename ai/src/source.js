import { load } from "cheerio";
import Parser from "rss-parser";
import { rssFeedUrl } from "../../backend/src/modules/platform/source-url.js";
import { SOURCE, SOURCES } from "../../backend/src/shared.js";
import { requestPublicFeed } from "./public-feed.js";

export function articleUrl(value) {
  const url = new URL(value);
  if (
    !SOURCES.some(
      (source) =>
        source.origin === url.origin &&
        (source.slug === SOURCE.slug
          ? url.pathname.startsWith("/economia/noticia/")
          : /^\/noticias\/\d+/.test(url.pathname)),
    ) ||
    url.username ||
    url.password
  ) {
    throw new Error("URL fora da fonte de Economia permitida");
  }
  url.hash = "";
  url.search = "";
  return url.href;
}

export async function downloadText(
  url,
  { maxBytes = 2_000_000, feed = false, feedOnly = false } = {},
) {
  const signal = AbortSignal.timeout(20000);
  if (feedOnly) return readText(await requestPublicFeed(url, signal), maxBytes);
  if (feed ? !SOURCES.some((source) => source.feed === url) : articleUrl(url) !== url)
    throw new Error("URL não permitida");
  const response = await fetch(url, {
    headers: { "User-Agent": "Wisen/0.2 (projeto educacional; coleta automatica)" },
    redirect: "error",
    signal,
  });
  if (!response.ok) throw new Error(`Fonte respondeu HTTP ${response.status}`);
  return readText(response.body, maxBytes);
}

async function readText(body, maxBytes) {
  const buffers = [];
  let size = 0;
  for await (const chunk of body) {
    size += chunk.byteLength;
    if (size > maxBytes) throw new Error("Resposta da fonte excede o limite");
    buffers.push(Buffer.from(chunk));
  }
  return Buffer.concat(buffers).toString("utf8");
}

export async function parseFeed(xml, source = SOURCE) {
  const feed = await new Parser().parseString(xml);
  const seen = new Set();
  const articles = [];
  for (const item of feed.items.slice(0, 20)) {
    let url;
    try {
      if (!item.link) continue;
      if (source.feedOnly) {
        url = rssFeedUrl(new URL(item.link, source.feed).href)?.href;
        if (!url) continue;
      } else {
        url = articleUrl(item.link);
        if (new URL(url).origin !== source.origin) continue;
      }
    } catch {
      continue;
    }
    if (seen.has(url)) continue;
    seen.add(url);
    const date = new Date(item.isoDate ?? item.pubDate);
    const title = item.title?.trim() || "Sem título";
    articles.push({
      url,
      title,
      publishedAt: Number.isNaN(date.getTime()) ? null : date.toISOString(),
      ...(source.feedOnly && { content: feedArticleText(item, title) }),
    });
  }
  if (!articles.length) throw new Error("Feed não contém artigos válidos");
  return articles;
}

function feedArticleText(item, title) {
  const $ = load(item.content || item.summary || "");
  $("script, style, iframe").remove();
  const excerpt = $("body").text().replace(/\s+/g, " ").trim().slice(0, 10_000);
  return excerpt ? `${title}\n\n${excerpt}` : title;
}

export function extractArticle(html) {
  const $ = load(html);
  $("script, style, iframe, nav, footer, aside, form, .related, .social").remove();
  const root = $(".conteudo-noticia, .materia__corpo").first();
  if (!root.length) throw new Error("Estrutura do artigo mudou: seletor não encontrado");
  const content = root
    .find("p,h2,h3,li")
    .map((_, node) => $(node).text().replace(/\s+/g, " ").trim())
    .get()
    .filter(Boolean)
    .join("\n\n");
  if (content.length < 200) throw new Error("Artigo sem conteúdo suficiente");
  if (content.length > 150000) throw new Error("Artigo excede o limite desta integração");
  return content;
}
