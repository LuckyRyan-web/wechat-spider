import { getWatchArticleListIntervalSeconds, getWatchHtmlFetchIntervalSeconds } from '~/server/repositories/settings';

export default defineEventHandler(async () => ({
    watchArticleListIntervalSeconds: await getWatchArticleListIntervalSeconds(),
    watchHtmlFetchIntervalSeconds: await getWatchHtmlFetchIntervalSeconds(),
}));
