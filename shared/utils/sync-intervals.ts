export const MIN_SYNC_INTERVAL_SECONDS = 1;
export const DEFAULT_ACCOUNT_SYNC_SECONDS = 3;
export const DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS = 2;
export const DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS = 2;

export function normalizeSyncIntervalSeconds(value: unknown, fallbackSeconds: number): number {
    const fallback =
        Number.isFinite(Number(fallbackSeconds)) && Number(fallbackSeconds) > 0
            ? Number(fallbackSeconds)
            : MIN_SYNC_INTERVAL_SECONDS;
    const seconds = typeof value === 'string' && value.trim() === '' ? NaN : Number(value);

    if (!Number.isFinite(seconds) || seconds <= 0) {
        return fallback;
    }

    return Math.max(MIN_SYNC_INTERVAL_SECONDS, seconds);
}

export function getAccountSyncIntervalMs(value: unknown): number {
    return normalizeSyncIntervalSeconds(value, DEFAULT_ACCOUNT_SYNC_SECONDS) * 1000;
}

export function getWatchArticleListIntervalMs(value: unknown): number {
    return normalizeSyncIntervalSeconds(value, DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS) * 1000;
}

export function getWatchHtmlFetchIntervalMs(value: unknown): number {
    return normalizeSyncIntervalSeconds(value, DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS) * 1000;
}
