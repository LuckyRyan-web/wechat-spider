import { ALL_ANALYSIS_TYPES, type AnalysisType, analyzeArticle } from '~/server/ai';
import { getArticlesWithoutAnalysis } from '~/server/db/analysis';
import { createTaskRun, updateTaskRun } from '~/server/db/tasks';

/**
 * Analyze all unanalyzed articles for a specific account.
 * Processes each analysis type sequentially, with breakpoint resume.
 */
export async function analyzeAccountArticles(fakeid: string): Promise<{
  analyzed: number;
  errors: number;
  error?: string;
  stoppedDueToQuota?: boolean;
  stoppedOnType?: AnalysisType;
}> {
  const config = useRuntimeConfig();
  if (!config.aiApiKey) {
    return { analyzed: 0, errors: 0, error: 'AI_API_KEY is not configured' };
  }

  // Create task run record
  const taskId = createTaskRun({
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
  let stoppedOnType: AnalysisType | undefined;

  try {
    for (const analysisType of ALL_ANALYSIS_TYPES) {
      const articles = getArticlesWithoutAnalysis(analysisType, fakeid, 50);

      for (const article of articles) {
        try {
          await analyzeArticle(article.url, [analysisType]);
          totalAnalyzed++;
          console.log(`[analyze] ${analysisType} done for: ${article.title}`);
        } catch (err: any) {
          totalErrors++;
          console.warn(`[analyze] ${analysisType} failed for ${article.url}:`, err?.message);

          // Stop batch on quota/rate limit errors
          if (isQuotaError(err)) {
            stoppedDueToQuota = true;
            stoppedOnType = analysisType;
            console.warn(`[analyze] Quota/rate limit hit, stopping remaining batch at type ${analysisType}`);
            break;
          }
        }

        // Rate limiting: 1 second between API calls
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      if (stoppedDueToQuota) {
        break;
      }
    }

    const result = JSON.stringify({
      analyzed: totalAnalyzed,
      errors: totalErrors,
      ...(stoppedDueToQuota
        ? {
            stopped_due_to_quota: true,
            stopped_on_type: stoppedOnType,
          }
        : {}),
    });
    updateTaskRun(taskId, {
      status: 'completed',
      finished_at: Math.floor(Date.now() / 1000),
      result,
    });

    console.log(
      `[analyze] ${fakeid}: ${totalAnalyzed} analyzed, ${totalErrors} errors${stoppedDueToQuota ? `, stopped at ${stoppedOnType}` : ''}`
    );
    return {
      analyzed: totalAnalyzed,
      errors: totalErrors,
      ...(stoppedDueToQuota
        ? {
            stoppedDueToQuota: true,
            stoppedOnType,
          }
        : {}),
    };
  } catch (err: any) {
    const errorMsg = err?.message || String(err);
    updateTaskRun(taskId, {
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
    msg.includes('quota') || msg.includes('rate_limit') || msg.includes('rate limit') || msg.includes('insufficient')
  );
}
