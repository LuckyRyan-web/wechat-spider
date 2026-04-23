import { type FetchArticleHtmlInput, fetchAndSaveArticleHtml } from '~/server/utils/article-html-fetcher';

export default defineEventHandler(async event => {
    const body = await readBody<FetchArticleHtmlInput>(event);

    if (!body?.url || !body?.fakeid) {
        throw createError({ statusCode: 400, statusMessage: 'url and fakeid are required' });
    }

    try {
        return await fetchAndSaveArticleHtml({
            url: body.url,
            fakeid: body.fakeid,
            title: body.title || '',
        });
    } catch (err: any) {
        throw createError({ statusCode: 500, statusMessage: err?.message || 'Failed to fetch article HTML' });
    }
});
