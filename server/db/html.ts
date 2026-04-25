import { execute, query, queryOne } from './postgres';

export interface ArticleHtmlRow {
    url: string;
    fakeid: string;
    title: string;
    html: string;
    fetched_at: number;
}

export async function upsertArticleHtml(row: ArticleHtmlRow): Promise<void> {
    await execute(
        `INSERT INTO article_html (url, fakeid, title, html, fetched_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT(url) DO UPDATE SET
           fakeid = excluded.fakeid,
           html = excluded.html,
           title = excluded.title,
           fetched_at = excluded.fetched_at`,
        [row.url, row.fakeid, row.title, row.html, row.fetched_at]
    );
}

export async function getArticleHtml(url: string): Promise<ArticleHtmlRow | undefined> {
    return queryOne<ArticleHtmlRow>('SELECT * FROM article_html WHERE url = $1', [url]);
}

export async function getArticleHtmlByFakeid(fakeid: string): Promise<ArticleHtmlRow[]> {
    return query<ArticleHtmlRow>('SELECT * FROM article_html WHERE fakeid = $1', [fakeid]);
}

export async function hasArticleHtml(url: string): Promise<boolean> {
    const row = await queryOne('SELECT 1 FROM article_html WHERE url = $1', [url]);
    return !!row;
}

export async function getArticlesWithoutHtml(fakeid: string, limit = 50): Promise<{ link: string; title: string }[]> {
    return query<{ link: string; title: string }>(
        `SELECT a.link, a.title FROM articles a
         LEFT JOIN article_html h ON a.link = h.url
         WHERE a.fakeid = $1 AND h.url IS NULL AND a.is_deleted = false
         ORDER BY a.create_time DESC
         LIMIT $2`,
        [fakeid, limit]
    );
}

export async function deleteArticleHtml(url: string): Promise<void> {
    await execute('DELETE FROM article_html WHERE url = $1', [url]);
}
