import { analyzeArticle, ALL_ANALYSIS_TYPES, type AnalysisType } from '~/server/ai';

export default defineEventHandler(async (event) => {
  const body = await readBody<{ url: string; types?: AnalysisType[]; force?: boolean }>(event);

  if (!body?.url) {
    throw createError({ statusCode: 400, statusMessage: 'url is required' });
  }

  const config = useRuntimeConfig();
  if (!config.aiApiKey) {
    throw createError({ statusCode: 500, statusMessage: 'AI_API_KEY is not configured on server' });
  }

  // Validate types
  const types = body.types || ALL_ANALYSIS_TYPES;
  for (const t of types) {
    if (!ALL_ANALYSIS_TYPES.includes(t)) {
      throw createError({ statusCode: 400, statusMessage: `Invalid analysis type: ${t}` });
    }
  }

  try {
    const results = await analyzeArticle(body.url, types, body.force ?? false);
    return { success: true, results };
  } catch (err: any) {
    throw createError({ statusCode: 500, statusMessage: err?.message || 'Analysis failed' });
  }
});
