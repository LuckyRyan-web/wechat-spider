import { getArticleCommentReplies } from '~/server/repositories/comments';

interface CommentRepliesQuery {
    url?: string;
}

export default defineEventHandler(async event => {
    const query = getQuery<CommentRepliesQuery>(event);

    if (!query.url) {
        throw createError({ statusCode: 400, statusMessage: 'url is required' });
    }

    return {
        replies: await getArticleCommentReplies(query.url),
    };
});
