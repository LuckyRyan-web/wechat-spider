import assert from 'node:assert/strict';
import test from 'node:test';
import {
    collectMarkdownImageResources,
    renderMarkdownFromHtml,
    rewriteHtmlImageSources,
} from '../shared/utils/markdown-export.ts';

test('renderMarkdownFromHtml keeps remote image urls by default', () => {
    const html = `
    <article>
      <h1>标题</h1>
      <p>正文</p>
      <img data-src="https://mmbiz.qpic.cn/example/0?wx_fmt=png" alt="配图">
    </article>
  `;

    const markdown = renderMarkdownFromHtml(html);

    assert.match(markdown, /# 标题/);
    assert.match(markdown, /!\[配图\]\(https:\/\/mmbiz\.qpic\.cn\/example\/0\?wx_fmt=png\)/);
});

test('rewriteHtmlImageSources rewrites markdown image resources to local assets', () => {
    const html = `
    <article>
      <img data-src="https://mmbiz.qpic.cn/example/0?wx_fmt=png" alt="配图">
      <img src="data:image/svg+xml,%3Csvg%3E" alt="inline icon">
    </article>
  `;
    const resources = collectMarkdownImageResources(html);

    assert.deepEqual(resources, ['https://mmbiz.qpic.cn/example/0?wx_fmt=png']);

    const rewrittenHtml = rewriteHtmlImageSources(
        html,
        new Map([['https://mmbiz.qpic.cn/example/0?wx_fmt=png', './assets/001.png']])
    );
    const markdown = renderMarkdownFromHtml(rewrittenHtml);

    assert.match(markdown, /!\[配图\]\(\.\/assets\/001\.png\)/);
    assert.doesNotMatch(markdown, /data:image/);
});
