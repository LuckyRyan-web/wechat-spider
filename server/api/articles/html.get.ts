import { getArticleHtml } from '~/server/repositories/articleHtml';

interface HtmlQuery {
    url: string;
}

export default defineEventHandler(async event => {
    const query = getQuery<HtmlQuery>(event);

    if (!query.url) {
        throw createError({ statusCode: 400, statusMessage: 'url parameter is required' });
    }

    const html = await getArticleHtml(query.url);
    if (!html) {
        throw createError({ statusCode: 404, statusMessage: 'HTML content not found' });
    }

    return html;
});
