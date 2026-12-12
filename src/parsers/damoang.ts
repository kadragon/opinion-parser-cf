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

function* listingRows(input: string, format: "html" | "rss") {
	if (format === "rss") {
		for (const item of input.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) yield item[1];
		return;
	}

	const stack: string[] = [];
	let start = 0;
	for (const tag of input.matchAll(/<(\/?)(?:tr|li|article)\b[^>]*>/gi)) {
		if (stack.length) stack[stack.length - 1] += input.slice(start, tag.index);
		start = tag.index + tag[0].length;
		if (tag[1]) {
			const row = stack.pop();
			if (!row) continue;
			if (stack.length && !/\/new\/\d+/.test(row)) {
				stack[stack.length - 1] += row;
			} else {
				yield row;
			}
		} else {
			stack.push("");
		}
	}
}

export function parseDamoang(input: string, format: "html" | "rss"): ScrapedArticle[] {
	const articles = new Map<string, ScrapedArticle>();
	for (const row of listingRows(input, format)) {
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
			const anchors = row.matchAll(
				/<a\b[^>]*\shref=["']((?:https:\/\/damoang\.net)?\/new\/\d+[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi,
			);
			for (const anchor of anchors) {
				title = cleanText(anchor[2]);
				if (!title) continue;
				link = anchor[1];
				break;
			}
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
