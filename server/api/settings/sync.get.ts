import { getWatchArticleListIntervalSeconds, getWatchHtmlFetchIntervalSeconds } from '~/server/db/settings';

export default defineEventHandler(() => ({
    watchArticleListIntervalSeconds: getWatchArticleListIntervalSeconds(),
    watchHtmlFetchIntervalSeconds: getWatchHtmlFetchIntervalSeconds(),
}));
