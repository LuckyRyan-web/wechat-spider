import { deleteArticleCommentCache } from './comments.ts';
import { getDb } from './index.ts';

const SINGLE_ARTICLE_FAKEID = 'SINGLE_ARTICLE_FAKEID';
const EFFECTIVE_FAKEID_SQL = `CASE WHEN a.fakeid = '${SINGLE_ARTICLE_FAKEID}' AND NULLIF(h.fakeid, '') IS NOT NULL THEN h.fakeid ELSE a.fakeid END`;
const EFFECTIVE_TITLE_SQL = `COALESCE(NULLIF(NULLIF(a.title, ''), '未命名文章'), NULLIF(h.title, ''), a.title)`;
const HAS_HTML_SQL = 'CASE WHEN h.url IS NOT NULL THEN 1 ELSE 0 END AS has_html';
const HAS_ANALYSIS_EXISTS_SQL = 'EXISTS (SELECT 1 FROM article_analysis aa WHERE aa.url = a.link)';
const HAS_ANALYSIS_SQL = `CASE WHEN ${HAS_ANALYSIS_EXISTS_SQL} THEN 1 ELSE 0 END AS has_analysis`;
const SINGLE_ARTICLE_WHERE_SQL = `a.raw_json LIKE '%"_single":true%'`;
const NORMAL_ARTICLE_WHERE_SQL = `a.raw_json NOT LIKE '%"_single":true%'`;

export interface ArticleRow {
    id: string;
    fakeid: string;
    aid: string;
    title: string;
    link: string;
    digest: string;
    cover: string;
    create_time: number;
    update_time: number;
    is_deleted: number;
    raw_json: string;
}

export interface SingleArticleListRow extends ArticleRow {
    has_html: number;
    has_analysis: number;
}

export interface ArticleListFilters {
    hasHtml?: boolean;
    hasAnalysis?: boolean;
}

export interface ArticleAccountSummaryRow {
    fakeid: string;
    nickname: string;
    round_head_img: string;
    article_count: number;
    latest_create_time: number;
    latest_title: string;
    latest_author_name: string;
}

interface ArticleAccountSummarySqlRow {
    fakeid: string;
    watch_nickname: string;
    round_head_img: string;
    raw_round_head_img: string;
    article_count: number;
    latest_create_time: number;
    latest_title: string;
    raw_author_name: string;
    latest_html: string;
}

function decodeHtmlText(value: string): string {
    return value
        .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 10)))
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
}

function normalizeAccountName(value?: string | null): string {
    if (!value) {
        return '';
    }

    const accountName = decodeHtmlText(value.replace(/<[^>]*>/g, ''))
        .replace(/\s+/g, ' ')
        .trim();

    return accountName === '--' ? '' : accountName;
}

function extractAccountNameFromHtml(html?: string | null): string {
    if (!html) {
        return '';
    }

    const patterns = [
        /<[^>]+id=["']js_name["'][^>]*>([\s\S]*?)<\/[^>]+>/i,
        /<[^>]+class=["'][^"']*profile_nickname[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/i,
        /var\s+nickname\s*=\s*["']([^"']+)["']/i,
    ];

    for (const pattern of patterns) {
        const match = html.match(pattern);
        const accountName = normalizeAccountName(match?.[1]);
        if (accountName) {
            return accountName;
        }
    }

    return '';
}

function extractAccountAvatarFromHtml(html?: string | null): string {
    if (!html) {
        return '';
    }

    const patterns = [
        /round_head_img:\s*JsDecode\('([^']+)'\)/i,
        /d\.round_head_img\s*=\s*xml\s*\?[\s\S]*?:\s*'([^']+)'/i,
        /window\.hd_head_img\s*=\s*["']([^"']+)["']/i,
        /<img[^>]+class=["'][^"']*(?:wx_follow_avatar_pic|jump_author_avatar)[^"']*["'][^>]+src=["']([^"']+)["']/i,
    ];

    for (const pattern of patterns) {
        const match = html.match(pattern);
        const avatar = match?.[1]?.trim();
        if (avatar) {
            return avatar;
        }
    }

    return '';
}

function buildArticleListWhere(clauses: string[] = [], filters: ArticleListFilters = {}): string {
    if (filters.hasHtml !== undefined) {
        clauses.push(filters.hasHtml ? 'h.url IS NOT NULL' : 'h.url IS NULL');
    }

    if (filters.hasAnalysis !== undefined) {
        clauses.push(filters.hasAnalysis ? HAS_ANALYSIS_EXISTS_SQL : `NOT ${HAS_ANALYSIS_EXISTS_SQL}`);
    }

    return clauses.length ? `WHERE ${clauses.join('\n       AND ')}` : '';
}

