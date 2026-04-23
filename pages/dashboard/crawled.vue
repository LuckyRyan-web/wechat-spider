<script setup lang="ts">
import { websiteName } from '~/config';

useHead({
  title: `已同步文章 | ${websiteName}`,
});
</script>

<template>
  <div class="h-full bg-muted/30 dark:bg-default">
    <Teleport defer to="#title">
      <h1 class="text-2xl font-semibold tracking-tight !text-highlighted">已同步文章</h1>
    </Teleport>

    <div class="h-full overflow-auto p-4 lg:p-6">
      <ManageCrawledArticles />
    </div>
  </div>
</template>
