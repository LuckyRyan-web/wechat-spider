import { getAllWatchAccounts } from '~/server/db/watch';

export default defineEventHandler(() => {
    const accounts = getAllWatchAccounts();
    return { accounts };
});