/**
 * Upsert a single article. Returns true if a new row was inserted.
 */
export function upsertArticle(article: ArticleRow): boolean {
    const db = getDb();
    const existing = db
        .prepare('SELECT rowid FROM articles WHERE id = ? OR link = ? LIMIT 1')
        .get(article.id, article.link) as { rowid: number } | undefined;

    if (!existing) {
        db.prepare(
            `INSERT INTO articles (id, fakeid, aid, title, link, digest, cover, create_time, update_time, is_deleted, raw_json)
         VALUES (@id, @fakeid, @aid, @title, @link, @digest, @cover, @create_time, @update_time, @is_deleted, @raw_json)`
        ).run(article);
        return true;
    }

    db.prepare(
        `UPDATE articles
       SET id = @id,
           fakeid = @fakeid,
           aid = @aid,
           title = @title,
           link = @link,
           digest = @digest,
           cover = @cover,
           create_time = @create_time,
           update_time = @update_time,
           is_deleted = @is_deleted,
           raw_json = @raw_json
       WHERE rowid = @rowid`
    ).run({ ...article, rowid: existing.rowid });
    return false;
}

/**
 * Upsert multiple articles in a single transaction.
 * Returns the count of newly inserted articles.
 */
export function upsertArticles(articles: ArticleRow[]): number {
    const db = getDb();
    const upsert = db.transaction((rows: ArticleRow[]) => {
        let newCount = 0;

        for (const article of rows) {
            if (upsertArticle(article)) {
                newCount++;
            }
        }

        return newCount;
    });

    return upsert(articles);
}

/**
 * Get articles for a specific account, ordered by create_time desc.
 * Includes has_html flag indicating whether HTML content has been fetched.
 */
export function getArticlesByFakeid(
    fakeid: string,
    limit = 100,
    offset = 0,
    filters: ArticleListFilters = {}
): SingleArticleListRow[] {
    const db = getDb();
    const whereSql = buildArticleListWhere([NORMAL_ARTICLE_WHERE_SQL, `${EFFECTIVE_FAKEID_SQL} = ?`], filters);

    return db
        .prepare(
            `SELECT a.id,
              ${EFFECTIVE_FAKEID_SQL} AS fakeid,
              a.aid,
              ${EFFECTIVE_TITLE_SQL} AS title,
              a.link,
              a.digest,
              a.cover,
              a.create_time,
              a.update_time,
              a.is_deleted,
              a.raw_json,
              ${HAS_HTML_SQL},
              ${HAS_ANALYSIS_SQL}
       FROM articles a
       LEFT JOIN article_html h ON a.link = h.url
       ${whereSql}
       ORDER BY a.create_time DESC LIMIT ? OFFSET ?`
        )
        .all(fakeid, limit, offset) as SingleArticleListRow[];
}

/**
 * Get a single article by link URL.
 */
export function getArticleByLink(link: string): ArticleRow | undefined {
    const db = getDb();
    return db.prepare('SELECT * FROM articles WHERE link = ?').get(link) as ArticleRow | undefined;
}

/**
 * Get a single article row by link, including the has_html flag and effective fakeid/title.
 */
export function getArticleListRowByLink(link: string): SingleArticleListRow | undefined {
    const db = getDb();
    return db
        .prepare(
            `SELECT a.id,
              ${EFFECTIVE_FAKEID_SQL} AS fakeid,
              a.aid,
              ${EFFECTIVE_TITLE_SQL} AS title,
              a.link,
              a.digest,
              a.cover,
              a.create_time,
              a.update_time,
              a.is_deleted,
              a.raw_json,
              ${HAS_HTML_SQL},
              ${HAS_ANALYSIS_SQL}
       FROM articles a
       LEFT JOIN article_html h ON a.link = h.url
       WHERE a.link = ?
       LIMIT 1`
        )
        .get(link) as SingleArticleListRow | undefined;
}

/**
 * Get total article count for an account.
 */
