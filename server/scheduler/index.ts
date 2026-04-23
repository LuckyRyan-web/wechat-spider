import cron from 'node-cron';
import { getEnabledWatchAccounts } from '~/server/db/watch';
import { analyzeAccountArticles } from '~/server/services/analyze';
import { crawlAccount } from '~/server/services/crawl';
import { isSessionValid } from '~/server/services/session';

// Store active cron jobs so we can stop/restart them
const activeJobs: Map<string, cron.ScheduledTask> = new Map();

/**
 * Start the scheduler. Reads enabled watch accounts from DB and registers cron jobs.
 */
export function startScheduler(): void {
    const runtimeConfig = useRuntimeConfig();
    if (!runtimeConfig.schedulerEnabled) {
        console.log('[scheduler] Scheduler is disabled via config');
        return;
    }

    refreshJobs();
    console.log('[scheduler] Scheduler started');
}

/**
 * Refresh all cron jobs from database. Call after adding/removing watch accounts.
 */
export function refreshJobs(): void {
    // Stop all existing jobs
    for (const [key, job] of activeJobs) {
        job.stop();
    }
    activeJobs.clear();

    // Read enabled accounts and register new jobs
    const accounts = getEnabledWatchAccounts();

    for (const account of accounts) {
        // Register crawl job
        const crawlJobKey = `crawl:${account.fakeid}`;
        if (cron.validate(account.crawl_cron)) {
            const job = cron.schedule(account.crawl_cron, async () => {
                console.log(`[scheduler] Crawl triggered for ${account.nickname || account.fakeid}`);
                await runCrawlJob(account.fakeid, account.nickname || account.fakeid);
            });
            activeJobs.set(crawlJobKey, job);
            console.log(
                `[scheduler] Registered crawl job for ${account.nickname || account.fakeid}: ${account.crawl_cron}`
            );
        } else {
            console.warn(`[scheduler] Invalid cron expression for ${account.fakeid}: ${account.crawl_cron}`);
        }

        // Register analyze job
        const analyzeJobKey = `analyze:${account.fakeid}`;
        if (cron.validate(account.analyze_cron)) {
            const job = cron.schedule(account.analyze_cron, async () => {
                console.log(`[scheduler] Analyze triggered for ${account.nickname || account.fakeid}`);
                await runAnalyzeJob(account.fakeid, account.nickname || account.fakeid);
            });
            activeJobs.set(analyzeJobKey, job);
            console.log(
                `[scheduler] Registered analyze job for ${account.nickname || account.fakeid}: ${account.analyze_cron}`
            );
        } else {
            console.warn(`[scheduler] Invalid analyze cron for ${account.fakeid}: ${account.analyze_cron}`);
        }
    }
}

/**
 * Run a crawl job for a specific account. Checks session validity first.
 */
async function runCrawlJob(fakeid: string, name: string): Promise<void> {
    // Check session validity
    const valid = await isSessionValid();
    if (!valid) {
        console.warn(`[scheduler] Session expired for crawl job ${name}. Skipping.`);
        return;
    }

    const result = await crawlAccount(fakeid);
    if (result.error) {
        console.error(`[scheduler] Crawl failed for ${name}: ${result.error}`);
    } else {
        console.log(
            `[scheduler] Crawl completed for ${name}: ${result.newArticles} new articles, ${result.newHtml} new HTML`
        );
    }
}

/**
 * Run an analyze job for a specific account. Does NOT require WeChat session.
 */
async function runAnalyzeJob(fakeid: string, name: string): Promise<void> {
    const config = useRuntimeConfig();
    if (!config.aiApiKey) {
        console.warn(`[scheduler] AI_API_KEY not configured, skipping analyze job for ${name}`);
        return;
    }

    const result = await analyzeAccountArticles(fakeid);
    if (result.error) {
        console.error(`[scheduler] Analyze failed for ${name}: ${result.error}`);
    } else if (result.stoppedDueToQuota) {
        console.warn(
            `[scheduler] Analyze stopped early for ${name}: quota/rate limit hit at ${result.stoppedOnType}, ${result.analyzed} analyzed, ${result.errors} errors`
        );
    } else {
        console.log(`[scheduler] Analyze completed for ${name}: ${result.analyzed} analyzed, ${result.errors} errors`);
    }
}

/**
 * Stop the scheduler and all jobs.
 */
export function stopScheduler(): void {
    for (const [key, job] of activeJobs) {
        job.stop();
    }
    activeJobs.clear();
    console.log('[scheduler] Scheduler stopped');
}

/**
 * Get current scheduler status.
 */
export function getSchedulerStatus(): { jobs: { key: string; running: boolean }[] } {
    const jobs = Array.from(activeJobs.entries()).map(([key]) => ({
        key,
        running: true,
    }));
    return { jobs };
}
