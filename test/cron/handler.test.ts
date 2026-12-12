import { afterEach, describe, expect, it, vi } from "vitest";
import { handleCron } from "../../src/cron/handler";
import { applyScrapeResults, insertArticles } from "../../src/db/repository";
import { DamoangScraper } from "../../src/scrapers/damoang";
import { getAllScrapers } from "../../src/scrapers/index";

vi.mock("../../src/scrapers/index", () => ({ getAllScrapers: vi.fn() }));
vi.mock("../../src/db/repository", () => ({
	applyScrapeResults: vi.fn().mockResolvedValue({ inserted: 2, removed: 0, restored: 0 }),
	insertArticles: vi.fn().mockResolvedValue(1),
}));

describe("Hourly feed collection", () => {
	const db = {} as D1Database;

	afterEach(() => {
		vi.restoreAllMocks();
		vi.clearAllMocks();
	});

	it("keeps newspaper results when Damoang is unavailable", async () => {
		vi.mocked(getAllScrapers).mockReturnValue([{ name: "한겨레", scrape: async () => [] }]);
		vi.spyOn(DamoangScraper.prototype, "scrape").mockRejectedValue(new Error("unavailable"));
		const result = await handleCron(db);
		expect(result.totalInserted).toBe(2);
		expect(result.results[1]).toMatchObject({ newspaper: "다모앙 뉴스", error: "unavailable" });
		expect(insertArticles).not.toHaveBeenCalled();
	});

	it("stores Damoang without removal checks when a newspaper fails", async () => {
		vi.mocked(getAllScrapers).mockReturnValue([
			{ name: "한겨레", scrape: vi.fn().mockRejectedValue(new Error("timeout")) },
		]);
		vi.spyOn(DamoangScraper.prototype, "scrape").mockResolvedValue([]);
		const result = await handleCron(db);
		expect(result.totalInserted).toBe(1);
		expect(result.results[0]).toMatchObject({ newspaper: "한겨레", error: "timeout" });
		expect(applyScrapeResults).not.toHaveBeenCalled();
		expect(insertArticles).toHaveBeenCalledOnce();
	});
});
