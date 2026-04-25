import { getWatchArticleListIntervalMs } from '#shared/utils/sync-intervals';
import { getLatestArticleTime } from '~/server/repositories/articles';
import { type CandidateRow, getLatestCandidateTime, upsertCandidates } from '~/server/repositories/candidates';
import { getWatchArticleListIntervalSeconds } from '~/server/repositories/settings';
import { createTaskRun, updateTaskRun } from '~/server/repositories/tasks';
import type { AppMsgEx, PublishInfo, PublishPage } from '~/types/types';
import { getActiveCookie, getActiveToken } from './session';

const USER_AGENT =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36 WAE/1.0';
const ARTICLE_PAGE_SIZE = 20;

function wait(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Crawl articles for a specific account.
 * Returns a summary of what was crawled.
 */
export async function crawlAccount(
    fakeid: string,
    options: { watchArticleListIntervalSeconds?: number | string } = {}
): Promise<{ newCandidates: number; error?: string }> {
    const cookie = await getActiveCookie();
    const token = await getActiveToken();
    if (!cookie || !token) {
        return { newCandidates: 0, error: 'No active session — cookie or token missing' };
    }

    const taskId = await createTaskRun({
        fakeid,
        type: 'crawl',
        status: 'running',
        started_at: Math.floor(Date.now() / 1000),
        finished_at: null,
        result: null,
        error: null,
    });

    try {
        const articleListIntervalMs = getWatchArticleListIntervalMs(
            options.watchArticleListIntervalSeconds ?? (await getWatchArticleListIntervalSeconds())
        );

        const newCandidates = await fetchArticleList(fakeid, cookie, token, articleListIntervalMs);

        const result = JSON.stringify({ new_candidates: newCandidates });
        await updateTaskRun(taskId, {
            status: 'completed',
            finished_at: Math.floor(Date.now() / 1000),
            result,
        });

        console.log(`[crawl] ${fakeid}: ${newCandidates} new candidates`);
        return { newCandidates };
    } catch (err: any) {
        const errorMsg = err?.message || String(err);
        await updateTaskRun(taskId, {
            status: 'failed',
            finished_at: Math.floor(Date.now() / 1000),
            error: errorMsg,
        });
        console.error(`[crawl] ${fakeid} failed:`, errorMsg);
        return { newCandidates: 0, error: errorMsg };
    }
}

/**
 * Fetch article list from WeChat MP API. Incremental: stops when reaching already-known articles.
 */
async function fetchArticleList(
    fakeid: string,
    cookie: string,
    token: string,
    crawlIntervalMs: number
): Promise<number> {
    const candidateLatest = await getLatestCandidateTime(fakeid);
    const articleLatest = await getLatestArticleTime(fakeid);
    const latestTime = Math.max(candidateLatest, articleLatest);

    let begin = 0;
    let totalNew = 0;

    while (true) {
        const response = await fetch(
            'https://mp.weixin.qq.com/cgi-bin/appmsgpublish?' +
                new URLSearchParams({
                    sub: 'list',
                    search_field: 'null',
                    begin: String(begin),
                    count: String(ARTICLE_PAGE_SIZE),
                    query: '',
                    fakeid: fakeid,
                    type: '101_1',
                    free_publish_type: '1',
                    sub_action: 'list_ex',
                    token: token,
                    lang: 'zh_CN',
                    f: 'json',
                    ajax: '1',
                }),
            {
                headers: {
                    Cookie: cookie,
                    Referer: 'https://mp.weixin.qq.com/',
                    Origin: 'https://mp.weixin.qq.com',
                    'User-Agent': USER_AGENT,
                },
            }
        );

        const data = await response.json();

        if (data.base_resp?.ret === 200003) {
            throw new Error('Session expired (200003)');
        }

        if (data.base_resp?.ret !== 0) {
            throw new Error(`WeChat API error: ${data.base_resp?.ret} ${data.base_resp?.err_msg}`);
        }

        const publishPage: PublishPage = JSON.parse(data.publish_page);
        const publishList = publishPage.publish_list.filter(item => !!item.publish_info);

        if (publishList.length === 0) {
            break;
        }

        const candidateRows: CandidateRow[] = [];
        let reachedExisting = false;

        for (const item of publishList) {
            const publishInfo: PublishInfo = JSON.parse(item.publish_info);
            for (const article of publishInfo.appmsgex) {
                if (latestTime > 0 && article.create_time <= latestTime) {
                    reachedExisting = true;
                    break;
                }

                candidateRows.push(appMsgExToCandidateRow(fakeid, article));
            }
            if (reachedExisting) break;
        }

        if (candidateRows.length > 0) {
            totalNew += await upsertCandidates(candidateRows);
        }

        if (reachedExisting) {
            break;
        }

        begin += ARTICLE_PAGE_SIZE;
        await wait(crawlIntervalMs);
    }

    return totalNew;
}

function appMsgExToCandidateRow(fakeid: string, article: AppMsgEx): CandidateRow {
    return {
        id: `${fakeid}:${article.aid}`,
        fakeid,
        aid: article.aid,
        title: article.title || '',
        link: article.link || '',
        digest: article.digest || '',
        cover: article.cover || '',
        create_time: article.create_time || 0,
        update_time: article.update_time || 0,
        source: 'watch',
        raw_json: JSON.stringify(article),
        fetched_at: Math.floor(Date.now() / 1000),
    };
}
