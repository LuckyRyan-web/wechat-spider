<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui';
import CredentialsDialog, { type CredentialState } from '~/components/global/CredentialsDialog.vue';
import { docsWebSite } from '~/config';
import { gotoLink } from '~/utils';

type ThemePreference = 'system' | 'light' | 'dark';

const credentialsDialogOpen = ref(false);
const credentialState = ref<CredentialState>('inactive');
const credentialPendingCount = ref(0);
const colorMode = useColorMode();

const credentialBadgeText = computed(() => {
    const count = credentialPendingCount.value;
    if (count <= 0) return '';

    return count > 9 ? '+' : `${count}`;
});

const isCredentialActive = computed(() => credentialState.value === 'active');
const credentialLabel = computed(() => (isCredentialActive.value ? 'Credentials 已连接' : '抓取 Credentials'));

const themeLabelMap: Record<ThemePreference, string> = {
    system: '跟随系统',
    light: '浅色',
    dark: '暗色',
};

const themeIconMap: Record<ThemePreference, string> = {
    system: 'i-lucide-monitor',
    light: 'i-lucide-sun',
    dark: 'i-lucide-moon',
};

const themePreference = computed<ThemePreference>(() => {
    const preference = colorMode.preference;

    if (preference === 'light' || preference === 'dark' || preference === 'system') {
        return preference;
    }

    return 'system';
});

const resolvedThemeLabel = computed(() => (colorMode.value === 'dark' ? '暗色' : '浅色'));
const themeTriggerLabel = computed(() => themeLabelMap[themePreference.value]);
const themeTriggerIcon = computed(() => themeIconMap[themePreference.value]);
const isThemeSwitchDisabled = computed(() => colorMode.forced);

const themeTooltip = computed(() => {
    if (isThemeSwitchDisabled.value) {
        return '当前页面主题已锁定';
    }

    if (themePreference.value === 'system') {
        return `主题：跟随系统（当前为${resolvedThemeLabel.value}）`;
    }

    return `主题：${themeTriggerLabel.value}`;
});

function setThemePreference(preference: ThemePreference) {
    colorMode.preference = preference;
}

const themeItems = computed<DropdownMenuItem[][]>(() => [
    [
        {
            label: '切换主题',
            type: 'label',
        },
    ],
    [
        {
            label: themePreference.value === 'light' ? '浅色（当前）' : '浅色',
            icon: 'i-lucide-sun',
            onSelect: () => setThemePreference('light'),
        },
        {
            label: themePreference.value === 'dark' ? '暗色（当前）' : '暗色',
            icon: 'i-lucide-moon',
            onSelect: () => setThemePreference('dark'),
        },
        {
            label: themePreference.value === 'system' ? `跟随系统（当前为${resolvedThemeLabel.value}）` : '跟随系统',
            icon: 'i-lucide-monitor',
            onSelect: () => setThemePreference('system'),
        },
    ],
]);
</script>

<template>
    <div class="flex items-center gap-2">
        <CredentialsDialog
            v-model:open="credentialsDialogOpen"
            v-model:state="credentialState"
            @update:pending-count="credentialPendingCount = $event"
        />

        <UTooltip :text="isCredentialActive ? 'Credentials 已激活' : '抓取 Credentials'">
            <UButton
                icon="i-lucide-dog"
                :color="isCredentialActive ? 'primary' : 'neutral'"
                :variant="isCredentialActive ? 'soft' : 'outline'"
                class="rounded-full"
                @click="credentialsDialogOpen = true"
            >
                <span class="hidden text-sm sm:inline">{{ credentialLabel }}</span>
                <UBadge
                    v-if="credentialBadgeText"
                    color="error"
                    variant="solid"
                    size="sm"
                    class="ms-1 rounded-full px-1.5"
                >
                    {{ credentialBadgeText }}
                </UBadge>
            </UButton>
        </UTooltip>

        <UDropdownMenu :items="themeItems" :modal="false" :disabled="isThemeSwitchDisabled" :content="{ align: 'end' }">
            <UButton
                :icon="themeTriggerIcon"
                color="neutral"
                variant="ghost"
                class="rounded-full"
                :disabled="isThemeSwitchDisabled"
                :title="themeTooltip"
                :aria-label="themeTooltip"
            >
                <span class="hidden text-sm sm:inline">{{ themeTriggerLabel }}</span>
            </UButton>
        </UDropdownMenu>

        <UTooltip text="开发文档">
            <UButton
                icon="i-lucide-book-open"
                color="neutral"
                variant="ghost"
                class="rounded-full"
                @click="gotoLink(docsWebSite)"
            >
                <span class="hidden text-sm sm:inline">开发文档</span>
            </UButton>
        </UTooltip>
    </div>
</template>
