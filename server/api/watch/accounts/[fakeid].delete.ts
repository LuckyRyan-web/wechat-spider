import { deleteWatchAccount } from '~/server/db/watch';
import { refreshJobs } from '~/server/scheduler';

export default defineEventHandler(event => {
    const fakeid = getRouterParam(event, 'fakeid');
    if (!fakeid) {
        throw createError({ statusCode: 400, statusMessage: 'fakeid is required' });
    }

    deleteWatchAccount(fakeid);
    refreshJobs();

    return { success: true };
});
