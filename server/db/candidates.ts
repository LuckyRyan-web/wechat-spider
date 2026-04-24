import type { CandidateArticleSourceType } from '#shared/utils/candidate-sources';
import { getDb } from './index.ts';

export interface CandidateRow {
    id: string;
    fakeid: string;
    aid: string;
    title: string;
    link: string;
    digest: string;
    cover: string;
    create_time: number;
    update_time: number;
    source: CandidateArticleSourceType;
    raw_json: string;
    fetched_at: number;
}

export interface CandidateAccountSummary {
    fakeid: string;
    nickname: string;
    round_head_img: string;
    candidate_count: number;
    latest_create_time: number;
}

interface CandidateAccountSummarySqlRow {
    fakeid: string;
    watch_nickname: string;
    watch_round_head_img: string;
    candidate_count: number;
    latest_create_time: number;
    latest_raw_json: string;
}

function parseCandidateRawJson(rawJson?: string | null): { accountName: string; roundHeadImg: string } {
    if (!rawJson) {
        return { accountName: '', roundHeadImg: '' };
    }

    try {
        const raw = JSON.parse(rawJson) as { accountName?: unknown; round_head_img?: unknown };
        return {
            accountName: typeof raw.accountName === 'string' ? raw.accountName : '',
            roundHeadImg: typeof raw.round_head_img === 'string' ? raw.round_head_img : '',
        };
    } catch {
        return { accountName: '', roundHeadImg: '' };
    }
}

/**
 * Upsert a single candidate. Skips if already in articles table (already collected).
 * Returns true if inserted, false if skipped or updated.
 */
export function upsertCandidate(candidate: CandidateRow): boolean {
    const db = getDb();

    // Skip if already collected into articles
    const existing = db
        .prepare('SELECT 1 FROM articles WHERE id = ? OR link = ? LIMIT 1')
        .get(candidate.id, candidate.link);
    if (existing) return false;

    const stmt = db.prepare(`
        INSERT INTO article_candidates (id, fakeid, aid, title, link, digest, cover, create_time, update_time, source, raw_json, fetched_at)
        VALUES (@id, @fakeid, @aid, @title, @link, @digest, @cover, @create_time, @update_time, @source, @raw_json, @fetched_at)
        ON CONFLICT(id) DO UPDATE SET
            title = excluded.title,
            digest = excluded.digest,
            cover = excluded.cover,
            update_time = excluded.update_time,
            raw_json = excluded.raw_json
    `);
    stmt.run(candidate);
    return true;
}

/**
 * Batch upsert candidates. Returns count of newly inserted candidates.
 */
export function upsertCandidates(candidates: CandidateRow[]): number {
    const db = getDb();
    let newCount = 0;
    const run = db.transaction(() => {
        for (const candidate of candidates) {
            if (upsertCandidate(candidate)) {
                newCount++;
            }
        }
    });
    run();
    return newCount;
}

/**
 * Get candidates with optional fakeid filter and pagination.
 */
export function getCandidates(fakeid?: string, limit = 50, offset = 0): CandidateRow[] {
    const db = getDb();
    if (fakeid) {
        return db
            .prepare('SELECT * FROM article_candidates WHERE fakeid = ? ORDER BY create_time DESC LIMIT ? OFFSET ?')
            .all(fakeid, limit, offset) as CandidateRow[];
    }
    return db
        .prepare('SELECT * FROM article_candidates ORDER BY create_time DESC LIMIT ? OFFSET ?')
        .all(limit, offset) as CandidateRow[];
}

/**
 * Count candidates with optional fakeid filter.
 */
export function getCandidateCount(fakeid?: string): number {
    const db = getDb();
    if (fakeid) {
        return (db.prepare('SELECT COUNT(*) as count FROM article_candidates WHERE fakeid = ?').get(fakeid) as any)
            .count;
    }
    return (db.prepare('SELECT COUNT(*) as count FROM article_candidates').get() as any).count;
}

/**
 * Get candidate account summaries with counts.
 */
