import { crawlAccount } from '~/server/services/crawl';
import { isSessionValid } from '~/server/services/session';

export default defineEventHandler(async event => {
    const body = await readBody<{ fakeid: string }>(event);
    if (!body?.fakeid) {
        throw createError({ statusCode: 400, statusMessage: 'fakeid is required' });
    }

    // Check session before crawling
    const valid = await isSessionValid();
    if (!valid) {
        throw createError({ statusCode: 401, statusMessage: 'Session expired. Please scan QR code to log in again.' });
    }

    const result = await crawlAccount(body.fakeid);
    return result;
});
