import assert from 'node:assert/strict';
import test from 'node:test';
import { getAddableWatchAccountCandidates } from '../shared/utils/watch-accounts.ts';

test('getAddableWatchAccountCandidates returns crawled article accounts that are not already watched', () => {
    const candidates = getAddableWatchAccountCandidates(
        [
            {
                fakeid: 'fakeid-1',
                nickname: '账号一',
                round_head_img: '',
                article_count: 3,
                latest_create_time: 1710000000,
            },
            {
                fakeid: 'fakeid-2',
                nickname: '账号二',
                round_head_img: 'https://example.com/avatar.png',
                article_count: 5,
                latest_create_time: 1710000100,
            },
        ],
        [
            {
                fakeid: 'fakeid-1',
                nickname: '账号一',
                round_head_img: '',
            },
        ]
    );

    assert.deepEqual(candidates, [
        {
            fakeid: 'fakeid-2',
            nickname: '账号二',
            round_head_img: 'https://example.com/avatar.png',
            article_count: 5,
            latest_create_time: 1710000100,
        },
    ]);
});

test('getAddableWatchAccountCandidates ignores malformed article account rows', () => {
    const candidates = getAddableWatchAccountCandidates(
        [
            {
                fakeid: '',
                nickname: '',
                round_head_img: '',
                article_count: 0,
                latest_create_time: 0,
            },
            {
                fakeid: 'fakeid-1',
                nickname: '',
                round_head_img: '',
                article_count: 1,
                latest_create_time: 1710000000,
            },
        ],
        []
    );

    assert.deepEqual(candidates, [
        {
            fakeid: 'fakeid-1',
            nickname: '',
            round_head_img: '',
            article_count: 1,
            latest_create_time: 1710000000,
        },
    ]);
});
