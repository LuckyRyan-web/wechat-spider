import { analyzeArticle } from '~/server/ai';

export default defineEventHandler(async event => {
    const body = await readBody<{ url: string; force?: boolean }>(event);

    if (!body?.url) {
        throw createError({ statusCode: 400, statusMessage: 'url is required' });
    }

    const config = useRuntimeConfig();
    if (!config.aiApiKey) {
        throw createError({ statusCode: 500, statusMessage: 'AI_API_KEY is not configured on server' });
    }

    try {
        const results = await analyzeArticle(body.url, body.force ?? false);
        return { success: true, results };
    } catch (err: any) {
        throw createError({ statusCode: 500, statusMessage: err?.message || 'Analysis failed' });
    }
});
