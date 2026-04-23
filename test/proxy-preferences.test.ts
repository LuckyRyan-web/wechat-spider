import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const proxyPool = readFileSync(new URL('../utils/pool.ts', import.meta.url), 'utf8');

test('legacy proxy pool uses the current preferences proxy list', () => {
    assert.doesNotMatch(proxyPool, /wechat-proxy/);
    assert.match(proxyPool, /usePreferences/);
    assert.match(proxyPool, /privateProxyList/);
});

test('legacy proxy pool reuses ProxyManager selection and failure tracking', () => {
    assert.match(proxyPool, /import \{ ProxyManager \} from '~\/utils\/download\/ProxyManager'/);
    assert.match(proxyPool, /getBestProxy\(\)/);
    assert.match(proxyPool, /recordSuccess\(/);
    assert.match(proxyPool, /recordFailure\(/);
    assert.doesNotMatch(proxyPool, /class ProxyPool/);
    assert.doesNotMatch(proxyPool, /getAvailableProxy/);
    assert.doesNotMatch(proxyPool, /releaseProxy/);
});
