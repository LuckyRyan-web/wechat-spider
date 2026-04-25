import { getDistinctCategories, getDistinctTags } from '~/server/repositories/analysis';

export default defineEventHandler(async event => {
    const query = getQuery<{ fakeid?: string }>(event);
    const fakeid = query.fakeid || undefined;

    const categories = await getDistinctCategories(fakeid);
    const tags = await getDistinctTags(fakeid);

    return { categories, tags };
});
