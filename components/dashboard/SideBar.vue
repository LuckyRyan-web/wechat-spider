<script setup lang="ts">
import BottomPanel from '~/components/dashboard/BottomPanel.vue';
import NavMenus from '~/components/dashboard/NavMenus.vue';
import { websiteName } from '~/config';
</script>

<template>
  <UDashboardSidebar
    id="primary"
    collapsible
    resizable
    :min-size="16"
    :default-size="18"
    :max-size="22"
    class="dashboard-sidebar__root"
    :ui="{
      root: 'overflow-hidden bg-default/80 backdrop-blur-xl lg:ms-3 lg:my-3 lg:min-h-[calc(100svh-1.5rem)] lg:rounded-[28px] lg:border lg:border-default lg:shadow-2xl',
      header: 'h-auto px-3 py-4 sm:px-4',
      body: 'px-3 py-2',
      footer: 'px-3 py-3',
      content: 'bg-default/95 backdrop-blur-xl',
      overlay: 'bg-black/30',
    }"
  >
    <template #header="{ collapsed }">
      <NuxtLink to="/dashboard/account" class="dashboard-sidebar__brand">
        <span class="dashboard-sidebar__logo">M</span>

        <div v-if="!collapsed" class="min-w-0">
          <p class="dashboard-sidebar__eyebrow">Workspace</p>
          <p class="dashboard-sidebar__title">{{ websiteName }}</p>
        </div>
      </NuxtLink>
    </template>

    <template #default="{ collapsed }">
      <NavMenus :collapsed="collapsed" />
    </template>

    <template #footer="{ collapsed }">
      <BottomPanel :collapsed="collapsed" />
    </template>
  </UDashboardSidebar>
</template>

<style scoped>
.dashboard-sidebar__root {
  position: relative;
  isolation: isolate;
}

.dashboard-sidebar__root::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.14), transparent 28%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.52) 0%, rgba(255, 255, 255, 0.06) 100%);
}

.dashboard-sidebar__root > * {
  position: relative;
  z-index: 1;
}

.dashboard-sidebar__brand {
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: 0.9rem;
  border-radius: 1rem;
  padding: 0.25rem 0.35rem;
  transition:
    background-color 180ms ease,
    transform 180ms ease;
}

.dashboard-sidebar__brand:hover {
  background: rgba(255, 255, 255, 0.56);
  transform: translateY(-1px);
}

.dashboard-sidebar__logo {
  display: inline-flex;
  height: 2.75rem;
  width: 2.75rem;
  align-items: center;
  justify-content: center;
  border-radius: 1rem;
  background: #0f172a;
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: -0.04em;
  color: #f8fafc;
  box-shadow: 0 10px 25px rgba(15, 23, 42, 0.16);
}

.dashboard-sidebar__eyebrow {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: #0369a1;
}

.dashboard-sidebar__title {
  margin-top: 0.25rem;
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: #0f172a;
}

:global(.dark) .dashboard-sidebar__root::before {
  background:
    radial-gradient(circle at top left, rgba(56, 189, 248, 0.18), transparent 28%),
    linear-gradient(180deg, rgba(15, 23, 42, 0.3) 0%, rgba(15, 23, 42, 0.05) 100%);
}

:global(.dark) .dashboard-sidebar__brand:hover {
  background: rgba(15, 23, 42, 0.36);
}

:global(.dark) .dashboard-sidebar__logo {
  background: #e2e8f0;
  color: #0f172a;
}

:global(.dark) .dashboard-sidebar__eyebrow {
  color: #7dd3fc;
}

:global(.dark) .dashboard-sidebar__title {
  color: #f8fafc;
}
</style>
