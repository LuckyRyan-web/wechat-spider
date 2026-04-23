import type { CommentResponse, ReplyResponse } from '~/types/comment';

export type AiAnalysisType = 'summary' | 'classification' | 'style';

export interface ServerArticleRow {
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
    has_html: number;
    has_analysis: number;
    raw_json: string;
}

export interface ServerArticleFilters {
    hasHtml?: boolean;
    hasAnalysis?: boolean;
}

export interface ServerArticlesResponse {
    articles: ServerArticleRow[];
    total: number;
    limit: number;
    offset: number;
}

export interface ServerArticleAccountRow {
    fakeid: string;
    nickname: string;
    round_head_img: string;
    article_count: number;
    latest_create_time: number;
    latest_title: string;
    latest_author_name: string;
}

export interface ServerSingleArticleRow extends ServerArticleRow {
    has_html: number;
}

export interface ServerSingleArticlesResponse {
    articles: ServerSingleArticleRow[];
    total: number;
    limit: number;
    offset: number;
}

export interface SaveServerArticlesResponse {
    success: boolean;
    new_count: number;
    total_received: number;
}

export interface ServerArticleHtmlRow {
    url: string;
    fakeid: string;
    title: string;
    html: string;
    fetched_at: number;
}

export interface ServerArticleCommentsRow {
    url: string;
    fakeid: string;
    title: string;
    data: CommentResponse[];
    updated_at: number;
}

export interface ServerArticleCommentReplyRow {
    url: string;
    content_id: string;
    fakeid: string;
    title: string;
    data: ReplyResponse;
    updated_at: number;
}

export type ServerArticleHtmlFetchStatus = 'Success' | 'Deleted' | 'Exception' | 'Error';

export interface ServerArticleHtmlFetchResponse {
    success: boolean;
    status: ServerArticleHtmlFetchStatus;
    comment_id: string | null;
}

export interface SaveServerArticleHtmlOptions {
    fakeid?: string;
    title?: string;
    fetchedAt?: number;
}

export interface AiAnalysisResult {
    type: AiAnalysisType;
    result: Record<string, unknown>;
    model?: string;
    provider?: string;
    tokensUsed: number;
    createdAt?: number;
    skipped?: boolean;
}

interface FetchAiAnalysisRow {
    id?: number;
    url: string;
    analysis_type: AiAnalysisType;
    result: Record<string, unknown>;
    model: string;
    provider: string;
    tokens_used: number;
    created_at: number;
}

interface TriggerAiAnalysisRow {
    type: AiAnalysisType;
    result: Record<string, unknown>;
    tokensUsed: number;
    skipped?: boolean;
}

function normalizeAiAnalysisResult(row: FetchAiAnalysisRow | TriggerAiAnalysisRow): AiAnalysisResult {
    if ('analysis_type' in row) {
        return {
            type: row.analysis_type,
            result: row.result,
            model: row.model,
            provider: row.provider,
            tokensUsed: row.tokens_used,
            createdAt: row.created_at,
        };
    }

    return {
        type: row.type,
        result: row.result,
        tokensUsed: row.tokensUsed,
        skipped: row.skipped,
    };
}

function getFallbackFakeid(url: string) {
    try {
        return new URL(url).searchParams.get('__biz') || 'unknown';
    } catch {
        return 'unknown';
    }
}

/**
 * 从服务端 SQLite 读取文章列表
 */
export async function fetchServerArticles(
    fakeid = '',
    limit = 100,
    offset = 0,
    filters: ServerArticleFilters = {}
): Promise<ServerArticlesResponse> {
    return $fetch<ServerArticlesResponse>('/api/articles', {
        query: {
            ...(fakeid ? { fakeid } : {}),
            ...(filters.hasHtml !== undefined ? { has_html: Number(filters.hasHtml) } : {}),
            ...(filters.hasAnalysis !== undefined ? { has_analysis: Number(filters.hasAnalysis) } : {}),
            limit,
            offset,
        },
    });
}

