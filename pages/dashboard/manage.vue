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
</script>

<template>
  <div class="h-full bg-muted/30 dark:bg-default">
    <Teleport defer to="#title">
      <h1 class="text-2xl font-semibold tracking-tight !text-highlighted">任务管理</h1>
    </Teleport>

    <div class="flex h-full flex-col gap-4 overflow-auto p-4 lg:p-6">
      <UCard variant="subtle" :ui="{ root: 'rounded-3xl', body: 'p-5 lg:p-6' }">
        <div class="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Operations Center</p>
            <h2 class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">监控任务与执行历史</h2>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-muted">
              在一个工作区内管理自动爬取、自动分析的监控账号和任务运行结果。
            </p>
          </div>

          <div class="flex flex-wrap gap-2 xl:justify-end">
            <UBadge color="neutral" variant="soft" size="lg">自动爬取</UBadge>
            <UBadge color="neutral" variant="soft" size="lg">自动分析</UBadge>
            <UBadge color="primary" variant="subtle" size="lg">任务追踪</UBadge>
          </div>
        </div>
      </UCard>

      <UCard variant="outline" :ui="{ root: 'rounded-3xl', header: 'px-5 py-4', body: 'p-5' }">
        <template #header>
          <p class="text-xs font-semibold uppercase tracking-[0.28em] text-primary">Workspace</p>
          <h3 class="mt-2 text-lg font-semibold text-highlighted">任务视图切换</h3>
        </template>
        <div class="p-5">
          <UTabs :items="tabs" value-key="key" default-value="watch" :ui="dashboardTabsUi" class="w-full">
            <template #content="{ item }">
              <div class="pt-4">
                <ManageWatchAccounts v-if="item.key === 'watch'" />
                <ManageTaskHistory v-if="item.key === 'tasks'" />
              </div>
            </template>
          </UTabs>
        </div>
      </UCard>
    </div>
  </div>
</template>
