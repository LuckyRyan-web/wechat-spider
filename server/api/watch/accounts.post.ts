import cron from 'node-cron';
import { getWatchAccount, upsertWatchAccount } from '~/server/repositories/accounts';
import { refreshJobs } from '~/server/scheduler';

export default defineEventHandler(async event => {
    const body = await readBody<{
        fakeid: string;
        nickname: string;
        round_head_img?: string;
        crawl_cron?: string;
        enabled?: boolean;
    }>(event);

    if (!body?.fakeid || !body?.nickname) {
        throw createError({ statusCode: 400, statusMessage: 'fakeid and nickname are required' });
    }

    const crawlCron = body.crawl_cron?.trim() || '0 20 * * *';
    if (!cron.validate(crawlCron)) {
        throw createError({ statusCode: 400, statusMessage: 'Invalid crawl_cron expression' });
    }
    if (body.enabled !== undefined && typeof body.enabled !== 'boolean') {
        throw createError({ statusCode: 400, statusMessage: 'enabled must be a boolean' });
    }

    const now = Math.floor(Date.now() / 1000);
    const existing = await getWatchAccount(body.fakeid);
    await upsertWatchAccount({
        fakeid: body.fakeid,
        nickname: body.nickname.trim(),
        round_head_img: body.round_head_img ?? existing?.round_head_img ?? '',
        enabled: body.enabled === undefined ? existing?.enabled || 1 : body.enabled ? 1 : 0,
        crawl_cron: crawlCron,
        analyze_cron: existing?.analyze_cron || '',
        created_at: existing?.created_at || now,
        updated_at: now,
    });

    // Refresh scheduler to pick up the new account
    await refreshJobs();

    return {
        success: true,
        account: await getWatchAccount(body.fakeid),
    };
});
