import { getAllWatchAccounts } from '~/server/repositories/accounts';

export default defineEventHandler(async () => {
    const accounts = await getAllWatchAccounts();
    return { accounts };
});
