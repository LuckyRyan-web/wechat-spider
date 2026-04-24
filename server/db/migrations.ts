export interface Migration {
    version: number;
    description: string;
    sql: string[];
}

export const migrations: Migration[] = [
    {
        version: 1,
        description: 'Initial schema: articles, article_html, watch_accounts, task_runs, article_analysis',
        sql: [
            `CREATE TABLE IF NOT EXISTS articles (
        id TEXT PRIMARY KEY,
        fakeid TEXT NOT NULL,
        aid TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        link TEXT UNIQUE,
        digest TEXT DEFAULT '',
        cover TEXT DEFAULT '',
        create_time INTEGER NOT NULL DEFAULT 0,
        update_time INTEGER NOT NULL DEFAULT 0,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        raw_json TEXT DEFAULT '{}'
      )`,
            `CREATE INDEX IF NOT EXISTS idx_articles_fakeid ON articles(fakeid)`,
            `CREATE INDEX IF NOT EXISTS idx_articles_create_time ON articles(create_time)`,
            `CREATE INDEX IF NOT EXISTS idx_articles_link ON articles(link)`,

            `CREATE TABLE IF NOT EXISTS article_html (
        url TEXT PRIMARY KEY,
        fakeid TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        html TEXT NOT NULL DEFAULT '',
        fetched_at INTEGER NOT NULL DEFAULT 0
      )`,
            `CREATE INDEX IF NOT EXISTS idx_article_html_fakeid ON article_html(fakeid)`,

            `CREATE TABLE IF NOT EXISTS watch_accounts (
        fakeid TEXT PRIMARY KEY,
        nickname TEXT NOT NULL DEFAULT '',
        round_head_img TEXT DEFAULT '',
        enabled INTEGER NOT NULL DEFAULT 1,
        crawl_cron TEXT NOT NULL DEFAULT '0 20 * * *',
        analyze_cron TEXT NOT NULL DEFAULT '0 22 * * *',
        created_at INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL DEFAULT 0
      )`,

            `CREATE TABLE IF NOT EXISTS task_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fakeid TEXT NOT NULL,
        type TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        started_at INTEGER NOT NULL DEFAULT 0,
        finished_at INTEGER,
        result TEXT,
        error TEXT
      )`,
            `CREATE INDEX IF NOT EXISTS idx_task_runs_fakeid ON task_runs(fakeid)`,
            `CREATE INDEX IF NOT EXISTS idx_task_runs_type ON task_runs(type)`,

            `CREATE TABLE IF NOT EXISTS article_analysis (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        url TEXT NOT NULL,
        analysis_type TEXT NOT NULL,
        result TEXT NOT NULL DEFAULT '{}',
        model TEXT NOT NULL DEFAULT '',
        provider TEXT NOT NULL DEFAULT '',
        tokens_used INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL DEFAULT 0,
        UNIQUE(url, analysis_type)
      )`,
            `CREATE INDEX IF NOT EXISTS idx_article_analysis_url ON article_analysis(url)`,

            `CREATE TABLE IF NOT EXISTS _migrations (
        version INTEGER PRIMARY KEY,
        description TEXT,
        applied_at INTEGER NOT NULL
      )`,
        ],
    },
    {
        version: 2,
        description: 'Add article comment cache tables',
        sql: [
            `CREATE TABLE IF NOT EXISTS article_comments (
        url TEXT PRIMARY KEY,
        fakeid TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '[]',
        updated_at INTEGER NOT NULL DEFAULT 0
      )`,
            `CREATE INDEX IF NOT EXISTS idx_article_comments_fakeid ON article_comments(fakeid)`,
            `CREATE TABLE IF NOT EXISTS article_comment_replies (
        url TEXT NOT NULL,
        content_id TEXT NOT NULL,
        fakeid TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        updated_at INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (url, content_id)
      )`,
            `CREATE INDEX IF NOT EXISTS idx_article_comment_replies_url ON article_comment_replies(url)`,
            `CREATE INDEX IF NOT EXISTS idx_article_comment_replies_fakeid ON article_comment_replies(fakeid)`,
        ],
    },
    {
        version: 3,
        description: 'Add persisted application settings',
        sql: [
            `CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL DEFAULT '',
        updated_at INTEGER NOT NULL DEFAULT 0
      )`,
        ],
    },
    {
        version: 4,
        description: 'Add article_candidates table for curation workflow',
        sql: [
            `CREATE TABLE IF NOT EXISTS article_candidates (
            id TEXT PRIMARY KEY,
            fakeid TEXT NOT NULL,
            aid TEXT NOT NULL,
            title TEXT NOT NULL DEFAULT '',
            link TEXT NOT NULL DEFAULT '',
            digest TEXT DEFAULT '',
            cover TEXT DEFAULT '',
            create_time INTEGER DEFAULT 0,
            update_time INTEGER DEFAULT 0,
            source TEXT NOT NULL DEFAULT 'watch',
            raw_json TEXT DEFAULT '{}',
            fetched_at INTEGER NOT NULL DEFAULT 0
        )`,
            `CREATE INDEX IF NOT EXISTS idx_candidates_fakeid ON article_candidates(fakeid)`,
            `CREATE INDEX IF NOT EXISTS idx_candidates_link ON article_candidates(link)`,
            `CREATE INDEX IF NOT EXISTS idx_candidates_create_time ON article_candidates(create_time)`,
        ],
    },
];
