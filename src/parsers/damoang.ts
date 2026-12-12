import { feedSources } from "../feeds";
import { cleanText, decodeEntities, parseDate, toKstIso } from "../scrapers/base";
import type { ScrapedArticle } from "../scrapers/types";

function publicationDate(value: string): string | null {
	const local = /^(\d{4}[-.]\d{2}[-.]\d{2})[T ](\d\d:\d\d)(:\d\d)?$/.test(value);
	if (local) {
		const kst = parseDate(value);
		const date = new Date(kst);
		return Number.isFinite(date.getTime()) && toKstIso(date) === kst ? kst : null;
	}
	if (!/(?:GMT|UTC|Z|[+-]\d\d:?\d\d)$/i.test(value)) return null;
	const date = new Date(value);
	return Number.isFinite(date.getTime()) ? toKstIso(date) : null;
}

export function parseDamoang(input: string, format: "html" | "rss"): ScrapedArticle[] {
	const articles = new Map<string, ScrapedArticle>();
	const rows =
		format === "rss"
			? input.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)
			: input.matchAll(/<(tr|li|article)\b[^>]*>([\s\S]*?)<\/\1>/gi);

	for (const match of rows) {
		const row = match[match.length - 1];
		let link: string | undefined;
		let title: string | undefined;
		let date: string | undefined;
		if (format === "rss") {
			link = row.match(/<link>([^<]+)<\/link>/i)?.[1].trim();
			title = row.match(/<title>([\s\S]*?)<\/title>/i)?.[1].trim();
			date = row.match(/<pubDate>([^<]+)<\/pubDate>/i)?.[1].trim();
			if (title) {
				title = title.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/)?.[1] ?? decodeEntities(title);
			}
		} else {
			const anchor = row.match(
				/<a\b[^>]*\shref=["']((?:https:\/\/damoang\.net)?\/new\/\d+[^"']*)["'][^>]*>([\s\S]*?)<\/a>/i,
			);
			link = anchor?.[1];
			title = anchor ? cleanText(anchor[2]) : undefined;
			date = row.match(/\b(?:datetime|title)=["'](\d{4}[-.]\d{2}[-.]\d{2}[ T][^"']+)["']/i)?.[1];
		}
		const id = link?.match(/^(?:https:\/\/damoang\.net)?\/new\/(\d+)\/?(?:[?#].*)?$/)?.[1];
		const published = date && publicationDate(date);
		if (!id || !title?.trim() || !published || articles.has(id)) continue;
		articles.set(id, {
			newspaper: feedSources.damoang,
			title: title.trim(),
			url: `https://damoang.net/new/${id}`,
			published_at: published,
			summary: null,
			image_url: null,
		});
		if (articles.size === 50) break;
	}
	return [...articles.values()];
}
