import { getArticleAccountSummaries } from '~/server/db/articles';

export default defineEventHandler(() => {
    const accounts = getArticleAccountSummaries();
    return { accounts };
});
