import {
    DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS,
    DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS,
    normalizeSyncIntervalSeconds,
} from '#shared/utils/sync-intervals';
import { getDb } from './index.ts';

const LEGACY_WATCH_CRAWL_INTERVAL_SECONDS_KEY = 'watch_crawl_interval_seconds';
const WATCH_ARTICLE_LIST_INTERVAL_SECONDS_KEY = 'watch_article_list_interval_seconds';
const WATCH_HTML_FETCH_INTERVAL_SECONDS_KEY = 'watch_html_fetch_interval_seconds';
const AI_CATEGORIES_KEY = 'ai_categories';

const DEFAULT_AI_CATEGORIES = [
    '科技',
    '财经',
    '教育',
    '健康',
    '娱乐',
    '社会',
    '文化',
    '生活',
    '职场',
    '情感',
    '历史',
    '旅游',
    '美食',
    '育儿',
    '其他',
];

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

export function getAiCategories(): string[] {
    const raw = getSetting(AI_CATEGORIES_KEY);
    if (!raw) return DEFAULT_AI_CATEGORIES;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_AI_CATEGORIES;
    } catch {
        return DEFAULT_AI_CATEGORIES;
    }
}

export function setAiCategories(categories: string[]): string[] {
    const filtered = categories.map(c => c.trim()).filter(Boolean);
    const result = filtered.length > 0 ? filtered : DEFAULT_AI_CATEGORIES;
    setSetting(AI_CATEGORIES_KEY, JSON.stringify(result));
    return result;
}
