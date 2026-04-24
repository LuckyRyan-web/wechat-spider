<script setup lang="ts">
import useAiAnalysis from '~/composables/useAiAnalysis';
import { dashboardCardUi, dashboardToolbarUi } from '~/utils/dashboard-ui';

const urlInput = ref('');
const { loading, analyzing, error, results, hasResults, resultMap, loadResult, analyze, reset } = useAiAnalysis();

async function onQuery() {
    const url = urlInput.value.trim();
    if (!url) return;
    try {
        await loadResult(url);
    } catch {
        // error is handled by composable
    }
}

async function onAnalyze(force = false) {
    const url = urlInput.value.trim();
    if (!url) return;
    try {
        await analyze(url, force);
    } catch {
        // error is handled by composable
    }
}

const analysisLabels: Record<string, string> = {
    summary: '摘要',
    classification: '分类',
    style: '风格',
};

function formatResult(type: string, result: Record<string, unknown>): string {
    try {
        return JSON.stringify(result, null, 2);
    } catch {
        return String(result);
    }
}
</script>

<template>
    <div class="space-y-4">
        <UDashboardToolbar :ui="dashboardToolbarUi">
            <template #left>
                <UInput
                    v-model="urlInput"
                    placeholder="输入文章 URL"
                    class="w-full sm:min-w-96 sm:flex-1"
                    size="sm"
                    icon="i-lucide-link"
                    @keydown.enter="onQuery"
                />
            </template>
            <template #right>
                <UButton size="sm" color="neutral" variant="soft" :loading="loading" @click="onQuery">
                    查询结果
                </UButton>
                <UButton size="sm" color="primary" :loading="analyzing" @click="onAnalyze(false)"> 分析 </UButton>
                <UButton size="sm" color="warning" variant="soft" :loading="analyzing" @click="onAnalyze(true)">
                    重新分析
                </UButton>
            </template>
        </UDashboardToolbar>

        <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-triangle-alert" :description="error" />

        <div v-if="analyzing" class="py-8 text-center text-muted" aria-live="polite">
            <UIcon name="i-lucide-loader-circle" class="mb-2 size-8 animate-spin" />
            <p>正在分析，请稍候...</p>
        </div>

        <div v-else-if="loading" class="py-8 text-center text-muted" aria-live="polite">
            <UIcon name="i-lucide-loader-circle" class="mb-2 size-8 animate-spin" />
            <p>正在查询分析结果...</p>
        </div>

        <div v-else-if="!hasResults && !error" class="py-8 text-center text-muted">
            <UIcon name="i-lucide-brain" class="mb-2 text-4xl" />
            <p>输入文章 URL 查询或触发 AI 分析</p>
        </div>

        <div v-if="hasResults" class="space-y-4">
            <UCard v-for="item in results" :key="item.type" variant="outline" :ui="dashboardCardUi">
                <template #header>
                    <div class="flex items-center justify-between">
                        <div class="flex items-center gap-2">
                            <UBadge color="primary" variant="subtle">{{
                                analysisLabels[item.type] || item.type
                            }}</UBadge>
                            <span v-if="item.model" class="text-xs text-muted">{{ item.model }}</span>
                        </div>
                        <div class="flex items-center gap-2 text-xs text-muted">
                            <span v-if="item.tokensUsed">{{ item.tokensUsed }} tokens</span>
                            <UBadge v-if="item.skipped" color="warning" variant="subtle" size="xs">cached</UBadge>
                        </div>
                    </div>
                </template>

                <div v-if="item.type === 'summary'" class="space-y-2">
                    <p class="text-sm">{{ (item.result as any).summary }}</p>
                    <div v-if="(item.result as any).keywords" class="flex flex-wrap gap-1">
                        <UBadge
                            v-for="kw in (item.result as any).keywords"
                            :key="kw"
                            variant="subtle"
                            color="neutral"
                            size="xs"
                        >
                            {{ kw }}
                        </UBadge>
                    </div>
                </div>

                <div v-else-if="item.type === 'classification'" class="space-y-2">
                    <div class="flex items-center gap-2">
                        <UBadge color="success" variant="solid">{{ (item.result as any).category }}</UBadge>
                    </div>
                    <p v-if="(item.result as any).topic" class="text-sm text-muted">
                        {{ (item.result as any).topic }}
                    </p>
                    <div v-if="(item.result as any).tags" class="flex flex-wrap gap-1">
                        <UBadge
                            v-for="tag in (item.result as any).tags"
                            :key="tag"
                            variant="subtle"
                            color="secondary"
                            size="xs"
                        >
                            {{ tag }}
                        </UBadge>
                    </div>
                </div>

                <div v-else-if="item.type === 'style'" class="space-y-2">
                    <div class="flex items-center gap-3 text-sm">
                        <span
                            >风格: <strong>{{ (item.result as any).style }}</strong></span
                        >
                        <span
                            >可读性: <strong>{{ (item.result as any).readability }}</strong
                            >/10</span
                        >
                        <span
                            >质量: <strong>{{ (item.result as any).quality }}</strong
                            >/10</span
                        >
                    </div>
                    <p v-if="(item.result as any).analysis" class="text-sm text-muted">
                        {{ (item.result as any).analysis }}
                    </p>
                </div>

                <div v-else>
                    <pre class="text-xs overflow-auto whitespace-pre-wrap">{{
                        formatResult(item.type, item.result)
                    }}</pre>
                </div>
            </UCard>
        </div>
    </div>
</template>
