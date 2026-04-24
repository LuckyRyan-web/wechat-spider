<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui';

defineProps<{
    collapsed?: boolean;
}>();

const items: NavigationMenuItem[][] = [
    [
        { label: '采集', type: 'label' },
        { label: '公众号管理', icon: 'i-lucide:users', to: '/dashboard/account' },
        { label: '待筛选', icon: 'i-lucide:scan-search', to: '/dashboard/candidates' },
        { label: '文章下载', icon: 'i-lucide:file-down', to: '/dashboard/article' },
        { label: '单篇文章下载', icon: 'i-lucide:file-text', to: '/dashboard/single' },
        { label: '合集下载', icon: 'i-lucide:library-big', to: '/dashboard/album' },
        { label: '已同步文章', icon: 'i-lucide:database', to: '/dashboard/crawled' },
        { label: 'AI 分析', icon: 'i-lucide:brain', to: '/dashboard/analysis' },
    ],
    [
        { label: '控制台', type: 'label' },
        { label: '任务管理', icon: 'i-lucide:list-checks', to: '/dashboard/manage' },
        { label: '设置', icon: 'i-lucide:settings', to: '/dashboard/settings' },
    ],
];
</script>

<template>
    <UNavigationMenu
        :collapsed="collapsed"
        :items="items"
        orientation="vertical"
        tooltip
        color="primary"
        class="w-full"
        :ui="{
            root: 'w-full',
            list: 'w-full',
            label: 'px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted',
            item: 'w-full',
            link: 'min-h-10 rounded-lg px-3 py-2 text-sm',
            linkLeadingIcon: 'size-4',
            linkLabel: 'truncate',
            separator: 'my-3',
            content: 'rounded-lg border border-default bg-default p-1 shadow-sm',
        }"
    />
</template>
