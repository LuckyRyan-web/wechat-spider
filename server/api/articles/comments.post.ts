import { upsertArticleComments } from '~/server/repositories/comments';
import type { CommentResponse } from '~/types/comment';

interface SaveCommentsBody {
    url?: string;
    fakeid?: string;
    title?: string;
    data?: CommentResponse[];
    updated_at?: number;
}

export default defineEventHandler(async event => {
    const body = await readBody<SaveCommentsBody>(event);

    if (!body.url || !body.fakeid) {
        throw createError({ statusCode: 400, statusMessage: 'url and fakeid are required' });
    }

    await upsertArticleComments({
        url: body.url,
        fakeid: body.fakeid,
        title: body.title || '',
        data: body.data || [],
        updated_at: body.updated_at,
    });

    return { success: true };
});
