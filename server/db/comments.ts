import type { CommentResponse, ReplyResponse } from '~/types/comment';
import { execute, query, queryOne } from './postgres';

export interface ArticleCommentCacheRow {
    url: string;
    fakeid: string;
    title: string;
    data: CommentResponse[];
    updated_at: number;
}

export interface ArticleCommentReplyCacheRow {
    url: string;
    content_id: string;
    fakeid: string;
    title: string;
    data: ReplyResponse;
    updated_at: number;
}

interface ArticleCommentCacheSqlRow {
    url: string;
    fakeid: string;
    title: string;
    data_json: CommentResponse[] | string;
    updated_at: number;
}

interface ArticleCommentReplyCacheSqlRow {
    url: string;
    content_id: string;
    fakeid: string;
    title: string;
    data_json: ReplyResponse | string;
    updated_at: number;
}

function parseJson<T>(value: T | string, fallback: T): T {
    if (typeof value !== 'string') {
        return value;
    }
    try {
        return JSON.parse(value) as T;
    } catch {
        return fallback;
    }
}

export async function upsertArticleComments(
    row: Omit<ArticleCommentCacheRow, 'updated_at'> & { updated_at?: number }
): Promise<void> {
    await execute(
        `INSERT INTO article_comments (url, fakeid, title, data_json, updated_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT(url) DO UPDATE SET
           fakeid = excluded.fakeid,
           title = excluded.title,
           data_json = excluded.data_json,
           updated_at = excluded.updated_at`,
        [
            row.url,
            row.fakeid,
            row.title,
            JSON.stringify(row.data ?? []),
            row.updated_at || Math.floor(Date.now() / 1000),
        ]
    );
}

export async function getArticleComments(url: string): Promise<ArticleCommentCacheRow | undefined> {
    const row = await queryOne<ArticleCommentCacheSqlRow>('SELECT * FROM article_comments WHERE url = $1', [url]);
    if (!row) {
        return undefined;
    }

    return {
        url: row.url,
        fakeid: row.fakeid,
        title: row.title,
        data: parseJson<CommentResponse[]>(row.data_json, []),
        updated_at: row.updated_at,
    };
}

export async function upsertArticleCommentReply(
    row: Omit<ArticleCommentReplyCacheRow, 'updated_at'> & { updated_at?: number }
): Promise<void> {
    await execute(
        `INSERT INTO article_comment_replies (url, content_id, fakeid, title, data_json, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT(url, content_id) DO UPDATE SET
           fakeid = excluded.fakeid,
           title = excluded.title,
           data_json = excluded.data_json,
           updated_at = excluded.updated_at`,
        [
            row.url,
            row.content_id,
            row.fakeid,
            row.title,
            JSON.stringify(row.data ?? {}),
            row.updated_at || Math.floor(Date.now() / 1000),
        ]
    );
}

export async function getArticleCommentReplies(url: string): Promise<ArticleCommentReplyCacheRow[]> {
    const rows = await query<ArticleCommentReplyCacheSqlRow>(
        'SELECT * FROM article_comment_replies WHERE url = $1 ORDER BY updated_at DESC',
        [url]
    );

    return rows.map(row => ({
        url: row.url,
        content_id: row.content_id,
        fakeid: row.fakeid,
        title: row.title,
        data: parseJson<ReplyResponse>(row.data_json, {} as ReplyResponse),
        updated_at: row.updated_at,
    }));
}

export async function deleteArticleCommentCache(url: string): Promise<void> {
    await execute('DELETE FROM article_comments WHERE url = $1', [url]);
    await execute('DELETE FROM article_comment_replies WHERE url = $1', [url]);
}
