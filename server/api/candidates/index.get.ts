import { getCandidateCount, getCandidates } from '~/server/db/candidates';

export default defineEventHandler(event => {
    const query = getQuery<{ fakeid?: string; limit?: string; offset?: string }>(event);
    const fakeid = query.fakeid || undefined;
    const limit = Math.min(Number(query.limit) || 50, 200);
    const offset = Number(query.offset) || 0;

    const candidates = getCandidates(fakeid, limit, offset);
    const total = getCandidateCount(fakeid);

    return { candidates, total, limit, offset };
});
