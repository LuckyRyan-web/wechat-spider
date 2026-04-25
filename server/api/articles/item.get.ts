import { getArticleListRowByLink } from '~/server/repositories/articles';

interface ArticleItemQuery {
    url?: string;
}

export default defineEventHandler(async event => {
    const query = getQuery<ArticleItemQuery>(event);

    if (!query.url) {
        throw createError({ statusCode: 400, statusMessage: 'url is required' });
    }

    const article = await getArticleListRowByLink(query.url);
    if (!article) {
        throw createError({ statusCode: 404, statusMessage: 'Article not found' });
    }

    return article;
});
