import { deleteCandidates } from '~/server/db/candidates';

export default defineEventHandler(async event => {
    const body = await readBody<{ ids: string[] }>(event);

    if (!body?.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'ids array is required' });
    }

    const deleted = deleteCandidates(body.ids);
    return { success: true, deleted };
});
