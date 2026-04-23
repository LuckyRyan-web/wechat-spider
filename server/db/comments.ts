import type { CommentResponse, ReplyResponse } from '~/types/comment';
import { getDb } from './index.ts';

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
    data_json: string;
    updated_at: number;
}

interface ArticleCommentReplyCacheSqlRow {
    url: string;
    content_id: string;
    fakeid: string;
    title: string;
    data_json: string;
    updated_at: number;
}

function parseJson<T>(value: string, fallback: T): T {
    try {
        return JSON.parse(value) as T;
    } catch {
        return fallback;
    }
}

export function upsertArticleComments(row: Omit<ArticleCommentCacheRow, 'updated_at'> & { updated_at?: number }) {
    const db = getDb();
    db.prepare(
        `INSERT INTO article_comments (url, fakeid, title, data_json, updated_at)
     VALUES (@url, @fakeid, @title, @data_json, @updated_at)
     ON CONFLICT(url) DO UPDATE SET
       fakeid = excluded.fakeid,
       title = excluded.title,
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
    ).run({
        url: row.url,
        fakeid: row.fakeid,
        title: row.title,
        data_json: JSON.stringify(row.data ?? []),
        updated_at: row.updated_at || Math.floor(Date.now() / 1000),
    });
}

export function getArticleComments(url: string): ArticleCommentCacheRow | undefined {
    const db = getDb();
    const row = db.prepare('SELECT * FROM article_comments WHERE url = ?').get(url) as
        | ArticleCommentCacheSqlRow
        | undefined;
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

export function upsertArticleCommentReply(
    row: Omit<ArticleCommentReplyCacheRow, 'updated_at'> & { updated_at?: number }
) {
    const db = getDb();
    db.prepare(
        `INSERT INTO article_comment_replies (url, content_id, fakeid, title, data_json, updated_at)
     VALUES (@url, @content_id, @fakeid, @title, @data_json, @updated_at)
     ON CONFLICT(url, content_id) DO UPDATE SET
       fakeid = excluded.fakeid,
       title = excluded.title,
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`
    ).run({
        url: row.url,
        content_id: row.content_id,
        fakeid: row.fakeid,
        title: row.title,
        data_json: JSON.stringify(row.data ?? {}),
        updated_at: row.updated_at || Math.floor(Date.now() / 1000),
    });
}

export function getArticleCommentReplies(url: string): ArticleCommentReplyCacheRow[] {
    const db = getDb();
    const rows = db
        .prepare('SELECT * FROM article_comment_replies WHERE url = ? ORDER BY updated_at DESC')
        .all(url) as ArticleCommentReplyCacheSqlRow[];

    return rows.map(row => ({
        url: row.url,
        content_id: row.content_id,
        fakeid: row.fakeid,
        title: row.title,
        data: parseJson<ReplyResponse>(row.data_json, {} as ReplyResponse),
        updated_at: row.updated_at,
    }));
}

export function deleteArticleCommentCache(url: string) {
    const db = getDb();
    db.prepare('DELETE FROM article_comments WHERE url = ?').run(url);
    db.prepare('DELETE FROM article_comment_replies WHERE url = ?').run(url);
}
