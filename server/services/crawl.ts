import * as cheerio from 'cheerio';
import { getWatchArticleListIntervalMs, getWatchHtmlFetchIntervalMs } from '#shared/utils/sync-intervals';
import { type ArticleRow, getLatestArticleTime, upsertArticles } from '~/server/db/articles';
import { getArticlesWithoutHtml, upsertArticleHtml } from '~/server/db/html';
import { getWatchArticleListIntervalSeconds, getWatchHtmlFetchIntervalSeconds } from '~/server/db/settings';
import { createTaskRun, updateTaskRun } from '~/server/db/tasks';
import type { AppMsgEx, PublishInfo, PublishPage } from '~/types/types';
import { downloadAndSaveImage } from './images';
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
    options: { watchArticleListIntervalSeconds?: number | string; watchHtmlFetchIntervalSeconds?: number | string } = {}
): Promise<{ newArticles: number; newHtml: number; error?: string }> {
    // Validate session
    const cookie = await getActiveCookie();
    const token = await getActiveToken();
    if (!cookie || !token) {
        return { newArticles: 0, newHtml: 0, error: 'No active session — cookie or token missing' };
    }

    // Create task run record
    const taskId = createTaskRun({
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
            options.watchArticleListIntervalSeconds ?? getWatchArticleListIntervalSeconds()
        );
        const htmlFetchIntervalMs = getWatchHtmlFetchIntervalMs(
            options.watchHtmlFetchIntervalSeconds ?? getWatchHtmlFetchIntervalSeconds()
        );

        // Phase 1: Fetch article list (incremental)
        const newArticles = await fetchArticleList(fakeid, cookie, token, articleListIntervalMs);

        // Phase 2: Fetch HTML for articles that don't have it yet
        const newHtml = await fetchMissingHtml(fakeid, htmlFetchIntervalMs);

        // Update task run
        const result = JSON.stringify({ new_articles: newArticles, new_html: newHtml });
        updateTaskRun(taskId, {
            status: 'completed',
            finished_at: Math.floor(Date.now() / 1000),
            result,
        });

        console.log(`[crawl] ${fakeid}: ${newArticles} new articles, ${newHtml} new HTML`);
        return { newArticles, newHtml };
    } catch (err: any) {
        const errorMsg = err?.message || String(err);
        updateTaskRun(taskId, {
            status: 'failed',
            finished_at: Math.floor(Date.now() / 1000),
            error: errorMsg,
        });
        console.error(`[crawl] ${fakeid} failed:`, errorMsg);
        return { newArticles: 0, newHtml: 0, error: errorMsg };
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
    const latestTime = getLatestArticleTime(fakeid);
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

        // Check for session expiry
        if (data.base_resp?.ret === 200003) {
            throw new Error('Session expired (200003)');
        }

        if (data.base_resp?.ret !== 0) {
            throw new Error(`WeChat API error: ${data.base_resp?.ret} ${data.base_resp?.err_msg}`);
        }

        const publishPage: PublishPage = JSON.parse(data.publish_page);
        const publishList = publishPage.publish_list.filter(item => !!item.publish_info);

        if (publishList.length === 0) {
            break; // No more articles
        }

        // Parse articles and convert to DB rows
        const articleRows: ArticleRow[] = [];
        let reachedExisting = false;

        for (const item of publishList) {
            const publishInfo: PublishInfo = JSON.parse(item.publish_info);
            for (const article of publishInfo.appmsgex) {
                // If we've reached articles we already have, stop
                if (latestTime > 0 && article.create_time <= latestTime) {
                    reachedExisting = true;
                    break;
                }

                articleRows.push(appMsgExToRow(fakeid, article));
            }
            if (reachedExisting) break;
        }

        if (articleRows.length > 0) {
            totalNew += upsertArticles(articleRows);
        }

        if (reachedExisting) {
            break; // Done — reached existing data
        }

        begin += ARTICLE_PAGE_SIZE;

        // Rate limiting: wait between API calls to avoid triggering WeChat rate limits.
        await wait(crawlIntervalMs);
    }

    return totalNew;
}

/**
 * Fetch HTML content for articles that don't have it yet.
 * Server-side: no CORS proxy needed, fetch directly.
 */
async function fetchMissingHtml(fakeid: string, crawlIntervalMs: number): Promise<number> {
    const missing = getArticlesWithoutHtml(fakeid, 50);

    let fetched = 0;
    for (const { link, title } of missing) {
        try {
            const response = await fetch(link, {
                headers: {
                    'User-Agent': USER_AGENT,
                    Referer: 'https://mp.weixin.qq.com/',
                },
            });

            if (!response.ok) {
                console.warn(`[crawl] HTML fetch failed for ${link}: HTTP ${response.status}`);
                continue;
            }

            const html = await response.text();

            // Download images and replace URLs in HTML
            const processedHtml = await processArticleImages(html, fakeid);

            upsertArticleHtml({
                url: link,
                fakeid,
                title,
                html: processedHtml,
                fetched_at: Math.floor(Date.now() / 1000),
            });
            fetched++;
        } catch (err: any) {
            console.warn(`[crawl] HTML fetch error for ${link}:`, err?.message);
        } finally {
            // Rate limiting: wait between article HTML fetches.
            await wait(crawlIntervalMs);
        }
    }

    return fetched;
}

/**
 * Convert WeChat AppMsgEx to our ArticleRow format.
 */
function appMsgExToRow(fakeid: string, article: AppMsgEx): ArticleRow {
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
        is_deleted: article.is_deleted ? 1 : 0,
        raw_json: JSON.stringify(article),
    };
}

/**
 * Download images from article HTML, save to local filesystem,
 * and replace image URLs in HTML with local paths.
 */
async function processArticleImages(html: string, fakeid: string): Promise<string> {
    const $ = cheerio.load(html);

    // Collect all WeChat CDN images
    const imageEntries: { el: cheerio.Cheerio<cheerio.Element>; url: string }[] = [];
    $('img').each((_, el) => {
        const $el = $(el);
        const src = $el.attr('data-src') || $el.attr('src');
        if (src && src.includes('mmbiz.qpic.cn')) {
            imageEntries.push({ el: $el, url: src });
        }
    });

    if (imageEntries.length === 0) {
        return html;
    }

    console.log(`[crawl] Processing ${imageEntries.length} images for ${fakeid}`);

    for (const { el, url } of imageEntries) {
        const result = await downloadAndSaveImage(url, fakeid);
        if (result) {
            el.attr('src', `/_images/${fakeid}/${result.filename}`);
            el.removeAttr('data-src');
        }

        // Rate limiting between image downloads
        await wait(500);
    }

    return $.html();
}
