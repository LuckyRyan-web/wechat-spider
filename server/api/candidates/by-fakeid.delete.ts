import { deleteCandidatesByFakeid } from '~/server/repositories/candidates';

export default defineEventHandler(async event => {
    const query = getQuery(event);
    const fakeid = typeof query.fakeid === 'string' ? query.fakeid : '';

    if (!fakeid) {
        throw createError({ statusCode: 400, statusMessage: 'fakeid is required' });
    }

    const deleted = await deleteCandidatesByFakeid(fakeid);
    return { success: true, deleted_count: deleted };
});
