import { upsertArticleCommentReply } from '~/server/repositories/comments';
import type { ReplyResponse } from '~/types/comment';

interface SaveCommentReplyBody {
    url?: string;
    content_id?: string;
    fakeid?: string;
    title?: string;
    data?: ReplyResponse;
    updated_at?: number;
}

export default defineEventHandler(async event => {
    const body = await readBody<SaveCommentReplyBody>(event);

    if (!body.url || !body.fakeid || !body.content_id) {
        throw createError({ statusCode: 400, statusMessage: 'url, fakeid and content_id are required' });
    }

    await upsertArticleCommentReply({
        url: body.url,
        content_id: body.content_id,
        fakeid: body.fakeid,
        title: body.title || '',
        data: body.data || ({} as ReplyResponse),
        updated_at: body.updated_at,
    });

    return { success: true };
});