/**
 * 从服务端 SQLite 按文章链接读取单条文章
 */
export async function fetchServerArticle(url: string): Promise<ServerSingleArticleRow> {
    return $fetch<ServerSingleArticleRow>('/api/articles/item', {
        query: {
            url,
        },
    });
}

/**
 * 从服务端 SQLite 读取已爬取文章对应的公众号列表
 */
export async function fetchServerArticleAccounts(): Promise<{ accounts: ServerArticleAccountRow[] }> {
    return $fetch<{ accounts: ServerArticleAccountRow[] }>('/api/articles/accounts');
}

/**
 * 从服务端 SQLite 读取单篇文章列表
 */
export async function fetchSingleServerArticles(limit = 100, offset = 0): Promise<ServerSingleArticlesResponse> {
    return $fetch<ServerSingleArticlesResponse>('/api/articles/single', {
        query: {
            limit,
            offset,
        },
    });
}

/**
 * 将文章列表批量写入服务端 SQLite
 */
export async function saveServerArticles(articles: ServerArticleRow[]): Promise<SaveServerArticlesResponse> {
    return $fetch<SaveServerArticlesResponse>('/api/articles', {
        method: 'POST',
        body: {
            articles,
        },
    });
}

/**
 * 从服务端 SQLite 删除单篇文章
 */
export async function deleteServerArticle(link: string): Promise<{ success: boolean; deleted_count: number }> {
    return $fetch<{ success: boolean; deleted_count: number }>('/api/articles', {
        method: 'DELETE',
        query: {
            link,
        },
    });
}

/**
 * 从服务端 SQLite 删除某个公众号的全部文章及其关联缓存
 */
export async function deleteServerArticlesByFakeid(
    fakeid: string
): Promise<{ success: boolean; deleted_count: number }> {
    return $fetch<{ success: boolean; deleted_count: number }>('/api/articles', {
        method: 'DELETE',
        query: {
            fakeid,
        },
    });
}

/**
 * 从服务端 SQLite 批量删除文章及其关联缓存
 */
export async function deleteServerArticles(links: string[]): Promise<{ success: boolean; deleted_count: number }> {
    return $fetch<{ success: boolean; deleted_count: number }>('/api/articles/batch-delete', {
        method: 'POST',
        body: {
            links,
        },
    });
}

/**
 * 从服务端 SQLite 读取文章 HTML
 */
export async function fetchServerArticleHtml(url: string): Promise<ServerArticleHtmlRow> {
    return $fetch<ServerArticleHtmlRow>('/api/articles/html', {
        query: {
            url,
        },
    });
}

/**
 * 将文章 HTML 写入服务端 SQLite
 */
export async function saveServerArticleHtml(
    url: string,
    html: string,
    options: SaveServerArticleHtmlOptions = {}
): Promise<{ success: boolean }> {
    return $fetch<{ success: boolean }>('/api/articles/html', {
        method: 'POST',
        body: {
            url,
            html,
            fakeid: options.fakeid || getFallbackFakeid(url),
            title: options.title || '',
            fetched_at: options.fetchedAt || Math.floor(Date.now() / 1000),
        },
    });
}

/**
 * 由服务端 Node 直接抓取文章 HTML 并写入 SQLite
 */
export async function fetchAndSaveServerArticleHtml(
    article: Pick<ServerArticleRow, 'link' | 'fakeid' | 'title'>
): Promise<ServerArticleHtmlFetchResponse> {
    return $fetch<ServerArticleHtmlFetchResponse>('/api/articles/html/fetch', {
        method: 'POST',
        body: {
            url: article.link,
            fakeid: article.fakeid,
            title: article.title,
        },
    });
}

/**
 * 从服务端 SQLite 删除文章 HTML
 */
export async function deleteServerArticleHtml(url: string): Promise<{ success: boolean }> {
    return $fetch<{ success: boolean }>('/api/articles/html', {
        method: 'DELETE',
        query: {
            url,
        },
    });
}

/**
 * 从服务端 SQLite 读取文章评论缓存
 */
