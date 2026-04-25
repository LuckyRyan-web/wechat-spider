import type { CandidateArticleRow } from '#shared/utils/candidate-articles';
import { upsertCandidates } from '~/server/repositories/candidates';

export default defineEventHandler(async event => {
    const body = await readBody<{ candidates: CandidateArticleRow[] }>(event);

    if (!body?.candidates || !Array.isArray(body.candidates)) {
        throw createError({ statusCode: 400, statusMessage: 'candidates array is required' });
    }

    const newCount = await upsertCandidates(body.candidates);
    return { success: true, new_count: newCount, total_received: body.candidates.length };
});
