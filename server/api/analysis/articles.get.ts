import { type AnalysisArticleFilters, getArticlesWithAnalysis } from '~/server/repositories/analysis';

export default defineEventHandler(async event => {
    const query = getQuery<{
        fakeid?: string;
        category?: string;
        tags?: string;
        minQuality?: string;
        minReadability?: string;
        keyword?: string;
        page?: string;
        pageSize?: string;
    }>(event);

    const filters: AnalysisArticleFilters = {};

    if (query.fakeid) filters.fakeid = query.fakeid;
    if (query.category) filters.category = query.category;
    if (query.tags)
        filters.tags = query.tags
            .split(',')
            .map(t => t.trim())
            .filter(Boolean);
    if (query.minQuality) filters.minQuality = Number(query.minQuality);
    if (query.minReadability) filters.minReadability = Number(query.minReadability);
    if (query.keyword) filters.keyword = query.keyword;
    if (query.page) filters.page = Number(query.page);
    if (query.pageSize) filters.pageSize = Number(query.pageSize);

    const { rows, total } = await getArticlesWithAnalysis(filters);

    return {
        rows: rows.map(r => ({
            ...r,
            keywords: JSON.parse(r.keywords),
            tags: JSON.parse(r.tags),
        })),
        total,
        page: filters.page ?? 1,
        pageSize: filters.pageSize ?? 50,
    };
});
