import {
    DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS,
    DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS,
    normalizeSyncIntervalSeconds,
} from '#shared/utils/sync-intervals';
import { execute, queryOne } from './postgres';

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

async function getSetting(key: string): Promise<string | undefined> {
    const row = await queryOne<{ value: string }>('SELECT value FROM app_settings WHERE key = $1', [key]);
    return row?.value;
}

async function setSetting(key: string, value: string): Promise<void> {
    await execute(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES ($1, $2, $3)
         ON CONFLICT(key) DO UPDATE SET
           value = excluded.value,
           updated_at = excluded.updated_at`,
        [key, value, Math.floor(Date.now() / 1000)]
    );
}

async function getSettingWithLegacyFallback(key: string): Promise<string | undefined> {
    return (await getSetting(key)) ?? (await getSetting(LEGACY_WATCH_CRAWL_INTERVAL_SECONDS_KEY));
}

export async function getWatchArticleListIntervalSeconds(): Promise<number> {
    return normalizeSyncIntervalSeconds(
        await getSettingWithLegacyFallback(WATCH_ARTICLE_LIST_INTERVAL_SECONDS_KEY),
        DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS
    );
}

export async function setWatchArticleListIntervalSeconds(value: unknown): Promise<number> {
    const seconds = normalizeSyncIntervalSeconds(value, DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS);
    await setSetting(WATCH_ARTICLE_LIST_INTERVAL_SECONDS_KEY, String(seconds));
    return seconds;
}

export async function getWatchHtmlFetchIntervalSeconds(): Promise<number> {
    return normalizeSyncIntervalSeconds(
        await getSettingWithLegacyFallback(WATCH_HTML_FETCH_INTERVAL_SECONDS_KEY),
        DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS
    );
}

export async function setWatchHtmlFetchIntervalSeconds(value: unknown): Promise<number> {
    const seconds = normalizeSyncIntervalSeconds(value, DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS);
    await setSetting(WATCH_HTML_FETCH_INTERVAL_SECONDS_KEY, String(seconds));
    return seconds;
}

export async function getAiCategories(): Promise<string[]> {
    const raw = await getSetting(AI_CATEGORIES_KEY);
    if (!raw) return DEFAULT_AI_CATEGORIES;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_AI_CATEGORIES;
    } catch {
        return DEFAULT_AI_CATEGORIES;
    }
}

export async function setAiCategories(categories: string[]): Promise<string[]> {
    const filtered = categories.map(c => c.trim()).filter(Boolean);
    const result = filtered.length > 0 ? filtered : DEFAULT_AI_CATEGORIES;
    await setSetting(AI_CATEGORIES_KEY, JSON.stringify(result));
    return result;
}