export function getCandidateAccountSummaries(): CandidateAccountSummary[] {
    const db = getDb();
    const rows = db
        .prepare(`
        SELECT
            grouped.fakeid,
            COALESCE(w.nickname, '') as watch_nickname,
            COALESCE(w.round_head_img, '') as watch_round_head_img,
            grouped.candidate_count,
            grouped.latest_create_time,
            COALESCE(latest.raw_json, '') as latest_raw_json
        FROM (
            SELECT fakeid, COUNT(*) as candidate_count, MAX(create_time) as latest_create_time
            FROM article_candidates
            GROUP BY fakeid
        ) grouped
        LEFT JOIN article_candidates latest ON latest.id = (
            SELECT id
            FROM article_candidates
            WHERE fakeid = grouped.fakeid
            ORDER BY create_time DESC, fetched_at DESC
            LIMIT 1
        )
        LEFT JOIN watch_accounts w ON grouped.fakeid = w.fakeid
        ORDER BY grouped.candidate_count DESC
    `)
        .all() as CandidateAccountSummarySqlRow[];

    return rows.map(row => {
        const fallback = parseCandidateRawJson(row.latest_raw_json);
        return {
            fakeid: row.fakeid,
            nickname: row.watch_nickname || fallback.accountName || row.fakeid,
            round_head_img: row.watch_round_head_img || fallback.roundHeadImg,
            candidate_count: row.candidate_count,
            latest_create_time: row.latest_create_time,
        };
    });
}

/**
 * Get candidates by IDs for collecting.
 */
export function getCandidatesByIds(ids: string[]): CandidateRow[] {
    const db = getDb();
    const placeholders = ids.map(() => '?').join(',');
    return db.prepare(`SELECT * FROM article_candidates WHERE id IN (${placeholders})`).all(...ids) as CandidateRow[];
}

/**
 * Delete candidates by IDs (dismiss or after collecting).
 */
export function deleteCandidates(ids: string[]): number {
    const db = getDb();
    const placeholders = ids.map(() => '?').join(',');
    const result = db.prepare(`DELETE FROM article_candidates WHERE id IN (${placeholders})`).run(...ids);
    return result.changes;
}

export function deleteCandidatesByFakeid(fakeid: string): number {
    const db = getDb();
    const result = db.prepare('DELETE FROM article_candidates WHERE fakeid = ?').run(fakeid);
    return result.changes;
}

/**
 * Atomically move candidates to articles table and delete from candidates.
 * Returns the number of new articles inserted.
 */
export function collectCandidatesToArticles(
    ids: string[],
    toArticleRows: (candidates: CandidateRow[]) => {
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
    }[]
): { candidates: CandidateRow[]; newCount: number } {
    const db = getDb();
    let candidates: CandidateRow[] = [];
    let newCount = 0;

    const run = db.transaction(() => {
        const placeholders = ids.map(() => '?').join(',');
        candidates = db
            .prepare(`SELECT * FROM article_candidates WHERE id IN (${placeholders})`)
            .all(...ids) as CandidateRow[];
        if (candidates.length === 0) return;

        const articleRows = toArticleRows(candidates);
        const upsertStmt = db.prepare(`
            INSERT INTO articles (id, fakeid, aid, title, link, digest, cover, create_time, update_time, is_deleted, raw_json)
            VALUES (@id, @fakeid, @aid, @title, @link, @digest, @cover, @create_time, @update_time, @is_deleted, @raw_json)
            ON CONFLICT(id) DO UPDATE SET
                title = excluded.title,
                digest = excluded.digest,
                cover = excluded.cover,
                update_time = excluded.update_time,
                raw_json = excluded.raw_json
        `);
        for (const row of articleRows) {
            const result = upsertStmt.run(row);
            if (result.changes > 0) newCount++;
        }

        db.prepare(`DELETE FROM article_candidates WHERE id IN (${placeholders})`).run(...ids);
    });
    run();

    return { candidates, newCount };
}

/**
 * Get the latest article time for a fakeid in candidates table.
 * Used by crawl to determine incremental crawl watermark.
 */
export function getLatestCandidateTime(fakeid: string): number {
    const db = getDb();
    const row = db
        .prepare('SELECT MAX(create_time) as latest FROM article_candidates WHERE fakeid = ?')
        .get(fakeid) as any;
    return row?.latest || 0;
}
