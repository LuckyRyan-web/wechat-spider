import { execute, query, queryOne, transaction } from './postgres';

const SINGLE_ARTICLE_FAKEID = 'SINGLE_ARTICLE_FAKEID';
const EFFECTIVE_FAKEID_SQL = `CASE WHEN a.fakeid = '${SINGLE_ARTICLE_FAKEID}' AND NULLIF(h.fakeid, '') IS NOT NULL THEN h.fakeid ELSE a.fakeid END`;
const EFFECTIVE_TITLE_SQL = `COALESCE(NULLIF(NULLIF(a.title, ''), '未命名文章'), NULLIF(h.title, ''), a.title)`;
const HAS_HTML_SQL = 'CASE WHEN h.url IS NOT NULL THEN 1 ELSE 0 END AS has_html';
const HAS_ANALYSIS_EXISTS_SQL = 'EXISTS (SELECT 1 FROM article_analysis aa WHERE aa.url = a.link)';
const HAS_ANALYSIS_SQL = `CASE WHEN ${HAS_ANALYSIS_EXISTS_SQL} THEN 1 ELSE 0 END AS has_analysis`;
const SINGLE_ARTICLE_WHERE_SQL = `a.raw_json @> '{"_single": true}'::jsonb`;
const NORMAL_ARTICLE_WHERE_SQL = `NOT (${SINGLE_ARTICLE_WHERE_SQL})`;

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
    article_count: string;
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

