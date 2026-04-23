import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
    DEFAULT_ACCOUNT_SYNC_SECONDS,
    DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS,
    DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS,
    getAccountSyncIntervalMs,
    getWatchArticleListIntervalMs,
    getWatchHtmlFetchIntervalMs,
    normalizeSyncIntervalSeconds,
} from '../shared/utils/sync-intervals.ts';

const accountVue = readFileSync(new URL('../pages/dashboard/account.vue', import.meta.url), 'utf8');
const miscVue = readFileSync(new URL('../components/setting/Misc.vue', import.meta.url), 'utf8');
const crawlService = readFileSync(new URL('../server/services/crawl.ts', import.meta.url), 'utf8');

test('sync interval settings normalize invalid values to safe defaults', () => {
    assert.equal(DEFAULT_ACCOUNT_SYNC_SECONDS, 3);
    assert.equal(DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS, 2);
    assert.equal(DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS, 2);
    assert.equal(normalizeSyncIntervalSeconds('5', DEFAULT_ACCOUNT_SYNC_SECONDS), 5);
    assert.equal(normalizeSyncIntervalSeconds(0, DEFAULT_ACCOUNT_SYNC_SECONDS), DEFAULT_ACCOUNT_SYNC_SECONDS);
    assert.equal(
        normalizeSyncIntervalSeconds('', DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS),
        DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS
    );
    assert.equal(
        normalizeSyncIntervalSeconds(-1, DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS),
        DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS
    );
    assert.equal(getAccountSyncIntervalMs('4'), 4000);
    assert.equal(getWatchArticleListIntervalMs('6'), 6000);
    assert.equal(getWatchHtmlFetchIntervalMs('8'), 8000);
});

test('manual account sync waits before every article list request', () => {
    const waitIndex = accountVue.indexOf('await waitForAccountSyncInterval()');
    const requestIndex = accountVue.indexOf('getArticleList(account, begin)');

    assert.ok(waitIndex >= 0, 'account sync should wait using accountSyncSeconds');
    assert.ok(requestIndex >= 0, 'account sync should request article pages');
    assert.ok(waitIndex < requestIndex, 'the wait must happen before the request so first-page sync is throttled too');
});

test('settings UI exposes separate background list and html intervals', () => {
    assert.match(miscVue, /watchArticleListIntervalSeconds/);
    assert.match(miscVue, /watchHtmlFetchIntervalSeconds/);
    assert.match(miscVue, /\/api\/settings\/sync/);
    assert.match(miscVue, /后台文章目录同步间隔/);
    assert.match(miscVue, /后台 HTML 正文抓取间隔/);
    assert.doesNotMatch(miscVue, /后台文章抓取间隔/);
});

test('background crawl uses separate persisted intervals for list pages and html fetches', () => {
    assert.match(crawlService, /getWatchArticleListIntervalSeconds/);
    assert.match(crawlService, /getWatchHtmlFetchIntervalSeconds/);
    assert.match(crawlService, /getWatchArticleListIntervalMs/);
    assert.match(crawlService, /getWatchHtmlFetchIntervalMs/);
    assert.match(crawlService, /fetchArticleList\(fakeid, cookie, token, articleListIntervalMs\)/);
    assert.match(crawlService, /fetchMissingHtml\(fakeid, htmlFetchIntervalMs\)/);
});
