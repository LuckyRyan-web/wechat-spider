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
        :ui="{
            root: 'overflow-hidden bg-default lg:border-r lg:border-default',
            header: 'h-auto px-3 py-4 sm:px-4',
            body: 'px-2 py-2',
            footer: 'px-2 pb-3 pt-2',
            content: 'bg-default',
            overlay: 'bg-black/40',
        }"
    >
        <template #header="{ collapsed }">
            <NuxtLink
                to="/dashboard/account"
                class="flex w-full min-w-0 items-center gap-3 rounded-lg px-1 py-1.5 transition-colors hover:bg-elevated/50"
            >
                <span
                    class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-elevated text-sm font-semibold text-highlighted ring ring-default"
                >
                    M
                </span>

                <div v-if="!collapsed" class="min-w-0">
                    <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Workspace</p>
                    <p class="truncate text-sm font-semibold text-highlighted">{{ websiteName }}</p>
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
