import { resolve } from 'node:path';
import Database from 'better-sqlite3';
import { closeDb, execute, runPostgresMigrations } from '../server/db/postgres';
import { normalizeJsonValue, sqliteBooleanToPostgres } from './sqlite-to-postgres-utils';

type SqliteRow = Record<string, any>;

interface TableMigration {
    table: string;
    readSql: string;
    write: (row: SqliteRow) => Promise<void>;
}

function sqlitePath(): string {
    return resolve(process.env.NITRO_DB_PATH || '.data/db.sqlite');
}

function jsonb(value: unknown): string {
    return JSON.stringify(normalizeJsonValue(value));
}

async function migrateTable(db: Database.Database, migration: TableMigration): Promise<number> {
    const rows = db.prepare(migration.readSql).all() as SqliteRow[];
    let count = 0;

    for (const row of rows) {
        await migration.write(row);
        count++;
    }

    console.log(`[migrate] ${migration.table}: ${count}`);
    return count;
}

async function resetIdentitySequences(): Promise<void> {
    await execute(
        `SELECT setval(pg_get_serial_sequence('task_runs', 'id'), COALESCE((SELECT MAX(id) FROM task_runs), 1), true)`
    );
    await execute(
        `SELECT setval(pg_get_serial_sequence('article_analysis', 'id'), COALESCE((SELECT MAX(id) FROM article_analysis), 1), true)`
    );
}

const migrations: TableMigration[] = [
    {
        table: 'articles',
        readSql: 'SELECT * FROM articles',
        write: row =>
            execute(
                `INSERT INTO articles (id, fakeid, aid, title, link, digest, cover, create_time, update_time, is_deleted, raw_json)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                 ON CONFLICT(id) DO UPDATE SET
                   fakeid = excluded.fakeid,
                   aid = excluded.aid,
                   title = excluded.title,
                   link = excluded.link,
                   digest = excluded.digest,
                   cover = excluded.cover,
                   create_time = excluded.create_time,
                   update_time = excluded.update_time,
                   is_deleted = excluded.is_deleted,
                   raw_json = excluded.raw_json`,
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
                    sqliteBooleanToPostgres(row.is_deleted),
                    jsonb(row.raw_json),
                ]
            ),
    },
    {
        table: 'article_html',
        readSql: 'SELECT * FROM article_html',
        write: row =>
            execute(
                `INSERT INTO article_html (url, fakeid, title, html, fetched_at)
                 VALUES ($1, $2, $3, $4, $5)
                 ON CONFLICT(url) DO UPDATE SET
                   fakeid = excluded.fakeid,
                   title = excluded.title,
                   html = excluded.html,
                   fetched_at = excluded.fetched_at`,
                [row.url, row.fakeid, row.title, row.html, row.fetched_at]
            ),
    },
    {
        table: 'watch_accounts',
        readSql: 'SELECT * FROM watch_accounts',
        write: row =>
            execute(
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
                    row.fakeid,
                    row.nickname,
                    row.round_head_img,
                    sqliteBooleanToPostgres(row.enabled),
                    row.crawl_cron,
                    row.analyze_cron,
                    row.created_at,
                    row.updated_at,
                ]
            ),
    },
    {
        table: 'task_runs',
        readSql: 'SELECT * FROM task_runs',
        write: row =>
            execute(
                `INSERT INTO task_runs (id, fakeid, type, status, started_at, finished_at, result, error)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                 ON CONFLICT(id) DO UPDATE SET
                   fakeid = excluded.fakeid,
                   type = excluded.type,
                   status = excluded.status,
                   started_at = excluded.started_at,
                   finished_at = excluded.finished_at,
                   result = excluded.result,
                   error = excluded.error`,
                [row.id, row.fakeid, row.type, row.status, row.started_at, row.finished_at, row.result, row.error]
            ),
    },
    {
        table: 'article_analysis',
        readSql: 'SELECT * FROM article_analysis',
        write: row =>
            execute(
                `INSERT INTO article_analysis (id, url, analysis_type, result, model, provider, tokens_used, created_at)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                 ON CONFLICT(url, analysis_type) DO UPDATE SET
                   result = excluded.result,
                   model = excluded.model,
                   provider = excluded.provider,
                   tokens_used = excluded.tokens_used,
                   created_at = excluded.created_at`,
                [
                    row.id,
                    row.url,
                    row.analysis_type,
                    jsonb(row.result),
                    row.model,
                    row.provider,
                    row.tokens_used,
                    row.created_at,
                ]
            ),
    },
    {
        table: 'article_comments',
        readSql: 'SELECT * FROM article_comments',
        write: row =>
            execute(
                `INSERT INTO article_comments (url, fakeid, title, data_json, updated_at)
                 VALUES ($1, $2, $3, $4, $5)
                 ON CONFLICT(url) DO UPDATE SET
                   fakeid = excluded.fakeid,
                   title = excluded.title,
                   data_json = excluded.data_json,
                   updated_at = excluded.updated_at`,
                [row.url, row.fakeid, row.title, jsonb(row.data_json), row.updated_at]
            ),
    },
    {
        table: 'article_comment_replies',
        readSql: 'SELECT * FROM article_comment_replies',
        write: row =>
            execute(
                `INSERT INTO article_comment_replies (url, content_id, fakeid, title, data_json, updated_at)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 ON CONFLICT(url, content_id) DO UPDATE SET
                   fakeid = excluded.fakeid,
                   title = excluded.title,
                   data_json = excluded.data_json,
                   updated_at = excluded.updated_at`,
                [row.url, row.content_id, row.fakeid, row.title, jsonb(row.data_json), row.updated_at]
            ),
    },
    {
        table: 'app_settings',
        readSql: 'SELECT * FROM app_settings',
        write: row =>
            execute(
                `INSERT INTO app_settings (key, value, updated_at)
                 VALUES ($1, $2, $3)
                 ON CONFLICT(key) DO UPDATE SET
                   value = excluded.value,
                   updated_at = excluded.updated_at`,
                [row.key, row.value, row.updated_at]
            ),
    },
    {
        table: 'article_candidates',
        readSql: 'SELECT * FROM article_candidates',
        write: row =>
            execute(
                `INSERT INTO article_candidates (id, fakeid, aid, title, link, digest, cover, create_time, update_time, source, raw_json, fetched_at)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                 ON CONFLICT(id) DO UPDATE SET
                   fakeid = excluded.fakeid,
                   aid = excluded.aid,
                   title = excluded.title,
                   link = excluded.link,
                   digest = excluded.digest,
                   cover = excluded.cover,
                   create_time = excluded.create_time,
                   update_time = excluded.update_time,
                   source = excluded.source,
                   raw_json = excluded.raw_json,
                   fetched_at = excluded.fetched_at`,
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
                    row.source,
                    jsonb(row.raw_json),
                    row.fetched_at,
                ]
            ),
    },
];

async function main(): Promise<void> {
    const dbPath = sqlitePath();
    const sqlite = new Database(dbPath, { readonly: true });
    const summary: Record<string, number> = {};

    try {
        await runPostgresMigrations();
        console.log(`[migrate] source sqlite: ${dbPath}`);

        for (const migration of migrations) {
            try {
                summary[migration.table] = await migrateTable(sqlite, migration);
            } catch (error) {
                throw new Error(
                    `[migrate] ${migration.table} failed: ${error instanceof Error ? error.message : String(error)}`
                );
            }
        }

        await resetIdentitySequences();
        console.log('[migrate] done', summary);
    } finally {
        sqlite.close();
        await closeDb();
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
