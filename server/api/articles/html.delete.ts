import { deleteArticleHtml } from '~/server/db/html';

interface DeleteArticleHtmlQuery {
    url?: string;
}

export default defineEventHandler(event => {
    const query = getQuery<DeleteArticleHtmlQuery>(event);

    if (!query.url) {
        throw createError({ statusCode: 400, statusMessage: 'url is required' });
    }

    deleteArticleHtml(query.url);
    return { success: true };
});
