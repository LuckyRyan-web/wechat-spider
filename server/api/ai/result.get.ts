import { getAnalysisByUrl } from '~/server/db/analysis';

export default defineEventHandler(event => {
    const query = getQuery<{ url?: string }>(event);

    if (!query.url) {
        throw createError({ statusCode: 400, statusMessage: 'url query parameter is required' });
    }

    const rows = getAnalysisByUrl(query.url);
    const results = rows.map(row => ({
        ...row,
        result: JSON.parse(row.result),
    }));

    return { results };
});