export async function fetchServerArticleComments(url: string): Promise<ServerArticleCommentsRow> {
    return $fetch<ServerArticleCommentsRow>('/api/articles/comments', {
        query: { url },
    });
}

/**
 * 将文章评论缓存写入服务端 SQLite
 */
export async function saveServerArticleComments(
    row: Pick<ServerArticleCommentsRow, 'url' | 'fakeid' | 'title' | 'data'> & { updated_at?: number }
): Promise<{ success: boolean }> {
    return $fetch<{ success: boolean }>('/api/articles/comments', {
        method: 'POST',
        body: row,
    });
}

/**
 * 从服务端 SQLite 读取文章评论回复缓存
 */
export async function fetchServerArticleCommentReplies(
    url: string
): Promise<{ replies: ServerArticleCommentReplyRow[] }> {
    return $fetch<{ replies: ServerArticleCommentReplyRow[] }>('/api/articles/comment-replies', {
        query: { url },
    });
}

/**
 * 将文章评论回复缓存写入服务端 SQLite
 */
export async function saveServerArticleCommentReply(
    row: Pick<ServerArticleCommentReplyRow, 'url' | 'content_id' | 'fakeid' | 'title' | 'data'> & {
        updated_at?: number;
    }
): Promise<{ success: boolean }> {
    return $fetch<{ success: boolean }>('/api/articles/comment-replies', {
        method: 'POST',
        body: row,
    });
}

/**
 * 获取文章 AI 分析结果
 */
export async function fetchAiAnalysisResult(url: string): Promise<AiAnalysisResult[]> {
    const response = await $fetch<{ results: FetchAiAnalysisRow[] }>('/api/ai/result', {
        query: {
            url,
        },
    });

    return response.results.map(item => normalizeAiAnalysisResult(item));
}

/**
 * 触发服务端 AI 分析
 */
export async function triggerAiAnalysis(url: string, force = false): Promise<AiAnalysisResult[]> {
    const response = await $fetch<{ success: boolean; results: TriggerAiAnalysisRow[] }>('/api/ai/analyze', {
        method: 'POST',
        body: { url, force },
    });

    return response.results.map(item => normalizeAiAnalysisResult(item));
}

// ── Analysis filtering ──────────────────────────────────────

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

export interface AnalysisArticle {
    url: string;
    title: string;
    fakeid: string;
    create_time: number;
    summary: string;
    keywords: string[];
    category: string;
    tags: string[];
    topic: string;
    style: string;
    readability: number;
    quality: number;
}

export interface AnalysisArticlesResponse {
    rows: AnalysisArticle[];
    total: number;
    page: number;
    pageSize: number;
}

export interface AnalysisFacetsResponse {
    categories: { category: string; count: number }[];
    tags: { tag: string; count: number }[];
}

/**
 * 获取带分析数据的文章列表（支持筛选）
 */
export async function fetchAnalysisArticles(filters: AnalysisArticleFilters = {}): Promise<AnalysisArticlesResponse> {
    const query: Record<string, string> = {};
    if (filters.fakeid) query.fakeid = filters.fakeid;
    if (filters.category) query.category = filters.category;
    if (filters.tags?.length) query.tags = filters.tags.join(',');
    if (filters.minQuality !== undefined) query.minQuality = String(filters.minQuality);
    if (filters.minReadability !== undefined) query.minReadability = String(filters.minReadability);
    if (filters.keyword) query.keyword = filters.keyword;
    if (filters.page !== undefined) query.page = String(filters.page);
    if (filters.pageSize !== undefined) query.pageSize = String(filters.pageSize);

    return $fetch<AnalysisArticlesResponse>('/api/analysis/articles', { query });
}

/**
 * 获取分析维度（分类、标签及其数量）
 */
export async function fetchAnalysisFacets(fakeid?: string): Promise<AnalysisFacetsResponse> {
    return $fetch<AnalysisFacetsResponse>('/api/analysis/facets', {
        query: fakeid ? { fakeid } : {},
    });
}
