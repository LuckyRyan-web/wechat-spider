<template>
    <UCard variant="outline" :ui="dashboardCardUi">
        <template #header>
            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Display</p>
            <h3 class="mt-1 text-base font-semibold text-highlighted">显示</h3>
            <p class="mt-1 text-sm text-muted">配置文章下载页面的显示选项</p>
        </template>

        <div class="flex flex-col space-y-5"></div>
    </UCard>
</template>

<script setup lang="ts">
import { dashboardCardUi } from '~/utils/dashboard-ui';
</script>
