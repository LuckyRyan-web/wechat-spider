import { getSingleArticleCount, getSingleArticles } from '~/server/db/articles';

interface SingleArticlesQuery {
    limit?: number;
    offset?: number;
}

export default defineEventHandler(event => {
    const query = getQuery<SingleArticlesQuery>(event);
    const limit = Number(query.limit) || 100;
    const offset = Number(query.offset) || 0;

    const articles = getSingleArticles(limit, offset);
    const total = getSingleArticleCount();

    return { articles, total, limit, offset };
});
