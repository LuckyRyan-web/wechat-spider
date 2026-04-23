<template>
    <UDashboardGroup storage="local" storage-key="wechat-article-dashboard" unit="rem" class="min-h-screen bg-default">
        <SideBar />

        <UDashboardPanel
            id="workspace"
            :ui="{
                root: 'min-w-0 bg-default',
                body: 'min-h-0 flex-1 overflow-hidden p-0',
            }"
        >
            <template #header>
                <UDashboardNavbar
                    :ui="{
                        root: 'h-auto flex-wrap items-start gap-3 border-b border-default px-4 py-3 sm:px-6',
                        left: 'min-w-0 flex-1 items-start gap-3',
                        right: 'w-full justify-end gap-2 sm:w-auto sm:flex-nowrap',
                    }"
                >
                    <template #left>
                        <div class="flex min-w-0 items-start gap-3">
                            <UDashboardSidebarCollapse
                                color="neutral"
                                variant="ghost"
                                class="mt-0.5 hidden lg:inline-flex"
                            />

                            <div class="min-w-0">
                                <p class="m-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                                    {{ currentPageMeta.eyebrow }}
                                </p>
                                <div
                                    id="title"
                                    class="min-w-0 [&_h1]:m-0 [&_h1]:line-clamp-1 [&_h1]:text-lg [&_h1]:font-semibold [&_h1]:tracking-tight [&_h1]:text-highlighted sm:[&_h1]:text-xl"
                                ></div>
                                <p class="mt-1 max-w-3xl text-sm leading-5 text-muted max-sm:hidden">
                                    {{ currentPageMeta.description }}
                                </p>
                            </div>
                        </div>
                    </template>

                    <template #right>
                        <GlobalActions />
                    </template>
                </UDashboardNavbar>
            </template>

            <template #body>
                <div class="h-full min-h-0 bg-default">
                    <NuxtPage />
                </div>
            </template>
        </UDashboardPanel>
    </UDashboardGroup>
</template>

<script setup lang="ts">
import GlobalActions from '~/components/dashboard/Actions.vue';
import SideBar from '~/components/dashboard/SideBar.vue';

const route = useRoute();

const pageMetaMap: Record<string, { eyebrow: string; description: string }> = {
    '/dashboard': {
        eyebrow: 'Dashboard Workspace',
        description: '在统一工作区内管理公众号采集、同步、导出与长期任务。',
    },
    '/dashboard/account': {
        eyebrow: 'Account Workspace',
        description: '管理公众号来源、同步范围与批量同步动作。',
    },
    '/dashboard/article': {
        eyebrow: 'Article Pipeline',
        description: '筛选公众号文章、安排下载任务，并查看同步进度。',
    },
    '/dashboard/single': {
        eyebrow: 'Single Capture',
        description: '按单篇文章快速拉取正文、评论与导出结果。',
    },
    '/dashboard/album': {
        eyebrow: 'Album Import',
        description: '批量处理合集文章，并保持文章目录一致性。',
    },
    '/dashboard/crawled': {
        eyebrow: 'Synced Library',
        description: '查看本地缓存正文、导出内容并触发 AI 分析。',
    },
    '/dashboard/analysis': {
        eyebrow: 'Analysis Center',
        description: '聚合文章分析结果，按分类、风格和摘要回看内容。',
    },
    '/dashboard/manage': {
        eyebrow: 'Operations Center',
        description: '配置监控账号、定时抓取策略与任务历史。',
    },
    '/dashboard/settings': {
        eyebrow: 'Workspace Settings',
        description: '维护导出、调试、AI 与同步相关配置。',
    },
    '/dashboard/api': {
        eyebrow: 'API Workspace',
        description: '查看应用 API 能力与调试入口，保持代理链路可用。',
    },
    '/dashboard/proxy': {
        eyebrow: 'Proxy Workspace',
        description: '管理公共代理配置，保障资源下载与抓取请求稳定。',
    },
};

const currentPageMeta = computed(
    () =>
        pageMetaMap[route.path] || {
            eyebrow: 'Dashboard Workspace',
            description: '在统一工作区内管理公众号采集、同步与导出流程。',
        }
);
</script>
