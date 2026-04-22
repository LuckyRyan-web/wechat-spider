<script setup lang="ts">
interface NavItem {
  name: string;
  icon: string;
  href: string;
  insider?: boolean;
  tags?: string[];
}

const items = ref<NavItem[]>([
  { name: '公众号管理', icon: 'i-lucide:users', href: '/dashboard/account' },
  { name: '文章下载', icon: 'i-lucide:file-down', href: '/dashboard/article' },
  { name: '单篇文章下载', icon: 'i-lucide:file-text', href: '/dashboard/single' },
  { name: '合集下载', icon: 'i-lucide:library-big', href: '/dashboard/album' },
  // { name: '公共代理', icon: 'i-lucide:globe', href: '/dashboard/proxy' },
  // { name: 'API', icon: 'i-lucide:cable', href: '/dashboard/api' },
  { name: '任务管理', icon: 'i-lucide:list-checks', href: '/dashboard/manage' },
  { name: '设置', icon: 'i-lucide:settings', href: '/dashboard/settings' },
]);
</script>

<template>
  <nav class="flex h-full flex-col">
    <div class="px-3 pb-3">
      <p class="text-xs font-semibold uppercase tracking-[0.28em] text-slate-500">Navigation</p>
    </div>

    <ul class="flex flex-col gap-1.5">
      <li v-for="item in items" :key="item.name">
        <NuxtLink :to="item.href" class="nav-link">
          <span class="nav-link__icon">
            <UIcon :name="item.icon" class="size-5" />
          </span>
          <p class="flex-1">{{ item.name }}</p>
          <UBadge v-if="item.tags" v-for="tag in item.tags" color="fuchsia" variant="subtle">{{ tag }}</UBadge>
          <UIcon name="i-lucide:chevron-right" class="nav-link__chevron size-4" />
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.nav-link {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  min-height: 2.95rem;
  padding: 0.62rem 0.9rem;
  border-radius: 1rem;
  color: #cbd5e1;
  transition:
    background-color 180ms ease,
    color 180ms ease,
    transform 180ms ease,
    box-shadow 180ms ease;
}

.nav-link__icon {
  display: flex;
  height: 2.05rem;
  width: 2.05rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.85rem;
  background: rgba(255, 255, 255, 0.05);
  color: #e2e8f0;
  transition: background-color 180ms ease;
}

.nav-link__chevron {
  opacity: 0;
  transform: translateX(-4px);
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.nav-link.router-link-active {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.18), rgba(59, 130, 246, 0.12));
  color: #f8fafc;
  box-shadow: inset 0 0 0 1px rgba(125, 211, 252, 0.12);
  font-weight: 700;
}

.nav-link.router-link-active .nav-link__icon {
  background: rgba(255, 255, 255, 0.12);
}

.nav-link.router-link-active .nav-link__chevron {
  opacity: 1;
  transform: translateX(0);
}

.nav-link:not(.router-link-active) {
  color: #cbd5e1;
}

.nav-link:not(.router-link-active):hover {
  transform: translateX(2px);
  background: rgba(255, 255, 255, 0.05);
  color: #f8fafc;
}

.nav-link:not(.router-link-active):hover .nav-link__icon,
.nav-link:not(.router-link-active):focus-visible .nav-link__icon {
  background: rgba(255, 255, 255, 0.12);
}

.nav-link:hover .nav-link__chevron,
.nav-link:focus-visible .nav-link__chevron {
  opacity: 1;
  transform: translateX(0);
}
</style>
