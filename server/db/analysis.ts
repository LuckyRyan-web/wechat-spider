import { execute, query, queryOne } from './postgres';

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

export async function upsertAnalysis(row: Omit<ArticleAnalysisRow, 'id'>): Promise<void> {
    await execute(
        `INSERT INTO article_analysis (url, analysis_type, result, model, provider, tokens_used, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT(url, analysis_type) DO UPDATE SET
           result = excluded.result,
           model = excluded.model,
           provider = excluded.provider,
           tokens_used = excluded.tokens_used,
           created_at = excluded.created_at`,
        [row.url, row.analysis_type, row.result, row.model, row.provider, row.tokens_used, row.created_at]
    );
}

export async function getAnalysisByUrl(url: string): Promise<ArticleAnalysisRow[]> {
    return query<ArticleAnalysisRow>(
        `SELECT id, url, analysis_type, result::text AS result, model, provider, tokens_used, created_at
         FROM article_analysis WHERE url = $1`,
        [url]
    );
}

export async function getAnalysis(url: string, type: string): Promise<ArticleAnalysisRow | undefined> {
    return queryOne<ArticleAnalysisRow>(
        `SELECT id, url, analysis_type, result::text AS result, model, provider, tokens_used, created_at
         FROM article_analysis WHERE url = $1 AND analysis_type = $2`,
        [url, type]
    );
}

export async function getArticlesWithoutAnalysis(
    analysisType: string,
    fakeid?: string,
    limit = 50
): Promise<{ url: string; title: string }[]> {
    const values: unknown[] = [analysisType];
    const fakeidFilter = fakeid ? `AND h.fakeid = $${values.push(fakeid)}` : '';
    values.push(limit);

    return query<{ url: string; title: string }>(
        `SELECT h.url, h.title FROM article_html h
         LEFT JOIN article_analysis a ON h.url = a.url AND a.analysis_type = $1
         WHERE a.id IS NULL ${fakeidFilter}
         ORDER BY h.fetched_at DESC
         LIMIT $${values.length}`,
        values
    );
}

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
    keywords: string;
    category: string;
    tags: string;
    topic: string;
    style: string;
    readability: number;
    quality: number;
}

export async function getArticlesWithAnalysis(filters: AnalysisArticleFilters = {}): Promise<{
    rows: AnalysisArticleRow[];
    total: number;
}> {
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 50;
    const offset = (page - 1) * pageSize;

    const whereClauses: string[] = [];
    const params: unknown[] = [];

    if (filters.fakeid) {
        params.push(filters.fakeid);
        whereClauses.push(`a.fakeid = $${params.length}`);
    }

    if (filters.category) {
        params.push(filters.category);
        whereClauses.push(`cls.result->>'category' = $${params.length}`);
    }

    if (filters.tags && filters.tags.length > 0) {
        const tagConditions = filters.tags.map(tag => {
            params.push(tag);
            return `EXISTS (
                SELECT 1 FROM jsonb_array_elements_text(COALESCE(cls.result->'tags', '[]'::jsonb)) tag(value)
                WHERE tag.value = $${params.length}
            )`;
        });
        whereClauses.push(`(${tagConditions.join(' OR ')})`);
    }

    if (filters.minQuality !== undefined) {
        params.push(filters.minQuality);
        whereClauses.push(`COALESCE((sty.result->>'quality')::int, 0) >= $${params.length}`);
    }

    if (filters.minReadability !== undefined) {
        params.push(filters.minReadability);
        whereClauses.push(`COALESCE((sty.result->>'readability')::int, 0) >= $${params.length}`);
    }

    if (filters.keyword) {
        const kw = `%${filters.keyword}%`;
        params.push(kw);
        const summaryParam = `$${params.length}`;
        params.push(kw);
        const keywordParam = `$${params.length}`;
        whereClauses.push(`(
            sum.result->>'summary' ILIKE ${summaryParam}
            OR EXISTS (
                SELECT 1 FROM jsonb_array_elements_text(COALESCE(sum.result->'keywords', '[]'::jsonb)) keyword(value)
                WHERE keyword.value ILIKE ${keywordParam}
            )
        )`);
    }

    const whereSQL = whereClauses.length ? `WHERE ${whereClauses.join('\n       AND ')}` : '';

    const baseSQL = `
    FROM articles a
    INNER JOIN article_analysis cls ON cls.url = a.link AND cls.analysis_type = 'classification'
    LEFT JOIN article_analysis sum ON sum.url = a.link AND sum.analysis_type = 'summary'
    LEFT JOIN article_analysis sty ON sty.url = a.link AND sty.analysis_type = 'style'
    LEFT JOIN article_html h ON h.url = a.link
    ${whereSQL}`;

    const countRow = await queryOne<{ total: string }>(`SELECT COUNT(*) as total ${baseSQL}`, params);

    const dataParams = [...params, pageSize, offset];
    const rows = await query<AnalysisArticleRow>(
        `
    SELECT a.link AS url,
           COALESCE(NULLIF(NULLIF(a.title, ''), '未命名文章'), NULLIF(h.title, ''), a.title) AS title,
           a.fakeid,
           a.create_time,
           COALESCE(sum.result->>'summary', '') AS summary,
           COALESCE(sum.result->'keywords', '[]'::jsonb)::text AS keywords,
           COALESCE(cls.result->>'category', '') AS category,
           COALESCE(cls.result->'tags', '[]'::jsonb)::text AS tags,
           COALESCE(cls.result->>'topic', '') AS topic,
           COALESCE(sty.result->>'style', '') AS style,
           COALESCE((sty.result->>'readability')::int, 0) AS readability,
           COALESCE((sty.result->>'quality')::int, 0) AS quality
    ${baseSQL}
    ORDER BY a.create_time DESC
    LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
  `,
        dataParams
    );

    return { rows, total: Number(countRow?.total ?? 0) };
}

export async function getDistinctCategories(fakeid?: string): Promise<{ category: string; count: number }[]> {
    const params: unknown[] = [];
    let fakeidFilter = '';
    if (fakeid) {
        params.push(fakeid);
        fakeidFilter = `AND a.fakeid = $${params.length}`;
    }

    const rows = await query<{ category: string; count: string }>(
        `
    SELECT cls.result->>'category' AS category,
           COUNT(*) AS count
    FROM article_analysis cls
    INNER JOIN articles a ON a.link = cls.url
    WHERE cls.analysis_type = 'classification'
      AND cls.result->>'category' IS NOT NULL
      ${fakeidFilter}
    GROUP BY category
    ORDER BY count DESC
  `,
        params
    );

    return rows.map(row => ({ category: row.category, count: Number(row.count) }));
}

export async function getDistinctTags(fakeid?: string, limit = 50): Promise<{ tag: string; count: number }[]> {
    const params: unknown[] = [];
    let fakeidFilter = '';
    if (fakeid) {
        params.push(fakeid);
        fakeidFilter = `AND a.fakeid = $${params.length}`;
    }
    params.push(limit);

    const rows = await query<{ tag: string; count: string }>(
        `
    SELECT tag.value AS tag,
           COUNT(*) AS count
    FROM article_analysis cls
    INNER JOIN articles a ON a.link = cls.url
    CROSS JOIN jsonb_array_elements_text(COALESCE(cls.result->'tags', '[]'::jsonb)) tag(value)
    WHERE cls.analysis_type = 'classification'
      ${fakeidFilter}
    GROUP BY tag.value
    ORDER BY count DESC
    LIMIT $${params.length}
  `,
        params
    );

    return rows.map(row => ({ tag: row.tag, count: Number(row.count) }));
}
