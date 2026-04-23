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
  <div class="h-full">
    <Teleport defer to="#title">
      <h1 class="text-[28px] leading-[34px] text-slate-12 dark:text-slate-50 font-bold">任务管理</h1>
    </Teleport>

    <div class="flex h-full flex-col gap-4 overflow-auto p-4">
      <section
        class="rounded-[28px] border border-slate-200/80 bg-white/90 p-5 shadow-[0_18px_45px_rgba(15,23,42,0.05)]"
      >
        <div class="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.3em] text-sky-700">Operations Center</p>
            <h2 class="mt-2 text-2xl font-semibold tracking-[-0.04em] text-slate-950">监控任务与执行历史</h2>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              在一个工作区内管理自动爬取、自动分析的监控账号和任务运行结果。
            </p>
          </div>

          <div class="flex flex-wrap gap-2 xl:justify-end">
            <span class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-600">
              自动爬取
            </span>
            <span class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-600">
              自动分析
            </span>
            <span class="rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-sm font-medium text-sky-700">
              任务追踪
            </span>
          </div>
        </div>
      </section>

      <section
        class="rounded-[28px] border border-slate-200/80 bg-white/95 shadow-[0_18px_45px_rgba(15,23,42,0.05)]"
      >
        <div class="border-b border-slate-200/80 px-5 py-4">
          <p class="text-xs font-semibold uppercase tracking-[0.28em] text-sky-700">Workspace</p>
          <h3 class="mt-2 text-lg font-semibold text-slate-950">任务视图切换</h3>
        </div>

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
      </section>
    </div>
  </div>
</template>
