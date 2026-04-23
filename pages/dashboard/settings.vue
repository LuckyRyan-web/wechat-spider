<template>
    <div class="flex h-full min-h-0 flex-col">
        <Teleport defer to="#title">
            <h1 class="text-2xl font-semibold tracking-tight !text-highlighted">设置</h1>
        </Teleport>

        <div :class="dashboardPageContentClass">
            <section :class="dashboardIntroClass">
                <p class="max-w-3xl text-sm text-muted">
                    配置代理节点、导出规则、同步节奏和 AI 分类，设置会继续沿用现有本地偏好与服务端设置接口。
                </p>
                <div class="flex flex-wrap gap-2 lg:justify-end">
                    <UBadge color="neutral" variant="soft">本地偏好</UBadge>
                    <UBadge color="primary" variant="subtle">服务端同步</UBadge>
                </div>
            </section>
            <SettingProxy />
            <div class="grid gap-4 xl:grid-cols-2">
                <SettingExport />
                <SettingMisc />
            </div>
            <SettingAiCategories />
            <!--      <div>-->
            <!--        <SettingDisplay />-->
            <!--      </div>-->
            <div class="h-[30vh]"></div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { websiteName } from '~/config';
import { dashboardIntroClass, dashboardPageContentClass } from '~/utils/dashboard-ui';

useHead({
    title: `设置 | ${websiteName}`,
});
</script>
