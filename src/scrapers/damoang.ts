import { feedSources } from "../feeds";
import { parseDamoang } from "../parsers/damoang";
import type { NewspaperScraper, ScrapedArticle } from "./types";

const sources = [
	["html", "https://damoang.net/new"],
	[
		"rss",
		"https://gist.githubusercontent.com/kadragon/5c769aa5f906f92d91dd31af8c6b8b13/raw/rss.xml",
	],
] as const;

export class DamoangScraper implements NewspaperScraper {
	readonly name = feedSources.damoang;

	async scrape(): Promise<ScrapedArticle[]> {
		for (const [format, url] of sources) {
			try {
				const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
				if (!response.ok) {
					console.warn(`[Damoang] ${format}: HTTP ${response.status}`);
					await response.body?.cancel();
					continue;
				}
				const articles = parseDamoang(await response.text(), format);
				if (articles.length) return articles;
				console.warn(`[Damoang] ${format}: no valid posts`);
			} catch (error) {
				console.warn(`[Damoang] ${format} failed`, error);
			}
		}
		throw new Error("Damoang News unavailable");
	}
}
