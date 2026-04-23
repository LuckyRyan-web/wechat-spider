<template>
  <div class="h-full bg-muted/30 dark:bg-default">
    <Teleport defer to="#title">
      <h1 class="text-2xl font-semibold tracking-tight !text-highlighted">公共代理</h1>
    </Teleport>

    <div class="flex h-full flex-col gap-4 overflow-auto p-4 lg:p-6">
      <UCard variant="subtle" :ui="{ root: 'rounded-3xl', body: 'p-5 lg:p-6' }">
        <div class="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Proxy Pool</p>
            <h2 class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">公共代理节点统计</h2>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-muted">
              公共代理资源有限，请合理使用。若需抓取大量数据，请搭建私有代理节点。
            </p>
            <p class="mt-3 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm font-medium text-warning">
              所有代理额度将在每天早上 8:00 刷新。若发现某 IP 滥用公共代理，可能会被封禁。
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2 xl:justify-end">
            <UBadge color="success" variant="subtle" size="lg">可用: {{ totalSuccess }}</UBadge>
            <UBadge color="error" variant="subtle" size="lg">不可用: {{ totalFailure }}</UBadge>
            <UPopover :content="{ side: 'left', align: 'start' }" arrow>
              <UButton
                :icon="hasBlocked ? 'i-lucide:annoyed' : 'i-lucide:smile'"
                variant="ghost"
                :color="hasBlocked ? 'error' : 'success'"
              />

              <template #content>
                <div class="max-h-80 space-y-3 overflow-y-auto p-4">
                  <div>
                    <p class="text-sm text-muted">当前 IP:</p>
                    <code class="font-medium" :class="hasBlocked ? 'text-error' : 'text-success'">
                      {{ currentIP }}
                    </code>
                  </div>
                  <div>
                    <p class="flex min-w-64 items-center justify-between">
                      <span class="text-sm text-highlighted">已被封禁 IP:</span>
                      <span class="text-xs text-muted">若存在误伤，请联系开发者</span>
                    </p>
                    <ul>
                      <li v-for="ip in blockedIPS" :key="ip">
                        <code class="text-error">{{ ip }}</code>
                      </li>
                    </ul>
                  </div>
                </div>
              </template>
            </UPopover>
          </div>
        </div>
      </UCard>

      <UCard variant="outline" :ui="{ root: 'min-h-0 flex-1 rounded-3xl', body: 'min-h-0 p-4 lg:p-5' }">
        <div v-if="loading" class="flex justify-center items-center mt-5">
          <Loader :size="28" class="animate-spin text-muted" />
        </div>
        <ProxyMetrics :data="metricsData" />
      </UCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Loader } from 'lucide-vue-next';
import { request } from '#shared/utils/request';
import ProxyMetrics from '~/components/ProxyMetrics.vue';
import { websiteName } from '~/config';
import type { AccountMetric } from '~/types/proxy';

useHead({
  title: `公共代理 | ${websiteName}`,
});

const loading = ref(false);
const metricsData = ref<AccountMetric[]>([]);

const totalSuccess = computed(
  () => metricsData.value.filter(item => item.metric && item.metric.dailyRequests < 100_000).length
);
const totalFailure = computed(
  () => metricsData.value.filter(item => item.metric && item.metric.dailyRequests >= 100_000).length
);

async function getMetricsData() {
  loading.value = true;
  try {
    metricsData.value = await fetch('/api/web/worker/overview-metrics')
      .then(res => res.json())
      .catch(e => {
        throw e;
      });
  } catch (error) {
    console.error(error);
  } finally {
    loading.value = false;
  }
}

const currentIP = ref('');
const blockedIPS = ref<string[]>([]);

onMounted(async () => {
  await Promise.all([
    getMetricsData(),
    request('/api/web/misc/current-ip').then(data => {
      currentIP.value = data.ip;
    }),
    request<string[]>('/api/web/worker/blocked-ip-list').then(data => {
      blockedIPS.value = data;
    }),
  ]);
});
const hasBlocked = computed(() => {
  return blockedIPS.value.includes(currentIP.value);
});
</script>
