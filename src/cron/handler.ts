import { applyScrapeResults, insertArticles, storedSummaries } from "../db/repository";
import { DamoangScraper } from "../scrapers/damoang";
import { getAllScrapers } from "../scrapers/index";
import { fillOpinionPreviews } from "../scrapers/opinion";
import { getPublicScrapers } from "../scrapers/public";

export async function handleCron(db: D1Database): Promise<{
	results: {
		newspaper: string;
		inserted: number;
		removed: number;
		restored: number;
		error?: string;
	}[];
	totalInserted: number;
}> {
	const damoang = new DamoangScraper();
	const publicScrapers = getPublicScrapers();
	const scrapers = [...getAllScrapers(), damoang, ...publicScrapers];
	const results: {
		newspaper: string;
		inserted: number;
		removed: number;
		restored: number;
		error?: string;
	}[] = [];
	let totalInserted = 0;

	const settled = await Promise.allSettled(
		scrapers.map(async (scraper) => {
			if (scraper instanceof DamoangScraper) {
				const { articles, fetchDetails } = await scraper.scrape();
				if (fetchDetails) {
					const stored = await storedSummaries(
						db,
						scraper.name,
						articles.map((item) => item.url),
					);
					await scraper.fetchContent(articles, stored);
				}
				const inserted = await insertArticles(db, articles);
				return { newspaper: scraper.name, inserted, removed: 0, restored: 0 };
			}
			const articles = await scraper.scrape();
			if (publicScrapers.includes(scraper)) {
				const inserted = await insertArticles(db, articles);
				return { newspaper: scraper.name, inserted, removed: 0, restored: 0 };
			}
			const missing = articles.filter((article) => !article.summary);
			if (missing.length) {
				try {
					const stored = await storedSummaries(
						db,
						scraper.name,
						missing.map((item) => item.url),
					);
					await fillOpinionPreviews(missing, stored);
				} catch (error) {
					console.warn(`[CRON] Skipping previews for ${scraper.name}`, error);
				}
			}
			const { inserted, removed, restored } = await applyScrapeResults(db, scraper.name, articles);
			return { newspaper: scraper.name, inserted, removed, restored };
		}),
	);

	for (const [index, result] of settled.entries()) {
		if (result.status === "fulfilled") {
			const { newspaper, inserted, removed, restored } = result.value;
			totalInserted += inserted;
			results.push({ newspaper, inserted, removed, restored });
			console.log(
				`[CRON] ${newspaper}: ${inserted} inserted, ${removed} removed, ${restored} restored`,
			);
		} else {
			const message =
				result.reason instanceof Error ? result.reason.message : String(result.reason);
			results.push({
				newspaper: scrapers[index].name,
				inserted: 0,
				removed: 0,
				restored: 0,
				error: message,
			});
			console.error(`[CRON] error - ${message}`);
		}
	}

	console.log(`[CRON] Total inserted: ${totalInserted}`);
	return { results, totalInserted };
}
