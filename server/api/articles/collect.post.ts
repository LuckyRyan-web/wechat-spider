import { collectCandidatesToArticles } from '~/server/repositories/candidates';
import { runCollectPipeline } from '~/server/services/collect-pipeline';

const MAX_BATCH_SIZE = 500;

export default defineEventHandler(async event => {
    const body = await readBody<{ ids: string[] }>(event);

    if (!body?.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'ids array is required' });
    }

    if (body.ids.length > MAX_BATCH_SIZE) {
        throw createError({ statusCode: 400, statusMessage: `Maximum ${MAX_BATCH_SIZE} items per request` });
    }

    // Atomically move candidates to articles
    const { candidates, newCount } = await collectCandidatesToArticles(body.ids, rows =>
        rows.map(c => ({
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
        }))
    );

    if (candidates.length === 0) {
        return { collected: 0, pipeline_started: false };
    }

    // Start async pipeline (don't await)
    const articleRows = candidates.map(c => ({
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

    runCollectPipeline(articleRows).catch(err => {
        console.error('[collect] Pipeline error:', err?.message);
    });

    return { collected: newCount, pipeline_started: true };
});
