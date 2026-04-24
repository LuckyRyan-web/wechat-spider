import { type ArticleRow, upsertArticles } from '~/server/db/articles';

export default defineEventHandler(async event => {
    const body = await readBody<{ articles: ArticleRow[] }>(event);

    if (!body?.articles || !Array.isArray(body.articles)) {
        throw createError({ statusCode: 400, statusMessage: 'articles array is required' });
    }

    const newCount = upsertArticles(body.articles);
    return { success: true, new_count: newCount, total_received: body.articles.length };
});
