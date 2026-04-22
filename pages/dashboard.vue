<template>
  <div class="dashboard-shell">
    <SideBar />

    <div class="dashboard-main">
      <div class="dashboard-main__glow dashboard-main__glow--primary"></div>
      <div class="dashboard-main__glow dashboard-main__glow--secondary"></div>

      <div class="dashboard-main__frame">
        <header class="dashboard-main__topbar">
          <div class="dashboard-title">
            <div id="title"></div>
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
import GlobalActions from '~/components/dashboard/Actions.vue';
import SideBar from '~/components/dashboard/SideBar.vue';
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
  min-height: 88px;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
  padding: 1.5rem 1.75rem 1.25rem;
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
  margin-top: 0.35rem;
  font-size: clamp(1.85rem, 2.4vw, 2.4rem);
  line-height: 1;
  letter-spacing: -0.05em;
  color: #0f172a;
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
    padding: 1rem 1rem 0.9rem;
  }

  .dashboard-main__content {
    padding: 0;
  }
}
</style>
