import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildCandidateArticleRows } from '../shared/utils/candidate-articles.ts';
import { getCandidateSourceLabel } from '../shared/utils/candidate-sources.ts';

const now = 1710000300;

function createArticle(aid: string, createTime = 1710000000) {
    return {
        aid,
        title: `title-${aid}`,
        link: `https://mp.weixin.qq.com/s/${aid}`,
        digest: `digest-${aid}`,
        cover: `https://example.com/${aid}.png`,
        create_time: createTime,
        update_time: createTime + 1,
        is_deleted: 0,
    };
}

async function loadDbModules(dbPath: string) {
    (globalThis as any).useRuntimeConfig = () => ({ dbPath });

    const candidatesModule = await import('../server/db/candidates.ts');
    const dbModule = await import('../server/db/index.ts');

    return {
        ...candidatesModule,
        ...dbModule,
    };
}

test('buildCandidateArticleRows marks foreground account sync rows as search candidates', () => {
    const rows = buildCandidateArticleRows(
        {
            fakeid: 'fakeid-1',
            nickname: '测试公众号',
            round_head_img: 'https://example.com/avatar.png',
        },
        [createArticle('aid-1')],
        'search',
        now
    );

    assert.deepEqual(rows, [
        {
            id: 'fakeid-1:aid-1',
            fakeid: 'fakeid-1',
            aid: 'aid-1',
            title: 'title-aid-1',
            link: 'https://mp.weixin.qq.com/s/aid-1',
            digest: 'digest-aid-1',
            cover: 'https://example.com/aid-1.png',
            create_time: 1710000000,
            update_time: 1710000001,
            source: 'search',
            raw_json: JSON.stringify({
                aid: 'aid-1',
                title: 'title-aid-1',
                link: 'https://mp.weixin.qq.com/s/aid-1',
                digest: 'digest-aid-1',
                cover: 'https://example.com/aid-1.png',
                create_time: 1710000000,
                update_time: 1710000001,
                is_deleted: 0,
                accountName: '测试公众号',
                round_head_img: 'https://example.com/avatar.png',
            }),
            fetched_at: now,
        },
    ]);
});

test('single article discovery candidates use a readable source label', () => {
    assert.equal(getCandidateSourceLabel('single'), '单篇发现');
});

test('candidate account summaries fall back to foreground sync metadata when account is not watched', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');

    try {
        const { upsertCandidates, getCandidateAccountSummaries, closeDb } = await loadDbModules(dbPath);
        const rows = buildCandidateArticleRows(
            {
                fakeid: 'fakeid-1',
                nickname: '测试公众号',
                round_head_img: 'https://example.com/avatar.png',
            },
            [createArticle('aid-1')],
            'search',
            now
        );

        upsertCandidates(rows);

        assert.deepEqual(getCandidateAccountSummaries(), [
            {
                fakeid: 'fakeid-1',
                nickname: '测试公众号',
                round_head_img: 'https://example.com/avatar.png',
                candidate_count: 1,
                latest_create_time: 1710000000,
            },
        ]);

        closeDb();
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});

test('deleteCandidatesByFakeid removes foreground sync candidates for an account', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'wechat-article-exporter-'));
    const dbPath = join(tempDir, 'db.sqlite');

    try {
        const { upsertCandidates, deleteCandidatesByFakeid, getCandidateCount, closeDb } = await loadDbModules(dbPath);
        const rows = buildCandidateArticleRows(
            {
                fakeid: 'fakeid-1',
                nickname: '测试公众号',
                round_head_img: '',
            },
            [createArticle('aid-1'), createArticle('aid-2')],
            'search',
            now
        );

        upsertCandidates(rows);

        assert.equal(deleteCandidatesByFakeid('fakeid-1'), 2);
        assert.equal(getCandidateCount('fakeid-1'), 0);

        closeDb();
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});