export function getArticleCount(fakeid: string, filters: ArticleListFilters = {}): number {
    const db = getDb();
    const whereSql = buildArticleListWhere([NORMAL_ARTICLE_WHERE_SQL, `${EFFECTIVE_FAKEID_SQL} = ?`], filters);
    const row = db
        .prepare(
            `SELECT COUNT(*) as count
       FROM articles a
       LEFT JOIN article_html h ON a.link = h.url
       ${whereSql}`
        )
        .get(fakeid) as { count: number };
    return row.count;
}

/**
 * Get the latest article create_time for an account (for incremental crawl).
 */
export function getLatestArticleTime(fakeid: string): number {
    const db = getDb();
    const row = db
        .prepare(
            `SELECT MAX(a.create_time) as latest
       FROM articles a
       LEFT JOIN article_html h ON a.link = h.url
       WHERE ${NORMAL_ARTICLE_WHERE_SQL}
         AND ${EFFECTIVE_FAKEID_SQL} = ?`
        )
        .get(fakeid) as { latest: number | null };
    return row.latest || 0;
}

/**
 * Mark an article as deleted.
 */
export function markArticleDeleted(link: string, isDeleted = true): void {
    const db = getDb();
    db.prepare('UPDATE articles SET is_deleted = ? WHERE link = ?').run(isDeleted ? 1 : 0, link);
}

/**
 * Get all articles (across all accounts), ordered by create_time desc.
 * Includes has_html flag indicating whether HTML content has been fetched.
 */
export function getAllArticles(limit = 100, offset = 0, filters: ArticleListFilters = {}): SingleArticleListRow[] {
    const db = getDb();
    const whereSql = buildArticleListWhere([NORMAL_ARTICLE_WHERE_SQL], filters);

    return db
        .prepare(
            `SELECT a.id,
              ${EFFECTIVE_FAKEID_SQL} AS fakeid,
              a.aid,
              ${EFFECTIVE_TITLE_SQL} AS title,
              a.link,
              a.digest,
              a.cover,
              a.create_time,
              a.update_time,
              a.is_deleted,
              a.raw_json,
              ${HAS_HTML_SQL},
              ${HAS_ANALYSIS_SQL}
       FROM articles a
       LEFT JOIN article_html h ON a.link = h.url
       ${whereSql}
       ORDER BY a.create_time DESC LIMIT ? OFFSET ?`
        )
        .all(limit, offset) as SingleArticleListRow[];
}

/**
 * Get total count of all articles.
 */
export function getAllArticleCount(filters: ArticleListFilters = {}): number {
    const db = getDb();
    const whereSql = buildArticleListWhere([NORMAL_ARTICLE_WHERE_SQL], filters);
    const row = db
        .prepare(
            `SELECT COUNT(*) as count
       FROM articles a
       LEFT JOIN article_html h ON a.link = h.url
       ${whereSql}`
        )
        .get() as { count: number };
    return row.count;
}

/**
 * Get distinct article accounts, preferring watch account metadata when available.
 */
export function getArticleAccountSummaries(): ArticleAccountSummaryRow[] {
    const db = getDb();
    const rows = db
        .prepare(
            `WITH article_rows AS (
         SELECT ${EFFECTIVE_FAKEID_SQL} AS fakeid,
                ${EFFECTIVE_TITLE_SQL} AS title,
                a.link,
                a.raw_json,
                a.create_time
	         FROM articles a
	         LEFT JOIN article_html h ON a.link = h.url
	         WHERE ${NORMAL_ARTICLE_WHERE_SQL}
	       ),
       article_stats AS (
         SELECT fakeid,
                COUNT(*) AS article_count,
                MAX(create_time) AS latest_create_time
         FROM article_rows
         GROUP BY fakeid
       ),
       latest_articles AS (
         SELECT a.fakeid,
                a.title AS latest_title,
                a.link,
                COALESCE(NULLIF(json_extract(a.raw_json, '$.round_head_img'), ''), '') AS raw_round_head_img,
                COALESCE(
                  NULLIF(json_extract(a.raw_json, '$.accountName'), ''),
                  NULLIF(json_extract(a.raw_json, '$.author_name'), ''),
                  ''
                ) AS raw_author_name
         FROM article_rows a
         JOIN article_stats s ON a.fakeid = s.fakeid AND a.create_time = s.latest_create_time
         GROUP BY a.fakeid
       )
       SELECT s.fakeid,
              COALESCE(w.nickname, '') AS watch_nickname,
              COALESCE(w.round_head_img, '') AS round_head_img,
              COALESCE(la.raw_round_head_img, '') AS raw_round_head_img,
              s.article_count,
              s.latest_create_time,
              COALESCE(la.latest_title, '') AS latest_title,
              COALESCE(NULLIF(la.raw_author_name, '--'), '') AS raw_author_name,
              COALESCE(h.html, '') AS latest_html
       FROM article_stats s
       LEFT JOIN latest_articles la ON s.fakeid = la.fakeid
       LEFT JOIN article_html h ON la.link = h.url
       LEFT JOIN watch_accounts w ON s.fakeid = w.fakeid
       ORDER BY s.latest_create_time DESC`
        )
        .all() as ArticleAccountSummarySqlRow[];

    return rows.map(row => {
        const htmlAccountName = extractAccountNameFromHtml(row.latest_html);
        const htmlAccountAvatar = extractAccountAvatarFromHtml(row.latest_html);
        const rawAuthorName = normalizeAccountName(row.raw_author_name);
        const nickname = normalizeAccountName(row.watch_nickname) || htmlAccountName || rawAuthorName || row.fakeid;
        const roundHeadImg = row.round_head_img || row.raw_round_head_img || htmlAccountAvatar;

        return {
            fakeid: row.fakeid,
            nickname,
            round_head_img: roundHeadImg,
            article_count: row.article_count,
            latest_create_time: row.latest_create_time,
            latest_title: row.latest_title,
            latest_author_name: htmlAccountName || rawAuthorName,
        };
    });
}

