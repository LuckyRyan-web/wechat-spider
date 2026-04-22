<script setup lang="ts">
import BottomPanel from '~/components/dashboard/BottomPanel.vue';
import NavMenus from '~/components/dashboard/NavMenus.vue';
import { websiteName } from '~/config';
</script>

<template>
  <aside class="dashboard-sidebar hidden h-screen w-[300px] flex-shrink-0 p-4 md:flex">
    <div class="dashboard-sidebar__card">
      <div class="dashboard-sidebar__brand">
        <NuxtLink to="/dashboard/account" class="dashboard-sidebar__brand-link">
          <span class="dashboard-sidebar__logo">M</span>
          <div>
            <p class="dashboard-sidebar__title">{{ websiteName }}</p>
          </div>
        </NuxtLink>
      </div>

      <div class="dashboard-sidebar__nav">
        <NavMenus />
      </div>

      <div class="dashboard-sidebar__footer">
        <BottomPanel />
      </div>
    </div>
  </aside>
</template>

<style scoped>
.dashboard-sidebar__card {
  display: flex;
  height: 100%;
  width: 100%;
  flex-direction: column;
  overflow: hidden;
  border-radius: 2rem;
  background:
    radial-gradient(circle at top left, rgba(56, 189, 248, 0.16), transparent 24%),
    linear-gradient(180deg, #06111f 0%, #0f172a 48%, #111c32 100%);
  color: #f8fafc;
  box-shadow: 0 28px 80px rgba(15, 23, 42, 0.26);
}

.dashboard-sidebar__brand {
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
  padding: 1.25rem 1.5rem 1rem;
}

.dashboard-sidebar__brand-link {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.dashboard-sidebar__logo {
  display: flex;
  height: 3rem;
  width: 3rem;
  align-items: center;
  justify-content: center;
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.1);
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: -0.04em;
}

.dashboard-sidebar__eyebrow {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: #7dd3fc;
}

.dashboard-sidebar__title {
  margin-top: 0.3rem;
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: #f8fafc;
}

.dashboard-sidebar__nav {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  padding: 1rem 1rem 0;
}

.dashboard-sidebar__footer {
  flex-shrink: 0;
  padding: 1rem;
}
</style>
