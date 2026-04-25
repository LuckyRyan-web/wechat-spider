import { getArticleComments } from '~/server/repositories/comments';

interface CommentsQuery {
    url?: string;
}

export default defineEventHandler(async event => {
    const query = getQuery<CommentsQuery>(event);

    if (!query.url) {
        throw createError({ statusCode: 400, statusMessage: 'url is required' });
    }

    const row = await getArticleComments(query.url);
    if (!row) {
        throw createError({ statusCode: 404, statusMessage: 'Comment cache not found' });
    }

    return row;
});
