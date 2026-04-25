import { setWatchArticleListIntervalSeconds, setWatchHtmlFetchIntervalSeconds } from '~/server/repositories/settings';

export default defineEventHandler(async event => {
    const body = await readBody<{
        watchArticleListIntervalSeconds?: number | string;
        watchHtmlFetchIntervalSeconds?: number | string;
    }>(event);

    if (body?.watchArticleListIntervalSeconds === undefined || body?.watchHtmlFetchIntervalSeconds === undefined) {
        throw createError({
            statusCode: 400,
            statusMessage: 'watchArticleListIntervalSeconds and watchHtmlFetchIntervalSeconds are required',
        });
    }

    return {
        watchArticleListIntervalSeconds: await setWatchArticleListIntervalSeconds(body.watchArticleListIntervalSeconds),
        watchHtmlFetchIntervalSeconds: await setWatchHtmlFetchIntervalSeconds(body.watchHtmlFetchIntervalSeconds),
    };
});