/**
 * Get single-article entries, ordered by create_time desc.
 */
export function getSingleArticles(limit = 100, offset = 0): SingleArticleListRow[] {
    const db = getDb();
    return db
        .prepare(
            `SELECT a.id,
              ${EFFECTIVE_FAKEID_SQL} AS fakeid,
              a.aid,
              ${EFFECTIVE_TITLE_SQL} AS title,
              a.link,
              a.digest,
              a.cover,
              a.create_time,
              a.update_time,
              a.is_deleted,
              a.raw_json,
              ${HAS_HTML_SQL},
              ${HAS_ANALYSIS_SQL}
       FROM articles a
       LEFT JOIN article_html h ON a.link = h.url
       WHERE ${SINGLE_ARTICLE_WHERE_SQL}
       ORDER BY a.create_time DESC
       LIMIT ? OFFSET ?`
        )
        .all(limit, offset) as SingleArticleListRow[];
}

/**
 * Get total count of single-article entries.
 */
export function getSingleArticleCount(): number {
    const db = getDb();
    const row = db.prepare(`SELECT COUNT(*) as count FROM articles a WHERE ${SINGLE_ARTICLE_WHERE_SQL}`).get() as {
        count: number;
    };
    return row.count;
}

/**
 * Delete an article by link URL.
 */
export function deleteArticleByLink(link: string): void {
    const db = getDb();
    db.prepare('DELETE FROM articles WHERE link = ?').run(link);
}

/**
 * Delete article rows together with their HTML cache, comment cache and AI analysis results.
 * Returns the number of deleted article rows.
 */
export function deleteArticlesWithRelatedData(links: string[]): number {
    const db = getDb();
    const uniqueLinks = [...new Set(links.filter(Boolean))];

    if (uniqueLinks.length === 0) {
        return 0;
    }

    const remove = db.transaction((urls: string[]) => {
        let deletedCount = 0;
        const deleteAnalysis = db.prepare('DELETE FROM article_analysis WHERE url = ?');
        const deleteHtml = db.prepare('DELETE FROM article_html WHERE url = ?');
        const deleteArticle = db.prepare('DELETE FROM articles WHERE link = ?');

        for (const url of urls) {
            deleteAnalysis.run(url);
            deleteHtml.run(url);
            deleteArticleCommentCache(url);
            deletedCount += deleteArticle.run(url).changes;
        }

        return deletedCount;
    });

    return remove(uniqueLinks);
}

/**
 * Delete all articles for a given fakeid together with their HTML cache and AI analysis results.
 * Returns the number of deleted article rows.
 */
export function deleteArticlesByFakeid(fakeid: string): number {
    const db = getDb();
    const rows = db
        .prepare(
            `SELECT a.link
       FROM articles a
       LEFT JOIN article_html h ON a.link = h.url
	       WHERE ${NORMAL_ARTICLE_WHERE_SQL}
	         AND ${EFFECTIVE_FAKEID_SQL} = ?`
        )
        .all(fakeid) as Array<{ link: string }>;

    return deleteArticlesWithRelatedData(rows.map(row => row.link));
}