function parseRawJson(rawJson: string): unknown {
    try {
        return JSON.parse(rawJson || '{}');
    } catch {
        return {};
    }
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

const ARTICLE_SELECT = `a.id,
    ${EFFECTIVE_FAKEID_SQL} AS fakeid,
    a.aid,
    ${EFFECTIVE_TITLE_SQL} AS title,
    a.link,
    a.digest,
    a.cover,
    a.create_time,
    a.update_time,
    CASE WHEN a.is_deleted THEN 1 ELSE 0 END AS is_deleted,
    a.raw_json::text AS raw_json`;

const ARTICLE_LIST_SELECT = `${ARTICLE_SELECT},
    ${HAS_HTML_SQL},
    ${HAS_ANALYSIS_SQL}`;

export async function upsertArticle(article: ArticleRow): Promise<boolean> {
    const existing = await queryOne<{ id: string }>('SELECT id FROM articles WHERE id = $1 OR link = $2 LIMIT 1', [
        article.id,
        article.link,
    ]);

    if (!existing) {
        await execute(
            `INSERT INTO articles (id, fakeid, aid, title, link, digest, cover, create_time, update_time, is_deleted, raw_json)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
            [
                article.id,
                article.fakeid,
                article.aid,
                article.title,
                article.link,
                article.digest,
                article.cover,
                article.create_time,
                article.update_time,
                article.is_deleted === 1,
                JSON.stringify(parseRawJson(article.raw_json)),
            ]
        );
        return true;
    }

    await execute(
        `UPDATE articles
         SET id = $1,
             fakeid = $2,
             aid = $3,
             title = $4,
             link = $5,
             digest = $6,
             cover = $7,
             create_time = $8,
             update_time = $9,
             is_deleted = $10,
             raw_json = $11
         WHERE id = $12`,
        [
            article.id,
            article.fakeid,
            article.aid,
            article.title,
            article.link,
            article.digest,
            article.cover,
            article.create_time,
            article.update_time,
            article.is_deleted === 1,
            JSON.stringify(parseRawJson(article.raw_json)),
            existing.id,
        ]
    );
    return false;
}

export async function upsertArticles(articles: ArticleRow[]): Promise<number> {
    let newCount = 0;
    for (const article of articles) {
        if (await upsertArticle(article)) {
            newCount++;
        }
    }
    return newCount;
}

export async function getArticlesByFakeid(
    fakeid: string,
    limit = 100,
    offset = 0,
    filters: ArticleListFilters = {}
): Promise<SingleArticleListRow[]> {
    const whereSql = buildArticleListWhere([NORMAL_ARTICLE_WHERE_SQL, `${EFFECTIVE_FAKEID_SQL} = $1`], filters);

    return query<SingleArticleListRow>(
        `SELECT ${ARTICLE_LIST_SELECT}
         FROM articles a
         LEFT JOIN article_html h ON a.link = h.url
         ${whereSql}
         ORDER BY a.create_time DESC LIMIT $2 OFFSET $3`,
        [fakeid, limit, offset]
    );
}

export async function getArticleByLink(link: string): Promise<ArticleRow | undefined> {
    return queryOne<ArticleRow>(
        `SELECT a.id,
                a.fakeid,
                a.aid,
                a.title,
                a.link,
                a.digest,
                a.cover,
                a.create_time,
                a.update_time,
                CASE WHEN a.is_deleted THEN 1 ELSE 0 END AS is_deleted,
                a.raw_json::text AS raw_json
         FROM articles a WHERE a.link = $1`,
        [link]
    );
}

export async function getArticleListRowByLink(link: string): Promise<SingleArticleListRow | undefined> {
    return queryOne<SingleArticleListRow>(
        `SELECT ${ARTICLE_LIST_SELECT}
         FROM articles a
         LEFT JOIN article_html h ON a.link = h.url
         WHERE a.link = $1
         LIMIT 1`,
        [link]
    );
}

export async function getArticleCount(fakeid: string, filters: ArticleListFilters = {}): Promise<number> {
    const whereSql = buildArticleListWhere([NORMAL_ARTICLE_WHERE_SQL, `${EFFECTIVE_FAKEID_SQL} = $1`], filters);
    const row = await queryOne<{ count: string }>(
        `SELECT COUNT(*) as count
         FROM articles a
         LEFT JOIN article_html h ON a.link = h.url
         ${whereSql}`,
        [fakeid]
    );
    return Number(row?.count ?? 0);
}

export async function getLatestArticleTime(fakeid: string): Promise<number> {
    const row = await queryOne<{ latest: number | null }>(
        `SELECT MAX(a.create_time) as latest
         FROM articles a
         LEFT JOIN article_html h ON a.link = h.url
         WHERE ${NORMAL_ARTICLE_WHERE_SQL}
           AND ${EFFECTIVE_FAKEID_SQL} = $1`,
        [fakeid]
    );
    return row?.latest || 0;
}

export async function markArticleDeleted(link: string, isDeleted = true): Promise<void> {
    await execute('UPDATE articles SET is_deleted = $1 WHERE link = $2', [isDeleted, link]);
}

export async function getAllArticles(
    limit = 100,
    offset = 0,
    filters: ArticleListFilters = {}
): Promise<SingleArticleListRow[]> {
    const whereSql = buildArticleListWhere([NORMAL_ARTICLE_WHERE_SQL], filters);

    return query<SingleArticleListRow>(
        `SELECT ${ARTICLE_LIST_SELECT}
         FROM articles a
         LEFT JOIN article_html h ON a.link = h.url
         ${whereSql}
         ORDER BY a.create_time DESC LIMIT $1 OFFSET $2`,
        [limit, offset]
    );
}

export async function getAllArticleCount(filters: ArticleListFilters = {}): Promise<number> {
    const whereSql = buildArticleListWhere([NORMAL_ARTICLE_WHERE_SQL], filters);
    const row = await queryOne<{ count: string }>(
        `SELECT COUNT(*) as count
         FROM articles a
         LEFT JOIN article_html h ON a.link = h.url
         ${whereSql}`
    );
    return Number(row?.count ?? 0);
}

export async function getArticleAccountSummaries(): Promise<ArticleAccountSummaryRow[]> {
    const rows = await query<ArticleAccountSummarySqlRow>(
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
            SELECT DISTINCT ON (a.fakeid)
                   a.fakeid,
                   a.title AS latest_title,
                   a.link,
                   COALESCE(NULLIF(a.raw_json->>'round_head_img', ''), '') AS raw_round_head_img,
                   COALESCE(
                       NULLIF(a.raw_json->>'accountName', ''),
                       NULLIF(a.raw_json->>'author_name', ''),
                       ''
                   ) AS raw_author_name
            FROM article_rows a
            JOIN article_stats s ON a.fakeid = s.fakeid AND a.create_time = s.latest_create_time
            ORDER BY a.fakeid, a.create_time DESC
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
    );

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
            article_count: Number(row.article_count),
            latest_create_time: row.latest_create_time,
            latest_title: row.latest_title,
            latest_author_name: htmlAccountName || rawAuthorName,
        };
    });
}

export async function getSingleArticles(limit = 100, offset = 0): Promise<SingleArticleListRow[]> {
    return query<SingleArticleListRow>(
        `SELECT ${ARTICLE_LIST_SELECT}
         FROM articles a
         LEFT JOIN article_html h ON a.link = h.url
         WHERE ${SINGLE_ARTICLE_WHERE_SQL}
         ORDER BY a.create_time DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset]
    );
}

export async function getSingleArticleCount(): Promise<number> {
    const row = await queryOne<{ count: string }>(
        `SELECT COUNT(*) as count FROM articles a WHERE ${SINGLE_ARTICLE_WHERE_SQL}`
    );
    return Number(row?.count ?? 0);
}

export async function deleteArticleByLink(link: string): Promise<void> {
    await execute('DELETE FROM articles WHERE link = $1', [link]);
}

export async function deleteArticlesWithRelatedData(links: string[]): Promise<number> {
    const uniqueLinks = [...new Set(links.filter(Boolean))];

    if (uniqueLinks.length === 0) {
        return 0;
    }

    let deletedCount = 0;
    await transaction(async client => {
        for (const url of uniqueLinks) {
            await client.query('DELETE FROM article_analysis WHERE url = $1', [url]);
            await client.query('DELETE FROM article_html WHERE url = $1', [url]);
            await client.query('DELETE FROM article_comments WHERE url = $1', [url]);
            await client.query('DELETE FROM article_comment_replies WHERE url = $1', [url]);
            const result = await client.query('DELETE FROM articles WHERE link = $1', [url]);
            deletedCount += result.rowCount ?? 0;
        }
    });

    return deletedCount;
}

export async function deleteArticlesByFakeid(fakeid: string): Promise<number> {
    const rows = await query<{ link: string }>(
        `SELECT a.link
         FROM articles a
         LEFT JOIN article_html h ON a.link = h.url
         WHERE ${NORMAL_ARTICLE_WHERE_SQL}
           AND ${EFFECTIVE_FAKEID_SQL} = $1`,
        [fakeid]
    );

    return deleteArticlesWithRelatedData(rows.map(row => row.link));
}
