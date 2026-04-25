import { getArticleAccountSummaries } from '~/server/repositories/articles';

export default defineEventHandler(async () => {
    const accounts = await getArticleAccountSummaries();
    return { accounts };
});
