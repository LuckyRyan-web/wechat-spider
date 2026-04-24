import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

function createArticle(fakeid: string, aid: string, createTime: number) {
    return {
        id: `${fakeid}:${aid}`,
        fakeid,
        aid,
        title: `${fakeid}-${aid}`,
        link: `https://example.com/${fakeid}/${aid}`,
        digest: '',
        cover: '',
        create_time: createTime,
        update_time: createTime,
        is_deleted: 0,
        raw_json: '{}',
    };
}

function createArticleWithRawData(fakeid: string, aid: string, createTime: number, rawData: Record<string, unknown>) {
    return {
        ...createArticle(fakeid, aid, createTime),
        title: String(rawData.title || `${fakeid}-${aid}`),
        raw_json: JSON.stringify(rawData),
    };
}

function insertArticleHtml(getDb: () => any, url: string, fakeid: string, title = 'html-title', html?: string) {
    getDb()
        .prepare(
            `INSERT INTO article_html (url, fakeid, title, html, fetched_at)
       VALUES (?, ?, ?, ?, ?)`
        )
        .run(url, fakeid, title, html || `<p>${title}</p>`, 1710000000);
}

function insertArticleAnalysis(getDb: () => any, url: string, type: string) {
    getDb()
        .prepare(
            `INSERT INTO article_analysis (url, analysis_type, result, model, provider, tokens_used, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(url, type, '{"ok":true}', 'test-model', 'test-provider', 1, 1710000000);
}

async function loadDbModules(dbPath: string) {
    (globalThis as any).useRuntimeConfig = () => ({ dbPath });

    const articlesModule = await import('../server/db/articles.ts');
    const watchModule = await import('../server/db/watch.ts');
    const dbModule = await import('../server/db/index.ts');

    return {
        ...articlesModule,
        ...watchModule,
        ...dbModule,
    };
}

test('getArticleAccountSummaries falls back to article fakeid when watch accounts are empty', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');

    try {
        const { upsertArticles, getArticleAccountSummaries, closeDb } = await loadDbModules(dbPath);

        assert.equal(typeof getArticleAccountSummaries, 'function');

        upsertArticles([
            createArticle('fakeid-1', 'aid-1', 1710000000),
            createArticle('fakeid-1', 'aid-2', 1710000100),
            createArticle('fakeid-2', 'aid-3', 1710000200),
        ]);

        assert.deepEqual(getArticleAccountSummaries(), [
            {
                fakeid: 'fakeid-2',
                nickname: 'fakeid-2',
                round_head_img: '',
                article_count: 1,
                latest_create_time: 1710000200,
                latest_title: 'fakeid-2-aid-3',
                latest_author_name: '',
            },
            {
                fakeid: 'fakeid-1',
                nickname: 'fakeid-1',
                round_head_img: '',
                article_count: 2,
                latest_create_time: 1710000100,
                latest_title: 'fakeid-1-aid-2',
                latest_author_name: '',
            },
        ]);

        closeDb();
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});

test('getArticleAccountSummaries prefers watch account metadata when available', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');

    try {
        const { upsertArticles, upsertWatchAccount, getArticleAccountSummaries, closeDb } = await loadDbModules(dbPath);

        assert.equal(typeof getArticleAccountSummaries, 'function');

        upsertArticles([createArticle('fakeid-1', 'aid-1', 1710000000)]);
        upsertWatchAccount({
            fakeid: 'fakeid-1',
            nickname: '测试公众号',
            round_head_img: 'https://example.com/avatar.png',
            enabled: 1,
            crawl_cron: '0 20 * * *',
            analyze_cron: '0 22 * * *',
            created_at: 1710000000,
            updated_at: 1710000000,
        });

        assert.deepEqual(getArticleAccountSummaries(), [
            {
                fakeid: 'fakeid-1',
                nickname: '测试公众号',
                round_head_img: 'https://example.com/avatar.png',
                article_count: 1,
                latest_create_time: 1710000000,
                latest_title: 'fakeid-1-aid-1',
                latest_author_name: '',
            },
        ]);

        closeDb();
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});

test('getArticleAccountSummaries uses latest article metadata as readable fallback labels', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');

    try {
        const { upsertArticles, getArticleAccountSummaries, closeDb } = await loadDbModules(dbPath);

        upsertArticles([
            createArticleWithRawData('fakeid-1', 'aid-1', 1710000000, {
                title: '旧文章标题',
                author_name: '旧作者',
            }),
            createArticleWithRawData('fakeid-1', 'aid-2', 1710000100, {
                title: '最新文章标题',
                author_name: '可读作者',
            }),
        ]);

        assert.deepEqual(getArticleAccountSummaries(), [
            {
                fakeid: 'fakeid-1',
                nickname: '可读作者',
                round_head_img: '',
                article_count: 2,
                latest_create_time: 1710000100,
                latest_title: '最新文章标题',
                latest_author_name: '可读作者',
            },
        ]);

        closeDb();
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});

test('getArticleAccountSummaries uses downloaded HTML account name as readable fallback label', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');

    try {
        const { upsertArticles, getArticleAccountSummaries, getDb, closeDb } = await loadDbModules(dbPath);

        const article = createArticleWithRawData('SINGLE_ARTICLE_FAKEID', 'aid-1', 1710000000, {
            title: '最新文章标题',
            author_name: '--',
        });
        upsertArticles([article]);
        insertArticleHtml(
            getDb,
            article.link,
            'real-fakeid',
            'HTML 标题',
            '<html><body><span id="js_name"> 字节前端 </span></body></html>'
        );

        assert.deepEqual(getArticleAccountSummaries(), [
            {
                fakeid: 'real-fakeid',
                nickname: '字节前端',
                round_head_img: '',
                article_count: 1,
                latest_create_time: 1710000000,
                latest_title: '最新文章标题',
                latest_author_name: '字节前端',
            },
        ]);

        closeDb();
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});

test('article list queries use downloaded HTML metadata when article row still has placeholders', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');

    try {
        const {
            upsertArticles,
            getAllArticles,
            getArticlesByFakeid,
            getArticleCount,
            getArticleAccountSummaries,
            getDb,
            closeDb,
        } = await loadDbModules(dbPath);

        const article = {
            ...createArticle('SINGLE_ARTICLE_FAKEID', 'aid-1', 1710000000),
            title: '未命名文章',
        };
        upsertArticles([article]);
        insertArticleHtml(getDb, article.link, 'real-fakeid', '真实文章标题');

        const allArticles = getAllArticles();
        assert.equal(allArticles[0].title, '真实文章标题');
        assert.equal(allArticles[0].fakeid, 'real-fakeid');
        assert.equal(allArticles[0].has_html, 1);
        assert.equal(getArticleCount('real-fakeid'), 1);
        assert.equal(getArticlesByFakeid('real-fakeid')[0].title, '真实文章标题');
        assert.equal(getArticleAccountSummaries()[0].fakeid, 'real-fakeid');
        assert.equal(getArticleAccountSummaries()[0].latest_title, '真实文章标题');

        closeDb();
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});

test('single article rows stay out of synced article account queries', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');

    try {
        const {
            upsertArticles,
            getAllArticles,
            getAllArticleCount,
            getArticlesByFakeid,
            getArticleCount,
            getLatestArticleTime,
            getArticleAccountSummaries,
            getSingleArticles,
            getSingleArticleCount,
            getDb,
            closeDb,
        } = await loadDbModules(dbPath);

        const syncedArticle = createArticle('real-fakeid', 'aid-synced', 1710000000);
        const singleArticle = createArticleWithRawData('SINGLE_ARTICLE_FAKEID', 'aid-single', 1710000200, {
            title: '单篇文章标题',
            _single: true,
        });

        upsertArticles([syncedArticle, singleArticle]);
        insertArticleHtml(getDb, singleArticle.link, 'real-fakeid', '单篇 HTML 标题');

        assert.deepEqual(
            getAllArticles().map(article => article.link),
            [syncedArticle.link]
        );
        assert.equal(getAllArticleCount(), 1);
        assert.deepEqual(
            getArticlesByFakeid('real-fakeid').map(article => article.link),
            [syncedArticle.link]
        );
        assert.equal(getArticleCount('real-fakeid'), 1);
        assert.equal(getLatestArticleTime('real-fakeid'), syncedArticle.create_time);
        assert.deepEqual(getArticleAccountSummaries(), [
            {
                fakeid: 'real-fakeid',
                nickname: 'real-fakeid',
                round_head_img: '',
                article_count: 1,
                latest_create_time: syncedArticle.create_time,
                latest_title: syncedArticle.title,
                latest_author_name: '',
            },
        ]);

        assert.equal(getSingleArticleCount(), 1);
        const singleRows = getSingleArticles();
        assert.equal(singleRows.length, 1);
        assert.equal(singleRows[0].link, singleArticle.link);
        assert.equal(singleRows[0].fakeid, 'real-fakeid');
        assert.equal(singleRows[0].title, '单篇文章标题');

        closeDb();
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});

test('article list queries expose analysis status and apply html and analysis filters', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');
    let closeDb: (() => void) | undefined;

    try {
        const modules = await loadDbModules(dbPath);
        closeDb = modules.closeDb;
        const { upsertArticles, getAllArticles, getArticlesByFakeid, getAllArticleCount, getArticleCount, getDb } =
            modules;

        const analyzedWithHtml = createArticle('fakeid-1', 'aid-1', 1710000000);
        const htmlOnly = createArticle('fakeid-1', 'aid-2', 1710000100);
        const missingEverything = createArticle('fakeid-1', 'aid-3', 1710000200);
        upsertArticles([analyzedWithHtml, htmlOnly, missingEverything]);
        insertArticleHtml(getDb, analyzedWithHtml.link, analyzedWithHtml.fakeid, analyzedWithHtml.title);
        insertArticleHtml(getDb, htmlOnly.link, htmlOnly.fakeid, htmlOnly.title);
        insertArticleAnalysis(getDb, analyzedWithHtml.link, 'summary');

        assert.deepEqual(
            getAllArticles(100, 0, { hasHtml: true }).map(article => article.link),
            [htmlOnly.link, analyzedWithHtml.link]
        );
        assert.deepEqual(
            getAllArticles(100, 0, { hasHtml: false }).map(article => article.link),
            [missingEverything.link]
        );
        assert.deepEqual(
            getArticlesByFakeid('fakeid-1', 100, 0, { hasAnalysis: true }).map(article => article.link),
            [analyzedWithHtml.link]
        );
        assert.deepEqual(
            getArticlesByFakeid('fakeid-1', 100, 0, { hasHtml: true, hasAnalysis: false }).map(article => article.link),
            [htmlOnly.link]
        );
        assert.equal(getAllArticleCount({ hasHtml: true }), 2);
        assert.equal(getArticleCount('fakeid-1', { hasAnalysis: false }), 2);
        assert.equal(getAllArticles(100, 0, { hasAnalysis: true })[0].has_analysis, 1);
        assert.equal(getAllArticles(100, 0, { hasAnalysis: false })[0].has_analysis, 0);
    } finally {
        closeDb?.();
        rmSync(tempDir, { recursive: true, force: true });
    }
});

test('deleteArticlesWithRelatedData removes article, html, and analysis for a single link', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');

    try {
        const { upsertArticles, deleteArticlesWithRelatedData, getDb, closeDb } = await loadDbModules(dbPath);

        assert.equal(typeof deleteArticlesWithRelatedData, 'function');

        const article = createArticle('fakeid-1', 'aid-1', 1710000000);
        upsertArticles([article]);
        insertArticleHtml(getDb, article.link, article.fakeid, article.title);
        insertArticleAnalysis(getDb, article.link, 'summary');
        insertArticleAnalysis(getDb, article.link, 'classification');

        const deletedCount = deleteArticlesWithRelatedData([article.link]);

        assert.equal(deletedCount, 1);
        assert.equal(
            getDb().prepare('SELECT COUNT(*) AS count FROM articles WHERE link = ?').get(article.link).count,
            0
        );
        assert.equal(
            getDb().prepare('SELECT COUNT(*) AS count FROM article_html WHERE url = ?').get(article.link).count,
            0
        );
        assert.equal(
            getDb().prepare('SELECT COUNT(*) AS count FROM article_analysis WHERE url = ?').get(article.link).count,
            0
        );

        closeDb();
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});

test('deleteArticlesWithRelatedData removes multiple selected articles in one call', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');

    try {
        const { upsertArticles, deleteArticlesWithRelatedData, getDb, closeDb } = await loadDbModules(dbPath);

        assert.equal(typeof deleteArticlesWithRelatedData, 'function');

        const first = createArticle('fakeid-1', 'aid-1', 1710000000);
        const second = createArticle('fakeid-1', 'aid-2', 1710000100);
        const untouched = createArticle('fakeid-2', 'aid-3', 1710000200);

        upsertArticles([first, second, untouched]);
        insertArticleHtml(getDb, first.link, first.fakeid, first.title);
        insertArticleHtml(getDb, second.link, second.fakeid, second.title);
        insertArticleHtml(getDb, untouched.link, untouched.fakeid, untouched.title);
        insertArticleAnalysis(getDb, first.link, 'summary');
        insertArticleAnalysis(getDb, second.link, 'summary');
        insertArticleAnalysis(getDb, untouched.link, 'summary');

        const deletedCount = deleteArticlesWithRelatedData([first.link, second.link]);

        assert.equal(deletedCount, 2);
        assert.equal(getDb().prepare('SELECT COUNT(*) AS count FROM articles').get().count, 1);
        assert.equal(getDb().prepare('SELECT COUNT(*) AS count FROM article_html').get().count, 1);
        assert.equal(getDb().prepare('SELECT COUNT(*) AS count FROM article_analysis').get().count, 1);
        assert.equal(
            getDb().prepare('SELECT COUNT(*) AS count FROM articles WHERE link = ?').get(untouched.link).count,
            1
        );

        closeDb();
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});
