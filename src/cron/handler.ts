import { applyScrapeResults, insertArticles } from "../db/repository";
import { DamoangScraper } from "../scrapers/damoang";
import { getAllScrapers } from "../scrapers/index";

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
	const scrapers = [...getAllScrapers(), damoang];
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
			const articles = await scraper.scrape();
			// A partial listing or an older fallback must never retract posts.
			if (scraper === damoang) {
				const inserted = await insertArticles(db, articles);
				return { newspaper: scraper.name, inserted, removed: 0, restored: 0 };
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
