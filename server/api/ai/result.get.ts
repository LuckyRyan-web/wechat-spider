import { getAnalysisByUrl } from '~/server/repositories/analysis';

export default defineEventHandler(async event => {
    const query = getQuery<{ url?: string }>(event);

    if (!query.url) {
        throw createError({ statusCode: 400, statusMessage: 'url query parameter is required' });
    }

    const rows = await getAnalysisByUrl(query.url);
    const results = rows.map(row => ({
        ...row,
        result: JSON.parse(row.result),
    }));

    return { results };
});
