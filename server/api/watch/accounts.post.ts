import cron from 'node-cron';
import { getWatchAccount, upsertWatchAccount } from '~/server/db/watch';
import { refreshJobs } from '~/server/scheduler';

export default defineEventHandler(async event => {
    const body = await readBody<{
        fakeid: string;
        nickname: string;
        round_head_img?: string;
        crawl_cron?: string;
        analyze_cron?: string;
        enabled?: boolean;
    }>(event);

    if (!body?.fakeid || !body?.nickname) {
        throw createError({ statusCode: 400, statusMessage: 'fakeid and nickname are required' });
    }

    const crawlCron = body.crawl_cron?.trim() || '0 20 * * *';
    const analyzeCron = body.analyze_cron?.trim() || '0 22 * * *';
    if (!cron.validate(crawlCron)) {
        throw createError({ statusCode: 400, statusMessage: 'Invalid crawl_cron expression' });
    }
    if (!cron.validate(analyzeCron)) {
        throw createError({ statusCode: 400, statusMessage: 'Invalid analyze_cron expression' });
    }
    if (body.enabled !== undefined && typeof body.enabled !== 'boolean') {
        throw createError({ statusCode: 400, statusMessage: 'enabled must be a boolean' });
    }

    const now = Math.floor(Date.now() / 1000);
    const existing = getWatchAccount(body.fakeid);
    upsertWatchAccount({
        fakeid: body.fakeid,
        nickname: body.nickname.trim(),
        round_head_img: body.round_head_img ?? existing?.round_head_img ?? '',
        enabled: body.enabled === undefined ? existing?.enabled || 1 : body.enabled ? 1 : 0,
        crawl_cron: crawlCron,
        analyze_cron: analyzeCron,
        created_at: existing?.created_at || now,
        updated_at: now,
    });

    // Refresh scheduler to pick up the new account
    refreshJobs();

    return {
        success: true,
        account: getWatchAccount(body.fakeid),
    };
});
