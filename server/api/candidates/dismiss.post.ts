import { deleteCandidates } from '~/server/repositories/candidates';

const MAX_BATCH_SIZE = 500;

export default defineEventHandler(async event => {
    const body = await readBody<{ ids: string[] }>(event);

    if (!body?.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'ids array is required' });
    }

    if (body.ids.length > MAX_BATCH_SIZE) {
        throw createError({ statusCode: 400, statusMessage: `Maximum ${MAX_BATCH_SIZE} items per request` });
    }

    const deleted = await deleteCandidates(body.ids);
    return { success: true, deleted };
});
