<script setup lang="ts">
import { websiteName } from '~/config';

const crawledPageContentClass = 'flex min-h-0 flex-1 flex-col gap-3 overflow-auto px-4 py-3 sm:px-6 sm:py-3';

useHead({
    title: `已同步文章 | ${websiteName}`,
});
</script>

<template>
    <div class="flex h-full min-h-0 flex-col">
        <Teleport defer to="#title">
            <h1 class="text-2xl font-semibold tracking-tight !text-highlighted">已同步文章</h1>
        </Teleport>

        <div :class="crawledPageContentClass">
            <ManageCrawledArticles />
        </div>
    </div>
</template>
