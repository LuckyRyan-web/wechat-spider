<script setup lang="ts">
import { websiteName } from '~/config';
import { dashboardPageContentClass } from '~/utils/dashboard-ui';

useHead({
    title: `已同步文章 | ${websiteName}`,
});
</script>

<template>
    <div class="flex h-full min-h-0 flex-col">
        <Teleport defer to="#title">
            <h1 class="text-2xl font-semibold tracking-tight !text-highlighted">已同步文章</h1>
        </Teleport>

        <div :class="dashboardPageContentClass">
            <ManageCrawledArticles />
        </div>
    </div>
</template>
