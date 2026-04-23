<template>
  <div class="h-full bg-muted/30 dark:bg-default">
    <Teleport defer to="#title">
      <h1 class="text-2xl font-semibold tracking-tight !text-highlighted">设置</h1>
    </Teleport>

    <div class="h-full overflow-auto p-4 lg:p-6">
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

useHead({
  title: `设置 | ${websiteName}`,
});
</script>
