import { type ArticleRow, upsertArticles } from '~/server/repositories/articles';

export default defineEventHandler(async event => {
    const body = await readBody<{ articles: ArticleRow[] }>(event);

    if (!body?.articles || !Array.isArray(body.articles)) {
        throw createError({ statusCode: 400, statusMessage: 'articles array is required' });
    }

    const newCount = await upsertArticles(body.articles);
    return { success: true, new_count: newCount, total_received: body.articles.length };
});
