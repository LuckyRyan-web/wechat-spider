<template>
  <UDashboardGroup storage="local" storage-key="wechat-article-dashboard" unit="rem" class="dashboard-workspace">
    <SideBar />

    <UDashboardPanel
      id="workspace"
      class="dashboard-workspace__panel"
      :ui="{
        root: 'overflow-hidden bg-default/95 backdrop-blur-xl lg:me-3 lg:my-3 lg:min-h-[calc(100svh-1.5rem)] lg:rounded-[28px] lg:border lg:border-default lg:shadow-2xl',
        body: 'min-h-0 flex-1 overflow-hidden p-0 sm:p-0',
      }"
    >
      <template #header>
        <UDashboardNavbar
          :ui="{
            root: 'h-auto flex-wrap items-start gap-4 border-b border-default px-4 py-4 sm:px-6',
            left: 'min-w-0 flex-1 items-start gap-3',
            right: 'w-full justify-end gap-2 sm:w-auto sm:flex-nowrap',
          }"
        >
          <template #left>
            <div class="flex min-w-0 items-start gap-3">
              <UDashboardSidebarCollapse color="neutral" variant="subtle" class="mt-1 hidden lg:inline-flex" />

              <div class="dashboard-heading min-w-0">
                <p class="dashboard-heading__eyebrow">{{ currentPageMeta.eyebrow }}</p>
                <div id="title" class="dashboard-heading__title"></div>
                <p class="dashboard-heading__description">{{ currentPageMeta.description }}</p>
              </div>
            </div>
          </template>

          <template #right>
            <GlobalActions />
          </template>
        </UDashboardNavbar>
      </template>

      <template #body>
        <div class="dashboard-workspace__content">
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

<style scoped>
.dashboard-workspace {
  min-height: 100%;
  background:
    radial-gradient(circle at top right, rgba(14, 165, 233, 0.16), transparent 22%),
    radial-gradient(circle at bottom left, rgba(56, 189, 248, 0.12), transparent 24%),
    linear-gradient(180deg, #eef4fb 0%, #e7eef8 100%);
}

.dashboard-workspace__content {
  height: 100%;
  min-height: 0;
  background: rgba(248, 250, 252, 0.72);
}

.dashboard-heading {
  min-width: 0;
}

.dashboard-heading__eyebrow {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.26em;
  text-transform: uppercase;
  color: #0284c7;
}

.dashboard-heading__title {
  min-width: 0;
}

.dashboard-heading :deep(h1) {
  margin: 0.5rem 0 0;
  font-size: clamp(1.7rem, 2vw, 2.15rem);
  line-height: 1.05;
  letter-spacing: -0.05em;
  color: #0f172a;
}

.dashboard-heading__description {
  margin: 0.55rem 0 0;
  max-width: 44rem;
  font-size: 0.94rem;
  line-height: 1.6;
  color: #64748b;
}

:global(.dark) .dashboard-workspace {
  background:
    radial-gradient(circle at top right, rgba(14, 165, 233, 0.16), transparent 20%),
    radial-gradient(circle at bottom left, rgba(59, 130, 246, 0.14), transparent 26%),
    linear-gradient(180deg, #020617 0%, #0f172a 100%);
}

:global(.dark) .dashboard-workspace__content {
  background: rgba(2, 6, 23, 0.28);
}

:global(.dark) .dashboard-heading__eyebrow {
  color: #7dd3fc;
}

:global(.dark) .dashboard-heading :deep(h1) {
  color: #f8fafc;
}

:global(.dark) .dashboard-heading__description {
  color: #94a3b8;
}

@media (max-width: 639px) {
  .dashboard-heading__description {
    max-width: none;
    font-size: 0.88rem;
  }

  .dashboard-heading :deep(h1) {
    font-size: 1.5rem;
  }
}
</style>
