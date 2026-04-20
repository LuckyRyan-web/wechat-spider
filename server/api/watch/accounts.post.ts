import { upsertWatchAccount } from '~/server/db/watch';
import { refreshJobs } from '~/server/scheduler';

export default defineEventHandler(async (event) => {
  const body = await readBody<{
    fakeid: string;
    nickname: string;
    round_head_img?: string;
    crawl_cron?: string;
    analyze_cron?: string;
  }>(event);

  if (!body?.fakeid || !body?.nickname) {
    throw createError({ statusCode: 400, statusMessage: 'fakeid and nickname are required' });
  }

  const now = Math.floor(Date.now() / 1000);
  upsertWatchAccount({
    fakeid: body.fakeid,
    nickname: body.nickname,
    round_head_img: body.round_head_img || '',
    enabled: 1,
    crawl_cron: body.crawl_cron || '0 20 * * *',
    analyze_cron: body.analyze_cron || '0 22 * * *',
    created_at: now,
    updated_at: now,
  });

  // Refresh scheduler to pick up the new account
  refreshJobs();

  return { success: true };
});
