import type { ArticleRow } from '~/server/db/articles';
import { upsertArticles } from '~/server/db/articles';
import { runCollectPipeline } from '~/server/services/collect-pipeline';

export default defineEventHandler(async event => {
    const body = await readBody<{ urls: string[] }>(event);

    if (!body?.urls || !Array.isArray(body.urls) || body.urls.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'urls array is required' });
    }

    // Validate URLs
    const validUrls = body.urls.filter(url => {
        try {
            const parsed = new URL(url);
            return parsed.hostname.includes('weixin.qq.com') || parsed.hostname.includes('mp.weixin.qq.com');
        } catch {
            return false;
        }
    });

    if (validUrls.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'No valid WeChat article URLs provided' });
    }

    const now = Math.floor(Date.now() / 1000);
    const articleRows: ArticleRow[] = validUrls.map((url, i) => ({
        id: `import:${now}:${i}`,
        fakeid: 'IMPORT',
        aid: `${now}_${i}`,
        title: '',
        link: url,
        digest: '',
        cover: '',
        create_time: now,
        update_time: now,
        is_deleted: 0,
        raw_json: JSON.stringify({ _source: 'import', _imported_at: now }),
    }));

    const newCount = upsertArticles(articleRows);

    // Start pipeline (will fetch HTML which contains the actual title)
    runCollectPipeline(articleRows).catch(err => {
        console.error('[import] Pipeline error:', err?.message);
    });

    return { imported: newCount, pipeline_started: true };
});
