<script setup lang="ts">
import { websiteName } from '~/config';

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

    <div class="h-full overflow-auto p-4">
      <UTabs :items="tabs" class="w-full">
        <template #item="{ item }">
          <div class="pt-4">
            <ManageWatchAccounts v-if="item.key === 'watch'" />
            <ManageTaskHistory v-if="item.key === 'tasks'" />
          </div>
        </template>
      </UTabs>
    </div>
  </div>
</template>
