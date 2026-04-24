import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAlbumCandidateArticleRows } from '../shared/utils/album-candidate-articles.ts';

const fetchedAt = 1710000300;

test('buildAlbumCandidateArticleRows maps album articles into candidate rows', () => {
    const rows = buildAlbumCandidateArticleRows(
        {
            fakeid: 'fakeid-1',
            nickname: '合集公众号',
            round_head_img: 'https://example.com/avatar.png',
        },
        {
            id: 'album-1',
            title: '专题合集',
        },
        [
            {
                key: 'key-1',
                msgid: '1001',
                itemidx: '2',
                title: '合集文章',
                url: 'https://mp.weixin.qq.com/s/example',
                cover_img_1_1: 'https://example.com/cover.png',
                create_time: '1710000000',
                is_pay_subscribe: '0',
                is_read: '0',
                item_show_type: '0',
                tts_is_ban: '0',
                user_read_status: '0',
            },
        ],
        fetchedAt
    );

    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], {
        id: 'fakeid-1:1001_2',
        fakeid: 'fakeid-1',
        aid: '1001_2',
        title: '合集文章',
        link: 'https://mp.weixin.qq.com/s/example',
        digest: '',
        cover: 'https://example.com/cover.png',
        create_time: 1710000000,
        update_time: 1710000000,
        source: 'album',
        raw_json: JSON.stringify({
            aid: '1001_2',
            title: '合集文章',
            link: 'https://mp.weixin.qq.com/s/example',
            digest: '',
            cover: 'https://example.com/cover.png',
            create_time: 1710000000,
            update_time: 1710000000,
            is_deleted: 0,
            album_id: 'album-1',
            album_title: '专题合集',
            appmsgid: 1001,
            itemidx: 2,
            cover_img: 'https://example.com/cover.png',
            accountName: '合集公众号',
            round_head_img: 'https://example.com/avatar.png',
        }),
        fetched_at: fetchedAt,
    });
});
