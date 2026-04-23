import { getArticleHtml } from '~/server/db/html';

interface HtmlQuery {
    url: string;
}

export default defineEventHandler(event => {
    const query = getQuery<HtmlQuery>(event);

    if (!query.url) {
        throw createError({ statusCode: 400, statusMessage: 'url parameter is required' });
    }

    const html = getArticleHtml(query.url);
    if (!html) {
        throw createError({ statusCode: 404, statusMessage: 'HTML content not found' });
    }

    return html;
});
