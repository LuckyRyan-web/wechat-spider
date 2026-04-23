import { deleteArticlesByFakeid, deleteArticlesWithRelatedData } from '~/server/db/articles';

interface DeleteArticleQuery {
    link?: string;
    fakeid?: string;
}

export default defineEventHandler(event => {
    const query = getQuery<DeleteArticleQuery>(event);

    if (query.link) {
        const deleted_count = deleteArticlesWithRelatedData([query.link]);
        return { success: true, deleted_count };
    }

    if (!query.fakeid) {
        throw createError({ statusCode: 400, statusMessage: 'link or fakeid is required' });
    }

    const deleted_count = deleteArticlesByFakeid(query.fakeid);
    return { success: true, deleted_count };
});
