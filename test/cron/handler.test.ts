import { afterEach, describe, expect, it, vi } from "vitest";
import { handleCron } from "../../src/cron/handler";
import { applyScrapeResults, insertArticles, storedSummaries } from "../../src/db/repository";
import { DamoangScraper } from "../../src/scrapers/damoang";
import { getAllScrapers } from "../../src/scrapers/index";

vi.mock("../../src/scrapers/index", () => ({ getAllScrapers: vi.fn() }));
vi.mock("../../src/db/repository", () => ({
	applyScrapeResults: vi.fn().mockResolvedValue({ inserted: 2, removed: 0, restored: 0 }),
	insertArticles: vi.fn().mockResolvedValue(1),
	storedSummaries: vi.fn().mockResolvedValue(new Map()),
}));

describe("Hourly feed collection", () => {
	const db = {} as D1Database;

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
		vi.clearAllMocks();
	});

	it("fills only missing D1 bodies before saving the list", async () => {
		vi.mocked(getAllScrapers).mockReturnValue([]);
		const articles = [1, 2].map((id) => ({
			newspaper: "다모앙 뉴스",
			title: "Post",
			url: `https://damoang.net/new/${id}`,
			summary: null,
			published_at: "2026-12-12T01:30:00+09:00",
			image_url: null,
		}));
		vi.spyOn(DamoangScraper.prototype, "scrape").mockResolvedValue({
			articles,
			fetchDetails: true,
		});
		vi.mocked(storedSummaries).mockResolvedValueOnce(new Map([[articles[0].url, true]]));
		const fetch = vi
			.fn()
			.mockResolvedValue(
				new Response(JSON.stringify({ data: [{ transformedPostContent: 1 }, "<p>Content</p>"] })),
			);
		vi.stubGlobal("fetch", fetch);
		await handleCron(db);
		expect(fetch).toHaveBeenCalledExactlyOnceWith(
			"https://damoang.net/new/2/__data.json",
			expect.anything(),
		);
		expect(insertArticles).toHaveBeenCalledWith(db, [
			expect.objectContaining({ summary: null }),
			expect.objectContaining({ summary: "Content" }),
		]);
	});

	it("fills missing previews within the publisher budget without losing failed items", async () => {
		const name = "중앙일보";
		const articles = [1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({
			newspaper: name,
			title: "Title",
			url: `https://www.joongang.co.kr/article/${id}`,
			summary: id === 1 ? "From list" : null,
			published_at: "2026-12-12T01:30:00+09:00",
			image_url: null,
		}));
		articles[2].url = "https://www.joongang.co.kr.example.org/article/3";
		vi.mocked(getAllScrapers).mockReturnValue([{ name, scrape: async () => articles }]);
		vi.spyOn(DamoangScraper.prototype, "scrape").mockResolvedValue({
			articles: [],
			fetchDetails: false,
		});
		vi.mocked(storedSummaries).mockResolvedValueOnce(
			new Map([
				[articles[1].url, true],
				[articles[3].url, false],
			]),
		);
		const fetch = vi
			.fn()
			.mockResolvedValueOnce(
				new Response(
					'<meta name="description" content="&ldquo;영화 &lt;기생충&gt;&rdquo; &amp; 다음 문장&hellip;">',
				),
			)
			.mockRejectedValueOnce(new Error("timeout"))
			.mockResolvedValueOnce(new Response("<meta content='짧은 글' property='og:description'>"));
		vi.stubGlobal("fetch", fetch);
		await handleCron(db);
		expect(storedSummaries).toHaveBeenCalledWith(
			db,
			name,
			articles.slice(1).map((item) => item.url),
		);
		expect(fetch.mock.calls.map(([url]) => url)).toEqual(
			articles.slice(4, 7).map((item) => item.url),
		);
		expect(fetch).toHaveBeenCalledWith(
			articles[4].url,
			expect.objectContaining({ redirect: "manual" }),
		);
		expect(articles.map((item) => item.summary)).toEqual([
			"From list",
			null,
			null,
			null,
			"“영화 <기생충>” & 다음 문장…",
			null,
			"짧은 글",
			null,
		]);
		expect(applyScrapeResults).toHaveBeenCalledWith(db, name, articles);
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
		vi.spyOn(DamoangScraper.prototype, "scrape").mockResolvedValue({
			articles: [],
			fetchDetails: false,
		});
		const result = await handleCron(db);
		expect(result.totalInserted).toBe(1);
		expect(result.results[0]).toMatchObject({ newspaper: "한겨레", error: "timeout" });
		expect(applyScrapeResults).not.toHaveBeenCalled();
		expect(insertArticles).toHaveBeenCalledOnce();
		expect(storedSummaries).not.toHaveBeenCalled();
	});
});
