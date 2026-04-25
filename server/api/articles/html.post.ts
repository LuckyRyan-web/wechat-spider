import { type ArticleHtmlRow, upsertArticleHtml } from '~/server/repositories/articleHtml';

export default defineEventHandler(async event => {
    const body = await readBody<ArticleHtmlRow>(event);

    if (!body?.url || !body?.fakeid || !body?.html) {
        throw createError({ statusCode: 400, statusMessage: 'url, fakeid, and html are required' });
    }

    await upsertArticleHtml({
        url: body.url,
        fakeid: body.fakeid,
        title: body.title || '',
        html: body.html,
        fetched_at: body.fetched_at || Math.floor(Date.now() / 1000),
    });

    return { success: true };
});
