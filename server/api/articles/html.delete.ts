import { deleteArticleHtml } from '~/server/repositories/articleHtml';

interface DeleteArticleHtmlQuery {
    url?: string;
}

export default defineEventHandler(async event => {
    const query = getQuery<DeleteArticleHtmlQuery>(event);

    if (!query.url) {
        throw createError({ statusCode: 400, statusMessage: 'url is required' });
    }

    await deleteArticleHtml(query.url);
    return { success: true };
});
