import { deleteArticlesWithRelatedData } from '~/server/repositories/articles';

interface BatchDeleteArticlesBody {
    links?: string[];
}

export default defineEventHandler(async event => {
    const body = await readBody<BatchDeleteArticlesBody>(event);
    const links = body?.links?.filter(Boolean) || [];

    if (links.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'links are required' });
    }

    const deleted_count = await deleteArticlesWithRelatedData(links);
    return { success: true, deleted_count };
});
