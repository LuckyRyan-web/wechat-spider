import { getDistinctCategories, getDistinctTags } from '~/server/db/analysis';

export default defineEventHandler(event => {
    const query = getQuery<{ fakeid?: string }>(event);
    const fakeid = query.fakeid || undefined;

    const categories = getDistinctCategories(fakeid);
    const tags = getDistinctTags(fakeid);

    return { categories, tags };
});
