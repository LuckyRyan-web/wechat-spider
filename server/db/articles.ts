import { getDb } from './index';

export interface ArticleRow {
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
}

/**
 * Upsert a single article. Returns true if a new row was inserted.
 */
export function upsertArticle(article: ArticleRow): boolean {
  const db = getDb();
  const info = db
    .prepare(
      `INSERT INTO articles (id, fakeid, aid, title, link, digest, cover, create_time, update_time, is_deleted, raw_json)
       VALUES (@id, @fakeid, @aid, @title, @link, @digest, @cover, @create_time, @update_time, @is_deleted, @raw_json)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         link = excluded.link,
         digest = excluded.digest,
         cover = excluded.cover,
         update_time = excluded.update_time,
         is_deleted = excluded.is_deleted,
         raw_json = excluded.raw_json`,
    )
    .run(article);
  return info.changes > 0;
}

/**
 * Upsert multiple articles in a single transaction.
 * Returns the count of newly inserted articles.
 */
export function upsertArticles(articles: ArticleRow[]): number {
  const db = getDb();
  let newCount = 0;
  const upsert = db.transaction(() => {
    for (const article of articles) {
      const existing = db.prepare('SELECT id FROM articles WHERE id = ?').get(article.id);
      upsertArticle(article);
      if (!existing) {
        newCount++;
      }
    }
  });
  upsert();
  return newCount;
}

/**
 * Get articles for a specific account, ordered by create_time desc.
 */
export function getArticlesByFakeid(fakeid: string, limit = 100, offset = 0): ArticleRow[] {
  const db = getDb();
  return db
    .prepare('SELECT * FROM articles WHERE fakeid = ? ORDER BY create_time DESC LIMIT ? OFFSET ?')
    .all(fakeid, limit, offset) as ArticleRow[];
}

/**
 * Get a single article by link URL.
 */
export function getArticleByLink(link: string): ArticleRow | undefined {
  const db = getDb();
  return db.prepare('SELECT * FROM articles WHERE link = ?').get(link) as ArticleRow | undefined;
}

/**
 * Get total article count for an account.
 */
export function getArticleCount(fakeid: string): number {
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) as count FROM articles WHERE fakeid = ?').get(fakeid) as { count: number };
  return row.count;
}

/**
 * Get the latest article create_time for an account (for incremental crawl).
 */
export function getLatestArticleTime(fakeid: string): number {
  const db = getDb();
  const row = db.prepare('SELECT MAX(create_time) as latest FROM articles WHERE fakeid = ?').get(fakeid) as {
    latest: number | null;
  };
  return row.latest || 0;
}

/**
 * Mark an article as deleted.
 */
export function markArticleDeleted(link: string, isDeleted = true): void {
  const db = getDb();
  db.prepare('UPDATE articles SET is_deleted = ? WHERE link = ?').run(isDeleted ? 1 : 0, link);
}

/**
 * Get all articles (across all accounts), ordered by create_time desc.
 */
export function getAllArticles(limit = 100, offset = 0): ArticleRow[] {
  const db = getDb();
  return db
    .prepare('SELECT * FROM articles ORDER BY create_time DESC LIMIT ? OFFSET ?')
    .all(limit, offset) as ArticleRow[];
}

/**
 * Get total count of all articles.
 */
export function getAllArticleCount(): number {
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) as count FROM articles').get() as { count: number };
  return row.count;
}
