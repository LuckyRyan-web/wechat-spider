<script setup lang="ts">
import { websiteName } from '~/config';

useHead({
  title: `已同步文章 | ${websiteName}`,
});
</script>

<template>
  <div class="h-full">
    <Teleport defer to="#title">
      <h1 class="text-[28px] leading-[34px] text-slate-12 dark:text-slate-50 font-bold">已同步文章</h1>
    </Teleport>

    <div class="h-full overflow-auto p-4">
      <ManageCrawledArticles />
    </div>
  </div>
</template>
