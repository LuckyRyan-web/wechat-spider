import { deleteArticlesByFakeid, deleteArticlesWithRelatedData } from '~/server/repositories/articles';

interface DeleteArticleQuery {
    link?: string;
    fakeid?: string;
}

export default defineEventHandler(async event => {
    const query = getQuery<DeleteArticleQuery>(event);

    if (query.link) {
        const deleted_count = await deleteArticlesWithRelatedData([query.link]);
        return { success: true, deleted_count };
    }

    if (!query.fakeid) {
        throw createError({ statusCode: 400, statusMessage: 'link or fakeid is required' });
    }

    const deleted_count = await deleteArticlesByFakeid(query.fakeid);
    return { success: true, deleted_count };
});
