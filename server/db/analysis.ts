import { getDb } from './index';

export interface ArticleAnalysisRow {
    id?: number;
    url: string;
    analysis_type: 'summary' | 'classification' | 'style';
    result: string;
    model: string;
    provider: string;
    tokens_used: number;
    created_at: number;
}

export function upsertAnalysis(row: Omit<ArticleAnalysisRow, 'id'>): void {
    const db = getDb();
    db.prepare(
        `INSERT INTO article_analysis (url, analysis_type, result, model, provider, tokens_used, created_at)
     VALUES (@url, @analysis_type, @result, @model, @provider, @tokens_used, @created_at)
     ON CONFLICT(url, analysis_type) DO UPDATE SET
       result = excluded.result,
       model = excluded.model,
       provider = excluded.provider,
       tokens_used = excluded.tokens_used,
       created_at = excluded.created_at`
    ).run(row);
}

export function getAnalysisByUrl(url: string): ArticleAnalysisRow[] {
    const db = getDb();
    return db.prepare('SELECT * FROM article_analysis WHERE url = ?').all(url) as ArticleAnalysisRow[];
}

export function getAnalysis(url: string, type: string): ArticleAnalysisRow | undefined {
    const db = getDb();
    return db.prepare('SELECT * FROM article_analysis WHERE url = ? AND analysis_type = ?').get(url, type) as
        | ArticleAnalysisRow
        | undefined;
}

export function getArticlesWithoutAnalysis(
    analysisType: string,
    fakeid?: string,
    limit = 50
): { url: string; title: string }[] {
    const db = getDb();
    const fakeidFilter = fakeid ? 'AND h.fakeid = ?' : '';
    const values: any[] = [analysisType];
    if (fakeid) values.push(fakeid);
    values.push(limit);

    return db
        .prepare(
            `SELECT h.url, h.title FROM article_html h
       LEFT JOIN article_analysis a ON h.url = a.url AND a.analysis_type = ?
       WHERE a.id IS NULL ${fakeidFilter}
       ORDER BY h.fetched_at DESC
       LIMIT ?`
        )
        .all(...values) as { url: string; title: string }[];
}

// ── Analysis filtering queries ──────────────────────────────────

export interface AnalysisArticleFilters {
    fakeid?: string;
    category?: string;
    tags?: string[];
    minQuality?: number;
    minReadability?: number;
    keyword?: string;
    page?: number;
    pageSize?: number;
}

export interface AnalysisArticleRow {
    url: string;
    title: string;
    fakeid: string;
    create_time: number;
    summary: string;
    keywords: string; // JSON array string
    category: string;
    tags: string; // JSON array string
    topic: string;
    style: string;
    readability: number;
    quality: number;
}

/**
 * Get articles with their analysis data, supporting filtering by category, tags, quality, etc.
 */
