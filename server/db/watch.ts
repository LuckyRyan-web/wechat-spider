import { getDb } from './index.ts';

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

export function upsertWatchAccount(account: WatchAccountRow): void {
    const db = getDb();
    db.prepare(
        `INSERT INTO watch_accounts (fakeid, nickname, round_head_img, enabled, crawl_cron, analyze_cron, created_at, updated_at)
     VALUES (@fakeid, @nickname, @round_head_img, @enabled, @crawl_cron, @analyze_cron, @created_at, @updated_at)
     ON CONFLICT(fakeid) DO UPDATE SET
       nickname = excluded.nickname,
       round_head_img = excluded.round_head_img,
       enabled = excluded.enabled,
       crawl_cron = excluded.crawl_cron,
       analyze_cron = excluded.analyze_cron,
       updated_at = excluded.updated_at`
    ).run(account);
}

export function getAllWatchAccounts(): WatchAccountRow[] {
    const db = getDb();
    return db.prepare('SELECT * FROM watch_accounts ORDER BY created_at DESC').all() as WatchAccountRow[];
}

export function getEnabledWatchAccounts(): WatchAccountRow[] {
    const db = getDb();
    return db.prepare('SELECT * FROM watch_accounts WHERE enabled = 1').all() as WatchAccountRow[];
}

export function getWatchAccount(fakeid: string): WatchAccountRow | undefined {
    const db = getDb();
    return db.prepare('SELECT * FROM watch_accounts WHERE fakeid = ?').get(fakeid) as WatchAccountRow | undefined;
}

export function deleteWatchAccount(fakeid: string): void {
    const db = getDb();
    db.prepare('DELETE FROM watch_accounts WHERE fakeid = ?').run(fakeid);
}

export function setWatchAccountEnabled(fakeid: string, enabled: boolean): void {
    const db = getDb();
    db.prepare('UPDATE watch_accounts SET enabled = ?, updated_at = ? WHERE fakeid = ?').run(
        enabled ? 1 : 0,
        Math.floor(Date.now() / 1000),
        fakeid
    );
}
