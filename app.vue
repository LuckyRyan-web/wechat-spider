<template>
    <UApp>
        <div :class="isDev ? 'debug-screens' : ''" class="flex h-screen flex-col">
            <NuxtLayout>
                <NuxtPage />
            </NuxtLayout>

            <LazyGlobalModalHost />
        </div>
    </UApp>
</template>

<script setup lang="ts">
import { isDev } from '~/config';
import { isChromeBrowser } from '~/utils';

if (!isChromeBrowser()) {
    alert('为了更好的用户体验，推荐使用 Chrome 浏览器。');
}
</script>
