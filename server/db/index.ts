import { resolve } from 'node:path';
import Database, { type Database as DatabaseType } from 'better-sqlite3';
import { migrations } from './migrations.ts';

let db: DatabaseType | null = null;

/**
 * Get or create the SQLite database connection.
 * On first call, opens the database and runs pending migrations.
 */
export function getDb(): DatabaseType {
    if (db) {
        return db;
    }

    const runtimeConfig = useRuntimeConfig();
    const dbPath = resolve(runtimeConfig.dbPath || '.data/db.sqlite');

    db = new Database(dbPath);

    // Enable WAL mode for better concurrent read performance
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');

    runMigrations(db);

    console.log(`[db] SQLite initialized at ${dbPath}`);
    return db;
}

function runMigrations(db: DatabaseType): void {
    // Ensure _migrations table exists (needed for first-ever run)
    db.exec(`CREATE TABLE IF NOT EXISTS _migrations (
    version INTEGER PRIMARY KEY,
    description TEXT,
    applied_at INTEGER NOT NULL
  )`);

    const applied = new Set(
        db
            .prepare('SELECT version FROM _migrations')
            .all()
            .map((row: any) => row.version)
    );

    for (const migration of migrations) {
        if (applied.has(migration.version)) {
            continue;
        }

        const run = db.transaction(() => {
            for (const sql of migration.sql) {
                db!.exec(sql);
            }
            db!
                .prepare('INSERT INTO _migrations (version, description, applied_at) VALUES (?, ?, ?)')
                .run(migration.version, migration.description, Math.floor(Date.now() / 1000));
        });

        run();
        console.log(`[db] Applied migration v${migration.version}: ${migration.description}`);
    }
}

/**
 * Close the database connection. Used for graceful shutdown.
 */
export function closeDb(): void {
    if (db) {
        db.close();
        db = null;
        console.log('[db] Database connection closed');
    }
}
