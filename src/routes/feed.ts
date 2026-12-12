import { Hono } from "hono";
import { getAllArticlesForFeed } from "../db/repository";
import { feedSources } from "../feeds";
import type { Article, Env } from "../types";

const app = new Hono<{ Bindings: Env }>();

function isSite(value: string): value is keyof typeof feedSources {
	return Object.hasOwn(feedSources, value);
}

app.get("/:source?", async (c) => {
	const source = c.req.param("source");
	if (source !== undefined && source !== "all" && !isSite(source)) {
		return c.json({ error: "Unknown feed" }, 404);
	}
	const articles = await getAllArticlesForFeed(c.env.DB, 50, source);
	const title =
		source === "all" ? "전체 뉴스와 오피니언" : source ? feedSources[source] : "Opinion Parser";
	const xml = buildRss(articles, title, new URL(c.req.url).origin, source !== undefined);
	return c.body(xml, 200, {
		"Content-Type": "application/rss+xml; charset=utf-8",
		"Cache-Control": "public, max-age=300",
	});
});

function escapeXml(str: string): string {
	return str
		.replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function buildRss(
	articles: Article[],
	title: string,
	origin: string,
	includeSource: boolean,
): string {
	const items = articles
		.map((article) => {
			const date = new Date(article.published_at);
			if (!Number.isFinite(date.getTime())) return "";
			const url = escapeXml(article.url);
			const metadata = includeSource
				? `<guid isPermaLink="true">${url}</guid><category>${escapeXml(article.newspaper)}</category>`
				: "";
			return `    <item>
      <title>${escapeXml(article.title)}</title>
      <link>${url}</link>${metadata}
      <description>${escapeXml(article.summary ?? "")}</description>
      <pubDate>${date.toUTCString()}</pubDate>
    </item>`;
		})
		.join("\n");

	return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${escapeXml(origin)}/</link>
    <description>${includeSource ? escapeXml(title) : "Latest opinion articles from Korean newspapers"}</description>
    <language>ko</language>
    <ttl>60</ttl>
${items}
  </channel>
</rss>`;
}

export default app;
