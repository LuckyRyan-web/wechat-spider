import { getDb } from './index.ts';

export interface ArticleHtmlRow {
    url: string;
    fakeid: string;
    title: string;
    html: string;
    fetched_at: number;
}

/**
 * Upsert an article's HTML content.
 */
export function upsertArticleHtml(row: ArticleHtmlRow): void {
    const db = getDb();
    db.prepare(
        `INSERT INTO article_html (url, fakeid, title, html, fetched_at)
     VALUES (@url, @fakeid, @title, @html, @fetched_at)
     ON CONFLICT(url) DO UPDATE SET
       html = excluded.html,
       title = excluded.title,
       fetched_at = excluded.fetched_at`
    ).run(row);
}

/**
 * Get HTML content by article URL.
 */
export function getArticleHtml(url: string): ArticleHtmlRow | undefined {
    const db = getDb();
    return db.prepare('SELECT * FROM article_html WHERE url = ?').get(url) as ArticleHtmlRow | undefined;
}

/**
 * Get all HTML records for an account.
 */
export function getArticleHtmlByFakeid(fakeid: string): ArticleHtmlRow[] {
    const db = getDb();
    return db.prepare('SELECT * FROM article_html WHERE fakeid = ?').all(fakeid) as ArticleHtmlRow[];
}

/**
 * Check if HTML content exists for a URL.
 */
export function hasArticleHtml(url: string): boolean {
    const db = getDb();
    const row = db.prepare('SELECT 1 FROM article_html WHERE url = ?').get(url);
    return !!row;
}

/**
 * Get URLs that have articles but no HTML content (for crawl task).
 */
export function getArticlesWithoutHtml(fakeid: string, limit = 50): { link: string; title: string }[] {
    const db = getDb();
    return db
        .prepare(
            `SELECT a.link, a.title FROM articles a
       LEFT JOIN article_html h ON a.link = h.url
       WHERE a.fakeid = ? AND h.url IS NULL AND a.is_deleted = 0
       ORDER BY a.create_time DESC
       LIMIT ?`
        )
        .all(fakeid, limit) as { link: string; title: string }[];
}

/**
 * Delete HTML content by article URL.
 */
export function deleteArticleHtml(url: string): void {
    const db = getDb();
    db.prepare('DELETE FROM article_html WHERE url = ?').run(url);
}
