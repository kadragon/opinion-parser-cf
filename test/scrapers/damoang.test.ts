import { afterEach, describe, expect, it, vi } from "vitest";
import { parseDamoang } from "../../src/parsers/damoang";
import { DamoangScraper } from "../../src/scrapers/damoang";

const row = `<li><a href="/new/123?view=list"><b>News</b> &amp; more</a>
	<time datetime="2026-12-12 01:30:00"></time></li>`;
const item = `<item><title>News &amp; more</title><link>https://damoang.net/new/123</link>
	<pubDate>Fri, 11 Dec 2026 16:30:00 GMT</pubDate></item>`;

describe("Damoang News", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it("normalizes links and publication dates across sources", () => {
		const expected = [
			{
				newspaper: "다모앙 뉴스",
				title: "News & more",
				url: "https://damoang.net/new/123",
				published_at: "2026-12-12T01:30:00+09:00",
				summary: null,
				image_url: null,
			},
		];
		expect(parseDamoang(row + row, "html")).toEqual(expected);
		expect(parseDamoang(item + item, "rss")).toEqual(expected);
	});

	it("ignores malformed rows, missing dates and off-site links", () => {
		expect(parseDamoang(row.replace("12-12", "02-30"), "html")).toEqual([]);
		expect(parseDamoang(row.replace("datetime", "other"), "html")).toEqual([]);
		const bad =
			item.replace("damoang.net", "example.com") +
			item.replace(/<pubDate>.*?</, "<pubDate>invalid<");
		expect(parseDamoang(bad, "rss")).toEqual([]);
		expect(parseDamoang(bad + item, "rss")).toHaveLength(1);
	});

	it("reads each wrapped row, ignoring nested menus and thumbnail anchors", () => {
		const thumb = '<a href="/new/123"><img src="photo.jpg"></a>';
		const first = row
			.replace("<li>", `<li>${thumb}`)
			.replace("<time", "<ul><li>Menu</li></ul><time");
		const second = row.replace("123", "456").replace("2026-12-12", "2026.12.12");
		const posts = parseDamoang(`<article><ul>${first}${second}</ul></article>`, "html");
		expect(posts.map((post) => post.url)).toEqual([
			"https://damoang.net/new/123",
			"https://damoang.net/new/456",
		]);
		expect(posts[0].title).toBe("News & more");
	});

	it("keeps publication metadata nested below the post title", () => {
		const html = row
			.replace("<time", "<ul><li>user</li><li><time")
			.replace("</time>", "</time></li></ul>");
		expect(parseDamoang(html, "html")).toEqual(parseDamoang(item, "rss"));
	});

	it("bounds the batch and never fetches post pages", async () => {
		const list = Array.from({ length: 70 }, (_, i) => row.replace("123", String(i + 1))).join("");
		const fetch = vi.fn().mockResolvedValue(new Response(list));
		vi.stubGlobal("fetch", fetch);
		expect(await new DamoangScraper().scrape()).toHaveLength(50);
		expect(fetch).toHaveBeenCalledExactlyOnceWith("https://damoang.net/new", expect.anything());
	});

	it.each([403, 200])("falls back once after HTTP %i with no usable posts", async (status) => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const fetch = vi
			.fn()
			.mockResolvedValueOnce(new Response("Unavailable", { status }))
			.mockResolvedValueOnce(new Response(item));
		vi.stubGlobal("fetch", fetch);
		expect(await new DamoangScraper().scrape()).toHaveLength(1);
		expect(fetch).toHaveBeenCalledTimes(2);
		expect(fetch.mock.calls[1][0]).toMatch(/^https:\/\/gist\.githubusercontent\.com\//);
	});

	it("reports both inputs unavailable without retries", async () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const fetch = vi.fn().mockRejectedValue(new Error("timeout"));
		vi.stubGlobal("fetch", fetch);
		await expect(new DamoangScraper().scrape()).rejects.toThrow("unavailable");
		expect(fetch).toHaveBeenCalledTimes(2);
	});
});
