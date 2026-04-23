import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

async function loadModules(dbPath: string) {
    (globalThis as any).useRuntimeConfig = () => ({ dbPath });

    const dbModule = await import('../server/db/index.ts');
    const htmlModule = await import('../server/db/html.ts');
    const fetcherModule = await import('../server/utils/article-html-fetcher.ts');

    return {
        ...dbModule,
        ...htmlModule,
        ...fetcherModule,
    };
}

test('fetchAndSaveArticleHtml downloads valid article html with node fetch and stores it in sqlite', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');
    const html = `
    <html>
      <body>
        <div id="js_article"><div id="js_content">正文</div></div>
        <script>var comment_id = '12345' || '0';</script>
      </body>
    </html>
  `;

    try {
        const { fetchAndSaveArticleHtml, getArticleHtml, closeDb } = await loadModules(dbPath);
        const result = await fetchAndSaveArticleHtml(
            {
                url: 'https://mp.weixin.qq.com/s/test',
                fakeid: 'fakeid-1',
                title: '测试文章',
            },
            {
                fetcher: async () => new Response(html, { status: 200, headers: { 'content-type': 'text/html' } }),
                now: () => 1710000000,
            }
        );

        assert.deepEqual(result, {
            success: true,
            status: 'Success',
            comment_id: '12345',
        });
        assert.deepEqual(getArticleHtml('https://mp.weixin.qq.com/s/test'), {
            url: 'https://mp.weixin.qq.com/s/test',
            fakeid: 'fakeid-1',
            title: '测试文章',
            html,
            fetched_at: 1710000000,
        });

        closeDb();
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});

test('fetchAndSaveArticleHtml reports deleted articles without storing html cache', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');
    const html = `
    <html>
      <body>
        <div class="weui-msg"><div class="weui-msg__title">该内容已被发布者删除</div></div>
      </body>
    </html>
  `;

    try {
        const { fetchAndSaveArticleHtml, getArticleHtml, closeDb } = await loadModules(dbPath);
        const result = await fetchAndSaveArticleHtml(
            {
                url: 'https://mp.weixin.qq.com/s/deleted',
                fakeid: 'fakeid-1',
                title: '已删除文章',
            },
            {
                fetcher: async () => new Response(html, { status: 200, headers: { 'content-type': 'text/html' } }),
                now: () => 1710000000,
            }
        );

        assert.deepEqual(result, {
            success: false,
            status: 'Deleted',
            comment_id: null,
        });
        assert.equal(getArticleHtml('https://mp.weixin.qq.com/s/deleted'), undefined);

        closeDb();
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});
