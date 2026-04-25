import { createHash } from 'node:crypto';
import type { ArticleRow } from '~/server/repositories/articles';
import { upsertArticles } from '~/server/repositories/articles';
import { runCollectPipeline } from '~/server/services/collect-pipeline';

function isWeChatUrl(url: string): boolean {
    try {
        const parsed = new URL(url);
        const host = parsed.hostname;
        return host === 'weixin.qq.com' || host.endsWith('.weixin.qq.com');
    } catch {
        return false;
    }
}

export default defineEventHandler(async event => {
    const body = await readBody<{ urls: string[] }>(event);

    if (!body?.urls || !Array.isArray(body.urls) || body.urls.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'urls array is required' });
    }

    if (body.urls.length > 100) {
        throw createError({ statusCode: 400, statusMessage: 'Maximum 100 URLs per request' });
    }

    const validUrls = body.urls.filter(isWeChatUrl);

    if (validUrls.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'No valid WeChat article URLs provided' });
    }

    const now = Math.floor(Date.now() / 1000);
    const articleRows: ArticleRow[] = validUrls.map(url => {
        const hash = createHash('sha256').update(url).digest('hex').slice(0, 16);
        return {
            id: `import:${hash}`,
            fakeid: 'IMPORT',
            aid: hash,
            title: '',
            link: url,
            digest: '',
            cover: '',
            create_time: now,
            update_time: now,
            is_deleted: 0,
            raw_json: JSON.stringify({ _source: 'import', _imported_at: now }),
        };
    });

    const newCount = await upsertArticles(articleRows);

    // Start pipeline (will fetch HTML which contains the actual title)
    runCollectPipeline(articleRows).catch(err => {
        console.error('[import] Pipeline error:', err?.message);
    });

    return { imported: newCount, pipeline_started: true };
});
