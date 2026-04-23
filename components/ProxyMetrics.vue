<template>
    <div class="grid gap-4 xl:grid-cols-2">
        <div
            v-for="account in accountMetrics"
            :key="account.name"
            class="relative rounded-lg border border-muted bg-default p-4"
        >
            <h3 class="mb-3 pr-12 font-mono text-base font-semibold text-highlighted" :title="account.name">
                节点: {{ account.domain }}
            </h3>
            <UMeter v-if="account.metric" :value="account.metric.dailyRequests" :max="100_000" color="warning">
                <template #indicator>
                    <div class="flex items-center justify-between text-muted">
                        <span>今日请求量</span>
                        <p>
                            <span class="font-mono text-base font-semibold text-success">
                                {{ Math.round((Math.min(account.metric.dailyRequests, 100_000) / 100_000) * 100) }}%
                            </span>
                            <span class="font-mono text-xs">
                                ({{
                                    account.metric === null
                                        ? '未知'
                                        : account.metric.dailyRequests.toLocaleString('en-US')
                                }}/{{ (100_000).toLocaleString('en-US') }})
                            </span>
                        </p>
                    </div>
                </template>
            </UMeter>
            <span v-else class="text-sm text-muted">状态未知</span>
            <div class="absolute right-5 top-5 flex items-center gap-3">
                <div class="size-5">
                    <UIcon v-if="account.copied" name="i-lucide-check" class="size-5 cursor-pointer text-success" />
                    <UTooltip v-else text="复制节点地址">
                        <UIcon
                            name="i-lucide-copy"
                            class="size-5 cursor-pointer text-muted hover:text-highlighted"
                            @click="copyAddress(account)"
                        />
                    </UTooltip>
                </div>
            </div>
            <div class="mt-5">
                <header class="mb-2 flex items-center justify-between">
                    <h3 class="text-base font-medium text-toned">统计信息</h3>
                    <div class="size-5">
                        <UIcon
                            v-if="account.fetchAnalyticsLoading"
                            name="i-lucide-loader"
                            class="size-5 animate-spin text-muted"
                        />
                        <UTooltip v-else text="节点使用信息">
                            <UIcon
                                name="i-lucide-activity"
                                class="size-5 cursor-pointer text-muted hover:text-highlighted"
                                @click="nodeAnalytics(account)"
                            />
                        </UTooltip>
                    </div>
                </header>

                <div
                    v-for="item in account.topClientIPs"
                    :key="item.clientIP"
                    class="relative my-2 flex items-center justify-between overflow-hidden rounded px-2 py-1 text-muted"
                >
                    <!-- 灰色背景条（全宽） -->
                    <div class="absolute inset-0 rounded bg-elevated"></div>

                    <!-- 蓝色进度条（根据 count / total 动态宽度） -->
                    <div
                        :style="{ width: account.total ? (item.count / account.total) * 100 + '%' : '0%' }"
                        class="absolute inset-y-0 left-0 rounded-l bg-primary/25"
                    ></div>

                    <!-- IP 和计数文字（在最上层） -->
                    <p class="relative z-10 font-mono text-sm">{{ item.clientIP }}</p>
                    <p class="relative z-10 font-mono text-sm">
                        {{ item.count > 1000 ? (item.count / 1000).toFixed(2) + 'k' : item.count }}
                    </p>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { request } from '#shared/utils/request';
import type { AccountMetric } from '~/types/proxy';

interface Props {
    data: AccountMetric[];
}
interface AccountMetricWithExtra extends AccountMetric {
    copied: boolean;
    fetchAnalyticsLoading: boolean;
    topClientIPs: Security[];
    total: number;
}
interface Security {
    clientIP: string;
    count: number;
}

const props = defineProps<Props>();

const accountMetrics: AccountMetricWithExtra[] = reactive(
    props.data.map((account: AccountMetric) => ({
        ...account,
        copied: false,
        fetchAnalyticsLoading: false,
        topClientIPs: [],
        total: 0,
    }))
);

watch(
    () => props.data,
    () => {
        Object.assign(
            accountMetrics,
            props.data.map((account: AccountMetric) => ({
                ...account,
                copied: false,
                fetchAnalyticsLoading: false,
                topClientIPs: [],
                total: 0,
            }))
        );
    }
);

function copyAddress(account: AccountMetricWithExtra) {
    let result: string[] = [];
    for (let i = 0; i < 16; i++) {
        result.push(`https://${('0' + i).slice(-2)}${account.domain.replace(/^\*/, '')}`);
    }
    navigator.clipboard.writeText(result.join('\n'));

    account.copied = true;
    setTimeout(() => {
        account.copied = false;
    }, 1000);
}

async function nodeAnalytics(account: AccountMetricWithExtra) {
    account.fetchAnalyticsLoading = true;
    const resp = await request('/api/web/worker/security-top-n', {
        method: 'GET',
        query: {
            name: account.name,
        },
    }).finally(() => {
        account.fetchAnalyticsLoading = false;
    });
    account.topClientIPs = resp.topClientIPs;
    account.total = resp.total;
}
</script>
