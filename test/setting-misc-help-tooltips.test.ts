import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const miscVue = readFileSync(new URL('../components/setting/Misc.vue', import.meta.url), 'utf8');

test('settings help icons use tooltips instead of hover popovers', () => {
    const helpIconCount = (miscVue.match(/question-mark-circle-16-solid/g) || []).length;
    const helpTooltipCount = (miscVue.match(/<UTooltip/g) || []).length;
    const hoverPopoverCount = (miscVue.match(/<UPopover mode="hover"/g) || []).length;

    assert.ok(helpIconCount >= 4);
    assert.equal(helpTooltipCount, helpIconCount);
    assert.equal(hoverPopoverCount, 0);
});
