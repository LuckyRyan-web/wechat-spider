import { analyzeArticle } from '~/server/ai';
import { getArticlesWithoutAnalysis } from '~/server/repositories/analysis';
import { createTaskRun, updateTaskRun } from '~/server/repositories/tasks';

/**
 * Analyze all unanalyzed articles for a specific account.
 * Uses unified single-call analysis (summary + classification + style).
 */
export async function analyzeAccountArticles(fakeid: string): Promise<{
    analyzed: number;
    errors: number;
    error?: string;
    stoppedDueToQuota?: boolean;
}> {
    const config = useRuntimeConfig();
    if (!config.aiApiKey) {
        return { analyzed: 0, errors: 0, error: 'AI_API_KEY is not configured' };
    }

    // Create task run record
    const taskId = await createTaskRun({
        fakeid,
        type: 'analyze',
        status: 'running',
        started_at: Math.floor(Date.now() / 1000),
        finished_at: null,
        result: null,
        error: null,
    });

    let totalAnalyzed = 0;
    let totalErrors = 0;
    let stoppedDueToQuota = false;

    try {
        // Find articles that haven't been analyzed yet
        // Check by 'summary' type — unified call stores all 3 types at once
        const articles = await getArticlesWithoutAnalysis('summary', fakeid, 50);

        for (const article of articles) {
            try {
                await analyzeArticle(article.url);
                totalAnalyzed++;
                console.log(`[analyze] done for: ${article.title}`);
            } catch (err: any) {
                totalErrors++;
                console.warn(`[analyze] failed for ${article.url}:`, err?.message);

                // Stop batch on quota/rate limit errors
                if (isQuotaError(err)) {
                    stoppedDueToQuota = true;
                    console.warn('[analyze] Quota/rate limit hit, stopping batch');
                    break;
                }
            }

            // Rate limiting: 1 second between API calls
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        const result = JSON.stringify({
            analyzed: totalAnalyzed,
            errors: totalErrors,
            ...(stoppedDueToQuota ? { stopped_due_to_quota: true } : {}),
        });
        await updateTaskRun(taskId, {
            status: 'completed',
            finished_at: Math.floor(Date.now() / 1000),
            result,
        });

        console.log(
            `[analyze] ${fakeid}: ${totalAnalyzed} analyzed, ${totalErrors} errors${stoppedDueToQuota ? ', stopped due to quota' : ''}`
        );
        return {
            analyzed: totalAnalyzed,
            errors: totalErrors,
            ...(stoppedDueToQuota ? { stoppedDueToQuota: true } : {}),
        };
    } catch (err: any) {
        const errorMsg = err?.message || String(err);
        await updateTaskRun(taskId, {
            status: 'failed',
            finished_at: Math.floor(Date.now() / 1000),
            error: errorMsg,
        });
        console.error(`[analyze] ${fakeid} failed:`, errorMsg);
        return { analyzed: totalAnalyzed, errors: totalErrors, error: errorMsg };
    }
}

function isQuotaError(err: any): boolean {
    const status = err?.status || err?.statusCode;
    if (status === 429 || status === 402) return true;

    const msg = (err?.message || '').toLowerCase();
    return (
        msg.includes('quota') ||
        msg.includes('rate_limit') ||
        msg.includes('rate limit') ||
        msg.includes('insufficient')
    );
}
