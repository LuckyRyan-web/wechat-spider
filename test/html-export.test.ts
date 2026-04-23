import assert from 'node:assert/strict';
import test from 'node:test';
import { buildStandaloneHtmlDocument } from '../shared/utils/html-export.ts';

test('buildStandaloneHtmlDocument wraps article html as a standalone html document', () => {
    const html = buildStandaloneHtmlDocument('标题 <测试>', '<article><h1>标题</h1><p>正文</p></article>');

    assert.match(html, /^<!doctype html>/i);
    assert.match(html, /<meta charset="utf-8">/);
    assert.match(html, /<title>标题 &lt;测试&gt;<\/title>/);
    assert.match(html, /<article><h1>标题<\/h1><p>正文<\/p><\/article>/);
});

test('buildStandaloneHtmlDocument keeps existing full html documents unchanged', () => {
    const html = '<!DOCTYPE html><html><head><title>已有标题</title></head><body><article>正文</article></body></html>';

    assert.equal(buildStandaloneHtmlDocument('新标题', html), html);
});
