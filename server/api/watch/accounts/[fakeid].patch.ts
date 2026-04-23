import cron from 'node-cron';
import { getWatchAccount, upsertWatchAccount } from '~/server/db/watch';
import { refreshJobs } from '~/server/scheduler';

export default defineEventHandler(async event => {
    const fakeid = getRouterParam(event, 'fakeid');
    if (!fakeid) {
        throw createError({ statusCode: 400, statusMessage: 'fakeid is required' });
    }

    const existing = getWatchAccount(fakeid);
    if (!existing) {
        throw createError({ statusCode: 404, statusMessage: 'Watch account not found' });
    }

    const body = await readBody<{
        nickname?: string;
        round_head_img?: string;
        crawl_cron?: string;
        analyze_cron?: string;
        enabled?: boolean;
    }>(event);

    if (!body || Object.keys(body).length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'At least one field is required' });
    }

    if (body.nickname !== undefined && !body.nickname.trim()) {
        throw createError({ statusCode: 400, statusMessage: 'nickname cannot be empty' });
    }

    const crawlCron = body.crawl_cron === undefined ? existing.crawl_cron : body.crawl_cron.trim();
    const analyzeCron = body.analyze_cron === undefined ? existing.analyze_cron : body.analyze_cron.trim();
    if (!cron.validate(crawlCron)) {
        throw createError({ statusCode: 400, statusMessage: 'Invalid crawl_cron expression' });
    }
    if (!cron.validate(analyzeCron)) {
        throw createError({ statusCode: 400, statusMessage: 'Invalid analyze_cron expression' });
    }
    if (body.enabled !== undefined && typeof body.enabled !== 'boolean') {
        throw createError({ statusCode: 400, statusMessage: 'enabled must be a boolean' });
    }

    upsertWatchAccount({
        fakeid,
        nickname: body.nickname?.trim() || existing.nickname,
        round_head_img: body.round_head_img ?? existing.round_head_img,
        enabled: body.enabled === undefined ? existing.enabled : body.enabled ? 1 : 0,
        crawl_cron: crawlCron,
        analyze_cron: analyzeCron,
        created_at: existing.created_at,
        updated_at: Math.floor(Date.now() / 1000),
    });

    refreshJobs();

    return {
        success: true,
        account: getWatchAccount(fakeid),
    };
});
