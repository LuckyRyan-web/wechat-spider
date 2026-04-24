import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const bizloginSource = readFileSync(new URL('../server/api/web/login/bizlogin.post.ts', import.meta.url), 'utf8');

test('bizlogin treats saved auth cookie as login success even when account info parsing is empty', () => {
    assert.doesNotMatch(
        bizloginSource,
        /if\s*\(\s*!nick_name\s*\)\s*\{[\s\S]*?err:\s*'获取公众号昵称失败，请稍后重试'[\s\S]*?\}/,
        'login should not fail after auth-key is saved only because nickname extraction returned empty'
    );
    assert.match(
        bizloginSource,
        /nickname:\s*nick_name\s*\|\|\s*'已登录公众号'/,
        'login response should fall back to a connected account label when nickname is unavailable'
    );
});

test('bizlogin returns a clean JSON response instead of forwarding upstream response headers', () => {
    assert.doesNotMatch(
        bizloginSource,
        /new Headers\(response\.headers\)/,
        'login should not copy WeChat upstream response headers onto the app JSON response'
    );
    assert.match(
        bizloginSource,
        /'Content-Type':\s*'application\/json;\s*charset=utf-8'/,
        'login should explicitly return JSON so the frontend request parser receives an object'
    );
});
