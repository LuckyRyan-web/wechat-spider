import {
  DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS,
  DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS,
  normalizeSyncIntervalSeconds,
} from '#shared/utils/sync-intervals';
import { getDb } from './index.ts';

const LEGACY_WATCH_CRAWL_INTERVAL_SECONDS_KEY = 'watch_crawl_interval_seconds';
const WATCH_ARTICLE_LIST_INTERVAL_SECONDS_KEY = 'watch_article_list_interval_seconds';
const WATCH_HTML_FETCH_INTERVAL_SECONDS_KEY = 'watch_html_fetch_interval_seconds';

function getSetting(key: string): string | undefined {
  const db = getDb();
  const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row?.value;
}

function setSetting(key: string, value: string): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`
  ).run(key, value, Math.floor(Date.now() / 1000));
}

function getSettingWithLegacyFallback(key: string): string | undefined {
  return getSetting(key) ?? getSetting(LEGACY_WATCH_CRAWL_INTERVAL_SECONDS_KEY);
}

export function getWatchArticleListIntervalSeconds(): number {
  return normalizeSyncIntervalSeconds(
    getSettingWithLegacyFallback(WATCH_ARTICLE_LIST_INTERVAL_SECONDS_KEY),
    DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS
  );
}

export function setWatchArticleListIntervalSeconds(value: unknown): number {
  const seconds = normalizeSyncIntervalSeconds(value, DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS);
  setSetting(WATCH_ARTICLE_LIST_INTERVAL_SECONDS_KEY, String(seconds));
  return seconds;
}

export function getWatchHtmlFetchIntervalSeconds(): number {
  return normalizeSyncIntervalSeconds(
    getSettingWithLegacyFallback(WATCH_HTML_FETCH_INTERVAL_SECONDS_KEY),
    DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS
  );
}

export function setWatchHtmlFetchIntervalSeconds(value: unknown): number {
  const seconds = normalizeSyncIntervalSeconds(value, DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS);
  setSetting(WATCH_HTML_FETCH_INTERVAL_SECONDS_KEY, String(seconds));
  return seconds;
}
