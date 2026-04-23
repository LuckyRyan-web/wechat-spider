import assert from 'node:assert/strict';
import test from 'node:test';
import { buildHtmlDownloadLabel, getArticlesMissingHtml } from '../shared/utils/crawled-article-download.ts';

test('getArticlesMissingHtml returns only selected articles without html cache', () => {
    const articles = [
        { link: 'https://example.com/a', has_html: 1 },
        { link: 'https://example.com/b', has_html: 0 },
        { link: 'https://example.com/c', has_html: false },
    ];

    assert.deepEqual(getArticlesMissingHtml(articles), [articles[1], articles[2]]);
});

test('buildHtmlDownloadLabel shows idle and progress labels', () => {
    assert.equal(buildHtmlDownloadLabel(false, 0, 0), '下载 HTML');
    assert.equal(buildHtmlDownloadLabel(true, 1, 3), '下载 HTML 1/3');
    assert.equal(buildHtmlDownloadLabel(true, 0, 0), '下载 HTML');
});
