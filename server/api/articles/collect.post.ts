import type { ArticleRow } from '~/server/db/articles';
import { upsertArticles } from '~/server/db/articles';
import { deleteCandidates, getCandidatesByIds } from '~/server/db/candidates';
import { runCollectPipeline } from '~/server/services/collect-pipeline';

export default defineEventHandler(async event => {
    const body = await readBody<{ ids: string[] }>(event);

    if (!body?.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'ids array is required' });
    }

    // 1. Read candidates
    const candidates = getCandidatesByIds(body.ids);
    if (candidates.length === 0) {
        return { collected: 0, pipeline_started: false };
    }

    // 2. Convert to article rows and insert into articles table
    const articleRows: ArticleRow[] = candidates.map(c => ({
        id: c.id,
        fakeid: c.fakeid,
        aid: c.aid,
        title: c.title,
        link: c.link,
        digest: c.digest,
        cover: c.cover,
        create_time: c.create_time,
        update_time: c.update_time,
        is_deleted: 0,
        raw_json: c.raw_json,
    }));

    const newCount = upsertArticles(articleRows);

    // 3. Remove from candidates
    deleteCandidates(body.ids);

    // 4. Start async pipeline (don't await)
    runCollectPipeline(articleRows).catch(err => {
        console.error('[collect] Pipeline error:', err?.message);
    });

    return { collected: newCount, pipeline_started: true };
});
