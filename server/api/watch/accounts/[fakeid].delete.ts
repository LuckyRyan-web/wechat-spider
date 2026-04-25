import { deleteWatchAccount } from '~/server/repositories/accounts';
import { refreshJobs } from '~/server/scheduler';

export default defineEventHandler(async event => {
    const fakeid = getRouterParam(event, 'fakeid');
    if (!fakeid) {
        throw createError({ statusCode: 400, statusMessage: 'fakeid is required' });
    }

    await deleteWatchAccount(fakeid);
    await refreshJobs();

    return { success: true };
});
