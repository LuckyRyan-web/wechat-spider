import { getSingleArticleCount, getSingleArticles } from '~/server/repositories/articles';

interface SingleArticlesQuery {
    limit?: number;
    offset?: number;
}

export default defineEventHandler(async event => {
    const query = getQuery<SingleArticlesQuery>(event);
    const limit = Number(query.limit) || 100;
    const offset = Number(query.offset) || 0;

    const articles = await getSingleArticles(limit, offset);
    const total = await getSingleArticleCount();

    return { articles, total, limit, offset };
});
