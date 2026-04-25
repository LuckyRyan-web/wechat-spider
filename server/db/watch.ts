import { execute, query, queryOne } from './postgres';

export interface WatchAccountRow {
    fakeid: string;
    nickname: string;
    round_head_img: string;
    enabled: number;
    crawl_cron: string;
    analyze_cron: string;
    created_at: number;
    updated_at: number;
}

const WATCH_ACCOUNT_SELECT = `fakeid,
    nickname,
    round_head_img,
    CASE WHEN enabled THEN 1 ELSE 0 END AS enabled,
    crawl_cron,
    analyze_cron,
    created_at,
    updated_at`;

export async function upsertWatchAccount(account: WatchAccountRow): Promise<void> {
    await execute(
        `INSERT INTO watch_accounts (fakeid, nickname, round_head_img, enabled, crawl_cron, analyze_cron, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT(fakeid) DO UPDATE SET
           nickname = excluded.nickname,
           round_head_img = excluded.round_head_img,
           enabled = excluded.enabled,
           crawl_cron = excluded.crawl_cron,
           analyze_cron = excluded.analyze_cron,
           updated_at = excluded.updated_at`,
        [
            account.fakeid,
            account.nickname,
            account.round_head_img,
            account.enabled === 1,
            account.crawl_cron,
            account.analyze_cron,
            account.created_at,
            account.updated_at,
        ]
    );
}

export async function getAllWatchAccounts(): Promise<WatchAccountRow[]> {
    return query<WatchAccountRow>(`SELECT ${WATCH_ACCOUNT_SELECT} FROM watch_accounts ORDER BY created_at DESC`);
}

export async function getEnabledWatchAccounts(): Promise<WatchAccountRow[]> {
    return query<WatchAccountRow>(`SELECT ${WATCH_ACCOUNT_SELECT} FROM watch_accounts WHERE enabled = true`);
}

export async function getWatchAccount(fakeid: string): Promise<WatchAccountRow | undefined> {
    return queryOne<WatchAccountRow>(`SELECT ${WATCH_ACCOUNT_SELECT} FROM watch_accounts WHERE fakeid = $1`, [fakeid]);
}

export async function deleteWatchAccount(fakeid: string): Promise<void> {
    await execute('DELETE FROM watch_accounts WHERE fakeid = $1', [fakeid]);
}

export async function setWatchAccountEnabled(fakeid: string, enabled: boolean): Promise<void> {
    await execute('UPDATE watch_accounts SET enabled = $1, updated_at = $2 WHERE fakeid = $3', [
        enabled,
        Math.floor(Date.now() / 1000),
        fakeid,
    ]);
}
