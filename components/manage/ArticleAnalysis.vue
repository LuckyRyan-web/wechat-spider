<script setup lang="ts">
import useAiAnalysis from '~/composables/useAiAnalysis';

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
    await analyze(url, undefined, force);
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
  <div>
    <div class="flex items-center gap-2 mb-4">
      <UInput
        v-model="urlInput"
        placeholder="输入文章 URL"
        class="flex-1"
        size="sm"
        @keydown.enter="onQuery"
      />
      <UButton size="sm" :loading="loading" @click="onQuery">
        查询结果
      </UButton>
      <UButton size="sm" color="green" :loading="analyzing" @click="onAnalyze(false)">
        分析
      </UButton>
      <UButton size="sm" color="orange" variant="outline" :loading="analyzing" @click="onAnalyze(true)">
        重新分析
      </UButton>
    </div>

    <div v-if="error" class="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded text-sm">
      {{ error }}
    </div>

    <div v-if="!hasResults && !loading && !analyzing && !error" class="text-center py-8 text-gray-400">
      <UIcon name="i-lucide:brain" class="text-4xl mb-2" />
      <p>输入文章 URL 查询或触发 AI 分析</p>
    </div>

    <div v-if="hasResults" class="space-y-4">
      <UCard v-for="item in results" :key="item.type">
        <template #header>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <UBadge color="blue" variant="subtle">{{ analysisLabels[item.type] || item.type }}</UBadge>
              <span v-if="item.model" class="text-xs text-gray-400">{{ item.model }}</span>
            </div>
            <div class="flex items-center gap-2 text-xs text-gray-400">
              <span v-if="item.tokensUsed">{{ item.tokensUsed }} tokens</span>
              <UBadge v-if="item.skipped" color="yellow" variant="subtle" size="xs">cached</UBadge>
            </div>
          </div>
        </template>

        <div v-if="item.type === 'summary'" class="space-y-2">
          <p class="text-sm">{{ (item.result as any).summary }}</p>
          <div v-if="(item.result as any).keywords" class="flex flex-wrap gap-1">
            <UBadge v-for="kw in (item.result as any).keywords" :key="kw" variant="subtle" color="gray" size="xs">
              {{ kw }}
            </UBadge>
          </div>
        </div>

        <div v-else-if="item.type === 'classification'" class="space-y-2">
          <div class="flex items-center gap-2">
            <UBadge color="green" variant="solid">{{ (item.result as any).category }}</UBadge>
          </div>
          <p v-if="(item.result as any).topic" class="text-sm text-gray-600 dark:text-gray-400">
            {{ (item.result as any).topic }}
          </p>
          <div v-if="(item.result as any).tags" class="flex flex-wrap gap-1">
            <UBadge v-for="tag in (item.result as any).tags" :key="tag" variant="subtle" color="purple" size="xs">
              {{ tag }}
            </UBadge>
          </div>
        </div>

        <div v-else-if="item.type === 'style'" class="space-y-2">
          <div class="flex items-center gap-3 text-sm">
            <span>风格: <strong>{{ (item.result as any).style }}</strong></span>
            <span>可读性: <strong>{{ (item.result as any).readability }}</strong>/10</span>
            <span>质量: <strong>{{ (item.result as any).quality }}</strong>/10</span>
          </div>
          <p v-if="(item.result as any).analysis" class="text-sm text-gray-600 dark:text-gray-400">
            {{ (item.result as any).analysis }}
          </p>
        </div>

        <div v-else>
          <pre class="text-xs overflow-auto whitespace-pre-wrap">{{ formatResult(item.type, item.result) }}</pre>
        </div>
      </UCard>
    </div>
  </div>
</template>
