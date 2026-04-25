import type { CandidateArticleSourceType } from '#shared/utils/candidate-sources';
import { execute, query, queryOne, transaction } from './postgres';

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
    candidate_count: string;
    latest_create_time: number;
    latest_raw_json: string;
}

function parseJson(rawJson?: string | null): Record<string, unknown> {
    if (!rawJson) {
        return {};
    }
    try {
        return JSON.parse(rawJson) as Record<string, unknown>;
    } catch {
        return {};
    }
}

function parseCandidateRawJson(rawJson?: string | null): { accountName: string; roundHeadImg: string } {
    const raw = parseJson(rawJson);
    return {
        accountName: typeof raw.accountName === 'string' ? raw.accountName : '',
        roundHeadImg: typeof raw.round_head_img === 'string' ? raw.round_head_img : '',
    };
}

const CANDIDATE_SELECT = `id,
    fakeid,
    aid,
    title,
    link,
    digest,
    cover,
    create_time,
    update_time,
    source,
    raw_json::text AS raw_json,
    fetched_at`;

export async function upsertCandidate(candidate: CandidateRow): Promise<boolean> {
    const existingArticle = await queryOne('SELECT 1 FROM articles WHERE id = $1 OR link = $2 LIMIT 1', [
        candidate.id,
        candidate.link,
    ]);
    if (existingArticle) return false;

    await execute(
        `INSERT INTO article_candidates (id, fakeid, aid, title, link, digest, cover, create_time, update_time, source, raw_json, fetched_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           digest = excluded.digest,
           cover = excluded.cover,
           update_time = excluded.update_time,
           raw_json = excluded.raw_json`,
        [
            candidate.id,
            candidate.fakeid,
            candidate.aid,
            candidate.title,
            candidate.link,
            candidate.digest,
            candidate.cover,
            candidate.create_time,
            candidate.update_time,
            candidate.source,
            JSON.stringify(parseJson(candidate.raw_json)),
            candidate.fetched_at,
        ]
    );
    return true;
}

export async function upsertCandidates(candidates: CandidateRow[]): Promise<number> {
    let newCount = 0;
    for (const candidate of candidates) {
        if (await upsertCandidate(candidate)) {
            newCount++;
        }
    }
    return newCount;
}

export async function getCandidates(fakeid?: string, limit = 50, offset = 0): Promise<CandidateRow[]> {
    if (fakeid) {
        return query<CandidateRow>(
            `SELECT ${CANDIDATE_SELECT} FROM article_candidates WHERE fakeid = $1 ORDER BY create_time DESC LIMIT $2 OFFSET $3`,
            [fakeid, limit, offset]
        );
    }
    return query<CandidateRow>(
        `SELECT ${CANDIDATE_SELECT} FROM article_candidates ORDER BY create_time DESC LIMIT $1 OFFSET $2`,
        [limit, offset]
    );
}

export async function getCandidateCount(fakeid?: string): Promise<number> {
    const row = fakeid
        ? await queryOne<{ count: string }>('SELECT COUNT(*) as count FROM article_candidates WHERE fakeid = $1', [
              fakeid,
          ])
        : await queryOne<{ count: string }>('SELECT COUNT(*) as count FROM article_candidates');
    return Number(row?.count ?? 0);
}

export async function getCandidateAccountSummaries(): Promise<CandidateAccountSummary[]> {
    const rows = await query<CandidateAccountSummarySqlRow>(`
        SELECT
            grouped.fakeid,
            COALESCE(w.nickname, '') as watch_nickname,
            COALESCE(w.round_head_img, '') as watch_round_head_img,
            grouped.candidate_count,
            grouped.latest_create_time,
            COALESCE(latest.raw_json::text, '') as latest_raw_json
        FROM (
            SELECT fakeid, COUNT(*) as candidate_count, MAX(create_time) as latest_create_time
            FROM article_candidates
            GROUP BY fakeid
        ) grouped
        LEFT JOIN LATERAL (
            SELECT raw_json
            FROM article_candidates
            WHERE fakeid = grouped.fakeid
            ORDER BY create_time DESC, fetched_at DESC
            LIMIT 1
        ) latest ON true
        LEFT JOIN watch_accounts w ON grouped.fakeid = w.fakeid
        ORDER BY grouped.candidate_count DESC
    `);

    return rows.map(row => {
        const fallback = parseCandidateRawJson(row.latest_raw_json);
        return {
            fakeid: row.fakeid,
            nickname: row.watch_nickname || fallback.accountName || row.fakeid,
            round_head_img: row.watch_round_head_img || fallback.roundHeadImg,
            candidate_count: Number(row.candidate_count),
            latest_create_time: row.latest_create_time,
        };
    });
}

export async function getCandidatesByIds(ids: string[]): Promise<CandidateRow[]> {
    if (ids.length === 0) {
        return [];
    }
    return query<CandidateRow>(`SELECT ${CANDIDATE_SELECT} FROM article_candidates WHERE id = ANY($1)`, [ids]);
}

export async function deleteCandidates(ids: string[]): Promise<number> {
    if (ids.length === 0) {
        return 0;
    }
    return execute('DELETE FROM article_candidates WHERE id = ANY($1)', [ids]);
}

export async function deleteCandidatesByFakeid(fakeid: string): Promise<number> {
    return execute('DELETE FROM article_candidates WHERE fakeid = $1', [fakeid]);
}

export async function collectCandidatesToArticles(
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
): Promise<{ candidates: CandidateRow[]; newCount: number }> {
    if (ids.length === 0) {
        return { candidates: [], newCount: 0 };
    }

    let candidates: CandidateRow[] = [];
    let newCount = 0;

    await transaction(async client => {
        const result = await client.query(`SELECT ${CANDIDATE_SELECT} FROM article_candidates WHERE id = ANY($1)`, [
            ids,
        ]);
        candidates = result.rows as CandidateRow[];
        if (candidates.length === 0) return;

        const articleRows = toArticleRows(candidates);
        for (const row of articleRows) {
            const inserted = await client.query(
                `INSERT INTO articles (id, fakeid, aid, title, link, digest, cover, create_time, update_time, is_deleted, raw_json)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                 ON CONFLICT(id) DO UPDATE SET
                   title = excluded.title,
                   digest = excluded.digest,
                   cover = excluded.cover,
                   update_time = excluded.update_time,
                   raw_json = excluded.raw_json
                 RETURNING xmax = 0 AS inserted`,
                [
                    row.id,
                    row.fakeid,
                    row.aid,
                    row.title,
                    row.link,
                    row.digest,
                    row.cover,
                    row.create_time,
                    row.update_time,
                    row.is_deleted === 1,
                    JSON.stringify(parseJson(row.raw_json)),
                ]
            );
            if ((inserted.rows[0] as { inserted?: boolean } | undefined)?.inserted) newCount++;
        }

        await client.query('DELETE FROM article_candidates WHERE id = ANY($1)', [ids]);
    });

    return { candidates, newCount };
}

export async function getLatestCandidateTime(fakeid: string): Promise<number> {
    const row = await queryOne<{ latest: number | null }>(
        'SELECT MAX(create_time) as latest FROM article_candidates WHERE fakeid = $1',
        [fakeid]
    );
    return row?.latest || 0;
}