export function getArticlesWithAnalysis(filters: AnalysisArticleFilters = {}): {
    rows: AnalysisArticleRow[];
    total: number;
} {
    const db = getDb();
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 50;
    const offset = (page - 1) * pageSize;

    const whereClauses: string[] = [];
    const params: any[] = [];

    if (filters.fakeid) {
        whereClauses.push('a.fakeid = ?');
        params.push(filters.fakeid);
    }

    if (filters.category) {
        whereClauses.push("json_extract(cls.result, '$.category') = ?");
        params.push(filters.category);
    }

    if (filters.tags && filters.tags.length > 0) {
        // Match any of the provided tags
        const tagConditions = filters.tags.map(
            () => "EXISTS (SELECT 1 FROM json_each(json_extract(cls.result, '$.tags')) WHERE json_each.value = ?)"
        );
        whereClauses.push(`(${tagConditions.join(' OR ')})`);
        params.push(...filters.tags);
    }

    if (filters.minQuality !== undefined) {
        whereClauses.push("CAST(json_extract(sty.result, '$.quality') AS INTEGER) >= ?");
        params.push(filters.minQuality);
    }

    if (filters.minReadability !== undefined) {
        whereClauses.push("CAST(json_extract(sty.result, '$.readability') AS INTEGER) >= ?");
        params.push(filters.minReadability);
    }

    if (filters.keyword) {
        whereClauses.push(
            "(json_extract(sum.result, '$.summary') LIKE ? OR EXISTS (SELECT 1 FROM json_each(json_extract(sum.result, '$.keywords')) WHERE json_each.value LIKE ?))"
        );
        const kw = `%${filters.keyword}%`;
        params.push(kw, kw);
    }

    const whereSQL = whereClauses.length ? `WHERE ${whereClauses.join('\n       AND ')}` : '';

    const baseSQL = `
    FROM articles a
    INNER JOIN article_analysis cls ON cls.url = a.link AND cls.analysis_type = 'classification'
    LEFT JOIN article_analysis sum ON sum.url = a.link AND sum.analysis_type = 'summary'
    LEFT JOIN article_analysis sty ON sty.url = a.link AND sty.analysis_type = 'style'
    LEFT JOIN article_html h ON h.url = a.link
    ${whereSQL}`;

    // Count
    const countParams = [...params];
    const countRow = db.prepare(`SELECT COUNT(*) as total ${baseSQL}`).get(...countParams) as { total: number };

    // Data
    const dataParams = [...params, pageSize, offset];
    const rows = db
        .prepare(
            `
    SELECT a.link AS url,
           COALESCE(NULLIF(NULLIF(a.title, ''), '未命名文章'), NULLIF(h.title, ''), a.title) AS title,
           a.fakeid,
           a.create_time,
           COALESCE(json_extract(sum.result, '$.summary'), '') AS summary,
           COALESCE(json_extract(sum.result, '$.keywords'), '[]') AS keywords,
           COALESCE(json_extract(cls.result, '$.category'), '') AS category,
           COALESCE(json_extract(cls.result, '$.tags'), '[]') AS tags,
           COALESCE(json_extract(cls.result, '$.topic'), '') AS topic,
           COALESCE(json_extract(sty.result, '$.style'), '') AS style,
           COALESCE(CAST(json_extract(sty.result, '$.readability') AS INTEGER), 0) AS readability,
           COALESCE(CAST(json_extract(sty.result, '$.quality') AS INTEGER), 0) AS quality
    ${baseSQL}
    ORDER BY a.create_time DESC
    LIMIT ? OFFSET ?
  `
        )
        .all(...dataParams) as AnalysisArticleRow[];

    return { rows, total: countRow.total };
}

/**
 * Get distinct categories with article counts, optionally filtered by fakeid.
 */
export function getDistinctCategories(fakeid?: string): { category: string; count: number }[] {
    const db = getDb();
    const params: any[] = [];
    let fakeidFilter = '';
    if (fakeid) {
        fakeidFilter = 'AND a.fakeid = ?';
        params.push(fakeid);
    }

    return db
        .prepare(
            `
    SELECT json_extract(cls.result, '$.category') AS category,
           COUNT(*) AS count
    FROM article_analysis cls
    INNER JOIN articles a ON a.link = cls.url
    WHERE cls.analysis_type = 'classification'
      AND json_extract(cls.result, '$.category') IS NOT NULL
      ${fakeidFilter}
    GROUP BY category
    ORDER BY count DESC
  `
        )
        .all(...params) as { category: string; count: number }[];
}

/**
 * Get distinct tags with article counts, optionally filtered by fakeid.
 */
export function getDistinctTags(fakeid?: string, limit = 50): { tag: string; count: number }[] {
    const db = getDb();
    const params: any[] = [];
    let fakeidFilter = '';
    if (fakeid) {
        fakeidFilter = 'AND a.fakeid = ?';
        params.push(fakeid);
    }
    params.push(limit);

    return db
        .prepare(
            `
    SELECT j.value AS tag,
           COUNT(*) AS count
    FROM article_analysis cls
    INNER JOIN articles a ON a.link = cls.url,
         json_each(json_extract(cls.result, '$.tags')) j
    WHERE cls.analysis_type = 'classification'
      ${fakeidFilter}
    GROUP BY j.value
    ORDER BY count DESC
    LIMIT ?
  `
        )
        .all(...params) as { tag: string; count: number }[];
}
