import { getArticleCommentReplies } from '~/server/db/comments';

interface CommentRepliesQuery {
    url?: string;
}

export default defineEventHandler(event => {
    const query = getQuery<CommentRepliesQuery>(event);

    if (!query.url) {
        throw createError({ statusCode: 400, statusMessage: 'url is required' });
    }

    return {
        replies: getArticleCommentReplies(query.url),
    };
});
