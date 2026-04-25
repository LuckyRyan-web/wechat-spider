import { getTaskRuns } from '~/server/repositories/tasks';

export default defineEventHandler(async event => {
    const query = getQuery<{ fakeid?: string; type?: string; limit?: string }>(event);
    const tasks = await getTaskRuns({
        fakeid: query.fakeid,
        type: query.type,
        limit: Number(query.limit) || 50,
    });
    return { tasks };
});
