export interface Env {
	DB: D1Database;
	ALLOWED_ORIGIN?: string;
}

export interface Article {
	id: number;
	newspaper: string;
	title: string;
	url: string;
	summary: string | null;
	published_at: string;
	scraped_at: string;
	image_url: string | null;
	removed_at: string | null;
}
