import { Pool, type PoolClient } from 'pg';
import { postgresMigrations } from './postgres-migrations';

let pool: Pool | null = null;

function getRuntimeDatabaseUrl(): string {
    const globalRuntime = globalThis as typeof globalThis & {
        useRuntimeConfig?: () => { databaseUrl?: string };
    };
    const runtimeConfig = globalRuntime.useRuntimeConfig?.();
    return (
        runtimeConfig?.databaseUrl ||
        process.env.DATABASE_URL ||
        'postgres://wechat:wechat@127.0.0.1:5432/wechat_article_exporter'
    );
}

export function getPgPool(): Pool {
    if (pool) {
        return pool;
    }

    pool = new Pool({
        connectionString: getRuntimeDatabaseUrl(),
    });

    return pool;
}

export async function query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await getPgPool().query(sql, params);
    return result.rows as T[];
}

export async function queryOne<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
): Promise<T | undefined> {
    const rows = await query<T>(sql, params);
    return rows[0];
}

export async function execute(sql: string, params: unknown[] = []): Promise<number> {
    const result = await getPgPool().query(sql, params);
    return result.rowCount ?? 0;
}

export async function transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await getPgPool().connect();
    try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

export async function runPostgresMigrations(): Promise<void> {
    await execute(`CREATE TABLE IF NOT EXISTS _migrations (
        version INTEGER PRIMARY KEY,
        description TEXT,
        applied_at BIGINT NOT NULL
    )`);

    const appliedRows = await query<{ version: number }>('SELECT version FROM _migrations');
    const applied = new Set(appliedRows.map(row => Number(row.version)));

    for (const migration of postgresMigrations) {
        if (applied.has(migration.version)) {
            continue;
        }

        await transaction(async client => {
            for (const sql of migration.sql) {
                await client.query(sql);
            }
            await client.query('INSERT INTO _migrations (version, description, applied_at) VALUES ($1, $2, $3)', [
                migration.version,
                migration.description,
                Math.floor(Date.now() / 1000),
            ]);
        });
        console.log(`[db] Applied PostgreSQL migration v${migration.version}: ${migration.description}`);
    }
}

export async function initializeDb(): Promise<void> {
    await runPostgresMigrations();
    console.log('[db] PostgreSQL initialized');
}

export async function closeDb(): Promise<void> {
    if (pool) {
        await pool.end();
        pool = null;
        console.log('[db] PostgreSQL connection pool closed');
    }
}
