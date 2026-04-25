import cron from 'node-cron';
import { getEnabledWatchAccounts } from '~/server/repositories/accounts';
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

    void refreshJobs();
    console.log('[scheduler] Scheduler started');
}

/**
 * Refresh all cron jobs from database. Call after adding/removing watch accounts.
 */
export async function refreshJobs(): Promise<void> {
    // Stop all existing jobs
    for (const [key, job] of activeJobs) {
        job.stop();
    }
    activeJobs.clear();

    // Read enabled accounts and register new jobs
    const accounts = await getEnabledWatchAccounts();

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
        console.log(`[scheduler] Crawl completed for ${name}: ${result.newCandidates} new candidates`);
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
