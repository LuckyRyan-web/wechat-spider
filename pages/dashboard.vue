<template>
  <div class="dashboard-shell">
    <SideBar />

    <div class="dashboard-main">
      <div class="dashboard-main__glow dashboard-main__glow--primary"></div>
      <div class="dashboard-main__glow dashboard-main__glow--secondary"></div>

      <div class="dashboard-main__frame">
        <header class="dashboard-main__topbar">
          <div class="dashboard-title">
            <p class="dashboard-title__eyebrow">{{ currentPageMeta.eyebrow }}</p>
            <div id="title"></div>
            <p class="dashboard-title__description">{{ currentPageMeta.description }}</p>
          </div>
          <GlobalActions />
        </header>

        <div class="dashboard-main__content">
          <div class="dashboard-main__panel">
            <NuxtPage />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const route = useRoute();

import GlobalActions from '~/components/dashboard/Actions.vue';
import SideBar from '~/components/dashboard/SideBar.vue';

const pageMetaMap: Record<string, { eyebrow: string; description: string }> = {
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
.dashboard-shell {
  display: flex;
  height: 100vh;
  overflow: hidden;
  background:
    radial-gradient(circle at top right, rgba(14, 165, 233, 0.16), transparent 24%),
    radial-gradient(circle at bottom right, rgba(249, 115, 22, 0.1), transparent 18%),
    linear-gradient(180deg, #edf4fb 0%, #e8eff7 100%);
}

.dashboard-main {
  position: relative;
  flex: 1;
  min-width: 0;
  padding: 1rem 1rem 1rem 0;
}

.dashboard-main__glow {
  position: absolute;
  border-radius: 999px;
  filter: blur(80px);
  pointer-events: none;
}

.dashboard-main__glow--primary {
  top: 2rem;
  right: 3rem;
  height: 14rem;
  width: 14rem;
  background: rgba(14, 165, 233, 0.16);
}

.dashboard-main__glow--secondary {
  bottom: 2rem;
  left: 10%;
  height: 12rem;
  width: 12rem;
  background: rgba(15, 23, 42, 0.08);
}

.dashboard-main__frame {
  position: relative;
  z-index: 1;
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.8);
  border-radius: 2rem;
  background: rgba(255, 255, 255, 0.58);
  box-shadow: 0 24px 80px rgba(15, 23, 42, 0.1);
  backdrop-filter: blur(20px);
}

.dashboard-main__topbar {
  display: flex;
  min-height: 96px;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
  padding: 1.1rem 1.75rem 1rem;
}

.dashboard-title {
  min-width: 0;
}

.dashboard-title__eyebrow {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: #0284c7;
}

.dashboard-title :deep(h1) {
  margin-top: 0.25rem;
  font-size: clamp(1.8rem, 2.2vw, 2.25rem);
  line-height: 1.05;
  letter-spacing: -0.05em;
  color: #0f172a;
}

.dashboard-title__description {
  margin: 0.45rem 0 0;
  max-width: 38rem;
  font-size: 0.92rem;
  line-height: 1.5;
  color: #64748b;
}

.dashboard-main__content {
  min-height: 0;
  flex: 1;
  padding: 0 1rem 1rem;
}

.dashboard-main__panel {
  height: 100%;
  overflow: hidden;
  border: 1px solid rgba(226, 232, 240, 0.9);
  border-radius: 1.75rem;
  background: rgba(248, 250, 252, 0.86);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85);
}

@media (max-width: 767px) {
  .dashboard-main {
    padding: 0;
  }

  .dashboard-main__frame,
  .dashboard-main__panel {
    border-radius: 0;
  }

  .dashboard-main__topbar {
    align-items: flex-start;
    padding: 1rem 1rem 0.9rem;
  }

  .dashboard-main__content {
    padding: 0;
  }

  .dashboard-title__description {
    max-width: none;
    font-size: 0.88rem;
  }
}
</style>
