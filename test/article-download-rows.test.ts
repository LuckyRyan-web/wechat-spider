import assert from 'node:assert/strict';
import test from 'node:test';
import { mapServerArticleRowToDownloadRow } from '../shared/utils/article-download-rows.ts';

test('mapServerArticleRowToDownloadRow derives contentDownload only from sqlite has_html flag', () => {
    const row = mapServerArticleRowToDownloadRow({
        id: 'fakeid:aid-1',
        fakeid: 'fakeid',
        aid: 'aid-1',
        title: 'SQLite 标题',
        link: 'https://mp.weixin.qq.com/s/test',
        digest: '摘要',
        cover: 'https://example.com/cover.png',
        create_time: 1710000000,
        update_time: 1710000100,
        is_deleted: 0,
        has_html: 0,
        has_analysis: 0,
        raw_json: JSON.stringify({
            title: '旧本地标题',
            contentDownload: true,
            commentDownload: true,
            author_name: '作者',
            appmsgid: 123,
            itemidx: 2,
        }),
    });

    assert.equal(row.contentDownload, false);
    assert.equal(row.commentDownload, true);
    assert.equal(row.title, 'SQLite 标题');
    assert.equal(row.author_name, '作者');
    assert.equal(row.appmsgid, 123);
    assert.equal(row.itemidx, 2);
});

test('mapServerArticleRowToDownloadRow preserves full article fields from raw_json with sqlite overrides', () => {
    const row = mapServerArticleRowToDownloadRow({
        id: 'fakeid:aid-2',
        fakeid: 'fakeid',
        aid: 'aid-2',
        title: '真实标题',
        link: 'https://mp.weixin.qq.com/s/has-html',
        digest: 'SQLite 摘要',
        cover: 'https://example.com/sqlite-cover.png',
        create_time: 1710000000,
        update_time: 1710000100,
        is_deleted: 1,
        has_html: 1,
        has_analysis: 1,
        raw_json: JSON.stringify({
            album_id: 'album',
            appmsg_album_infos: [{ id: 'album-1', album_id: 1, tagSource: 1, title: '合集' }],
            appmsgid: 456,
            author_name: '作者',
            ban_flag: 0,
            checking: 0,
            copyright_stat: 1,
            copyright_type: 1,
            cover: 'https://example.com/raw-cover.png',
            has_red_packet_cover: 0,
            is_pay_subscribe: 0,
            item_show_type: 5,
            itemidx: 1,
            media_duration: '0:00',
            mediaapi_publish_status: 0,
            pic_cdn_url_1_1: '',
            pic_cdn_url_3_4: '',
            pic_cdn_url_16_9: '',
            pic_cdn_url_235_1: '',
        }),
    });

    assert.equal(row.contentDownload, true);
    assert.equal(row.is_deleted, true);
    assert.equal(row.title, '真实标题');
    assert.equal(row.digest, 'SQLite 摘要');
    assert.equal(row.cover, 'https://example.com/sqlite-cover.png');
    assert.equal(row.item_show_type, 5);
    assert.deepEqual(row.appmsg_album_infos, [{ id: 'album-1', album_id: 1, tagSource: 1, title: '合集' }]);
});
