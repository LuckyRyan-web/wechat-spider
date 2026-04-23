import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { formatDebugPreview, formatSecretStatus, isAiAnalysisDebugEnabled } from '../server/utils/ai-debug.ts';

const envExample = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
const nuxtConfig = readFileSync(new URL('../nuxt.config.ts', import.meta.url), 'utf8');
const aiIndex = readFileSync(new URL('../server/ai/index.ts', import.meta.url), 'utf8');

test('AI analysis debug helpers only enable logs in development and truncate payload previews', () => {
    assert.equal(isAiAnalysisDebugEnabled(true, true), true);
    assert.equal(isAiAnalysisDebugEnabled(true, false), false);
    assert.equal(isAiAnalysisDebugEnabled(false, true), false);

    assert.equal(formatSecretStatus(''), '[not configured]');
    assert.equal(formatSecretStatus('sk-test-1234567890'), '[configured]');

    assert.equal(formatDebugPreview('short text', 32), 'short text');
    assert.equal(formatDebugPreview('12345678901', 10), '1234567890...(truncated, total 11 chars)');
    assert.match(formatDebugPreview({ foo: 'bar' }, 32), /foo/);
});

test('AI analysis debug wiring exposes env flag and structured debug logs', () => {
    assert.match(envExample, /NUXT_DEBUG_AI_ANALYSIS=false/);
    assert.match(nuxtConfig, /debugAiAnalysis:\s*process\.env\.NUXT_DEBUG_AI_ANALYSIS\s*===\s*'true'/);

    assert.match(aiIndex, /logAiDebug\('request'/);
    assert.match(aiIndex, /logAiDebug\('response'/);
    assert.match(aiIndex, /logAiDebug\('parse-error'/);
    assert.match(aiIndex, /markdownPreview/);
    assert.match(aiIndex, /systemPreview/);
    assert.match(aiIndex, /userPreview/);
    assert.match(aiIndex, /rawPreview/);
});
