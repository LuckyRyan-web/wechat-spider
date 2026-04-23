<template>
    <div class="flex h-full min-h-0 flex-col">
        <Teleport defer to="#title">
            <h1 class="text-2xl font-semibold tracking-tight !text-highlighted">公共代理</h1>
        </Teleport>

        <div :class="dashboardPageContentClass">
            <section :class="dashboardIntroClass">
                <div>
                    <p class="text-sm text-muted">
                        公共代理资源有限，请合理使用。若需抓取大量数据，请在设置中配置私有代理节点。
                    </p>
                </div>

                <div class="flex flex-wrap items-center gap-2 lg:justify-end">
                    <UBadge color="success" variant="subtle">可用 {{ totalSuccess }}</UBadge>
                    <UBadge color="error" variant="subtle">不可用 {{ totalFailure }}</UBadge>
                    <UPopover :content="{ side: 'left', align: 'start' }" arrow>
                        <UButton
                            :icon="hasBlocked ? 'i-lucide-annoyed' : 'i-lucide-smile'"
                            variant="ghost"
                            size="sm"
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
            </section>

            <UAlert
                color="warning"
                variant="subtle"
                icon="i-lucide-info"
                title="代理额度每天 08:00 刷新"
                description="若发现某 IP 滥用公共代理，可能会被封禁。"
            />

            <UCard variant="outline" :ui="dashboardTableCardUi">
                <div v-if="loading" class="mt-5 flex items-center justify-center">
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
import { dashboardIntroClass, dashboardPageContentClass, dashboardTableCardUi } from '~/utils/dashboard-ui';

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
