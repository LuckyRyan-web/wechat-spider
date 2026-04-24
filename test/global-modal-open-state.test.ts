import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const modalFiles = ['Login.vue', 'Confirm.vue', 'QQGroup.vue'];
const modalComposable = readFileSync(new URL('../composables/useModal.ts', import.meta.url), 'utf8');

test('global stack modals explicitly open their Nuxt UI modal root', () => {
    for (const filename of modalFiles) {
        const source = readFileSync(new URL(`../components/modal/${filename}`, import.meta.url), 'utf8');
        const modalTag = source.match(/<UModal\b[^>]*>/)?.[0] || '';

        assert.match(
            modalTag,
            /(?:\bdefault-open\b|:default-open="true"|:open=)/,
            `${filename} should pass open/default-open to UModal when rendered by GlobalModalHost`
        );
    }
});

test('global modal stack stores component definitions as raw values', () => {
    assert.match(modalComposable, /import\s+\{[^}]*\bmarkRaw\b[^}]*\}\s+from 'vue'/);
    assert.match(modalComposable, /component:\s*markRaw\(component\)/);
});
