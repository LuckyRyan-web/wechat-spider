<script setup lang="ts">
import { websiteName } from '~/config';
import { dashboardTabsUi } from '~/utils/dashboard-ui';

useHead({
    title: `任务管理 | ${websiteName}`,
});

const tabs = [
    { key: 'watch', label: '监控公众号', icon: 'i-lucide:eye' },
    { key: 'tasks', label: '任务历史', icon: 'i-lucide:list-checks' },
];
const manageTabsUi = {
    ...dashboardTabsUi,
    root: 'flex min-h-0 flex-1 flex-col gap-3',
    content: 'min-h-0 flex-1 focus:outline-none',
};
</script>

<template>
    <div class="flex h-full min-h-0 flex-col">
        <Teleport defer to="#title">
            <h1 class="text-2xl font-semibold tracking-tight !text-highlighted">任务管理</h1>
        </Teleport>

        <div class="flex min-h-0 flex-1 flex-col overflow-auto px-4 pt-2 pb-4 sm:px-6 sm:pt-3 sm:pb-6">
            <UTabs :items="tabs" value-key="key" default-value="watch" :ui="manageTabsUi" class="min-h-0 flex-1">
                <template #content="{ item }">
                    <ManageWatchAccounts v-if="item.key === 'watch'" />
                    <ManageTaskHistory v-if="item.key === 'tasks'" />
                </template>
            </UTabs>
        </div>
    </div>
</template>
