<template>
    <div class="flex h-full min-h-0 flex-col">
        <Teleport defer to="#title">
            <h1 class="text-2xl font-semibold tracking-tight !text-highlighted">API</h1>
        </Teleport>

        <div :class="dashboardPageContentClass">
            <section :class="dashboardIntroClass">
                <p class="max-w-3xl text-sm text-muted">
                    公共 API 文档、密钥查询与在线调试入口，供第三方脚本或私有集成调用。
                </p>
                <div class="flex flex-wrap gap-2 lg:justify-end">
                    <UBadge color="neutral" variant="soft">{{ apis.length }} 个接口</UBadge>
                    <UBadge color="primary" variant="subtle">需要 Auth Key</UBadge>
                </div>
            </section>
            <ApiSummary />
            <ApiDocument v-for="(api, idx) in apis" :key="idx" v-bind="api" :index="idx + 1" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { websiteName } from '~/config';
import { apis } from '~/config/public-apis';
import { dashboardIntroClass, dashboardPageContentClass } from '~/utils/dashboard-ui';

useHead({
    title: `API | ${websiteName}`,
});
</script>
