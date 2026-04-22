import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const proxyPool = readFileSync(new URL('../utils/pool.ts', import.meta.url), 'utf8');

test('legacy proxy pool uses the current preferences proxy list', () => {
  assert.doesNotMatch(proxyPool, /wechat-proxy/);
  assert.match(proxyPool, /usePreferences/);
  assert.match(proxyPool, /privateProxyList/);
});
