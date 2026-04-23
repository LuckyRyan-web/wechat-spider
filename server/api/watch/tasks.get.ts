import { getTaskRuns } from '~/server/db/tasks';

export default defineEventHandler(event => {
    const query = getQuery<{ fakeid?: string; type?: string; limit?: string }>(event);
    const tasks = getTaskRuns({
        fakeid: query.fakeid,
        type: query.type,
        limit: Number(query.limit) || 50,
    });
    return { tasks };
});
