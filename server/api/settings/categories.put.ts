import { setAiCategories } from '~/server/db/settings';

export default defineEventHandler(async event => {
    const body = await readBody<{ categories?: string[] }>(event);

    if (!body?.categories || !Array.isArray(body.categories)) {
        throw createError({ statusCode: 400, statusMessage: 'categories array is required' });
    }

    const saved = setAiCategories(body.categories);
    return { categories: saved };
});
