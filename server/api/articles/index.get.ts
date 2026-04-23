import {
    type ArticleListFilters,
    getAllArticleCount,
    getAllArticles,
    getArticleCount,
    getArticlesByFakeid,
} from '~/server/db/articles';

interface ArticlesQuery {
    fakeid?: string;
    limit?: number;
    offset?: number;
    has_html?: boolean | number | string;
    has_analysis?: boolean | number | string;
}

function parseOptionalBoolean(value: ArticlesQuery['has_html']): boolean | undefined {
    if (value === undefined) {
        return undefined;
    }

    if (value === true || value === 1 || value === '1' || value === 'true') {
        return true;
    }

    if (value === false || value === 0 || value === '0' || value === 'false') {
        return false;
    }

    throw createError({ statusCode: 400, statusMessage: `Invalid boolean filter value: ${value}` });
}

export default defineEventHandler(event => {
    const query = getQuery<ArticlesQuery>(event);
    const limit = Number(query.limit) || 100;
    const offset = Number(query.offset) || 0;
    const filters: ArticleListFilters = {
        hasHtml: parseOptionalBoolean(query.has_html),
        hasAnalysis: parseOptionalBoolean(query.has_analysis),
    };

    if (query.fakeid) {
        const articles = getArticlesByFakeid(query.fakeid, limit, offset, filters);
        const total = getArticleCount(query.fakeid, filters);
        return { articles, total, limit, offset };
    }

    const articles = getAllArticles(limit, offset, filters);
    const total = getAllArticleCount(filters);
    return { articles, total, limit, offset };
});
