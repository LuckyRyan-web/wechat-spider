import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const loginAccountSource = readFileSync(new URL('../composables/useLoginAccount.ts', import.meta.url), 'utf8');

test('useLoginAccount exposes one shared reactive login ref across callers', () => {
    assert.match(
        loginAccountSource,
        /createGlobalState/,
        'login state should be shared so modal writes update dashboard readers in the same page'
    );
    assert.match(
        loginAccountSource,
        /useLocalStorage<LoginAccount\s*\|\s*null>\('login'/,
        'shared login state should still persist to the existing localStorage login key'
    );
});
