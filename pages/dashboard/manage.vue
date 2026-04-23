<script setup lang="ts">
import { websiteName } from '~/config';
import { dashboardCardUi, dashboardIntroClass, dashboardPageContentClass, dashboardTabsUi } from '~/utils/dashboard-ui';

useHead({
    title: `任务管理 | ${websiteName}`,
});

const tabs = [
    { key: 'watch', label: '监控公众号', icon: 'i-lucide:eye' },
    { key: 'tasks', label: '任务历史', icon: 'i-lucide:list-checks' },
];
</script>

<template>
    <div class="flex h-full min-h-0 flex-col">
        <Teleport defer to="#title">
            <h1 class="text-2xl font-semibold tracking-tight !text-highlighted">任务管理</h1>
        </Teleport>

        <div :class="dashboardPageContentClass">
            <section :class="dashboardIntroClass">
                <div>
                    <p class="text-sm text-muted">管理自动爬取、自动分析的监控账号和任务运行结果。</p>
                </div>
                <div class="flex flex-wrap gap-2 lg:justify-end">
                    <UBadge color="neutral" variant="soft">自动爬取</UBadge>
                    <UBadge color="neutral" variant="soft">自动分析</UBadge>
                    <UBadge color="primary" variant="subtle">任务追踪</UBadge>
                </div>
            </section>

            <UCard variant="outline" :ui="dashboardCardUi">
                <template #header>
                    <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Workspace</p>
                    <h3 class="mt-1 text-base font-semibold text-highlighted">任务视图切换</h3>
                </template>

                <UTabs :items="tabs" value-key="key" default-value="watch" :ui="dashboardTabsUi" class="w-full">
                    <template #content="{ item }">
                        <div class="pt-1">
                            <ManageWatchAccounts v-if="item.key === 'watch'" />
                            <ManageTaskHistory v-if="item.key === 'tasks'" />
                        </div>
                    </template>
                </UTabs>
            </UCard>
        </div>
    </div>
</template>
