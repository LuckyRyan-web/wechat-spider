<script setup lang="ts">
import { formatDistance } from 'date-fns';
import { request } from '#shared/utils/request';
import LoginModal from '~/components/modal/Login.vue';
import { IMAGE_PROXY } from '~/config';
import type { LogoutResponse } from '~/types/types';

defineProps<{
    collapsed?: boolean;
}>();

const loginAccount = useLoginAccount();
const modal = useModal();

const now = ref(new Date());
const avatarSrc = computed(() => (loginAccount.value?.avatar ? IMAGE_PROXY + loginAccount.value.avatar : ''));
const accountLabel = computed(() => loginAccount.value?.nickname || '当前登录账号');
const avatarFallback = computed(() => accountLabel.value.slice(0, 1).toUpperCase());

const distance = computed(() => {
    return (
        loginAccount.value &&
        formatDistance(new Date(loginAccount.value.expires), now.value, {
            includeSeconds: true,
            locale: {
                formatDistance(token, count) {
                    if (now.value >= new Date(loginAccount.value!.expires)) {
                        window.clearInterval(timer);
                        setTimeout(() => {
                            loginAccount.value = null;
                        }, 0);
                        return '已过期';
                    }

                    switch (token) {
                        case 'aboutXHours':
                            return `大约${count}个小时`;
                        case 'aboutXMonths':
                            return `大约${count}个月`;
                        case 'aboutXWeeks':
                            return `大约${count}周`;
                        case 'aboutXYears':
                            return `大约${count}年`;
                        case 'lessThanXMinutes':
                            return `小于${count}分钟`;
                        case 'almostXYears':
                            return `接近${count}年`;
                        case 'halfAMinute':
                            return '半分钟';
                        case 'lessThanXSeconds':
                            return `小于${count}秒`;
                        case 'overXYears':
                            return `超过${count}年`;
                        case 'xDays':
                            return `${count}天`;
                        case 'xHours':
                            return `${count}个小时`;
                        case 'xMinutes':
                            return `${count}分钟`;
                        case 'xMonths':
                            return `${count}个月`;
                        case 'xSeconds':
                            return `${count}秒`;
                        case 'xWeeks':
                            return `${count}周`;
                        case 'xYears':
                            return `${count}年`;
                        default:
                            return 'unknown';
                    }
                },
            },
        })
    );
});

const warning = computed(() => {
    const value = distance.value;
    return value === '已过期' || value?.includes('分钟') || value?.includes('秒');
});

const sessionStatus = computed(() => {
    if (!loginAccount.value) return '未连接';
    return warning.value ? '即将过期' : '已连接';
});

function login() {
    modal.open(LoginModal);
}

const logoutBtnLoading = ref(false);

async function logout() {
    try {
        logoutBtnLoading.value = true;
        await request<LogoutResponse>('/api/web/mp/logout');
        loginAccount.value = null;
    } catch (error: any) {
        alert(error?.message || '退出失败，请稍后重试');
    } finally {
        logoutBtnLoading.value = false;
    }
}

let timer: number;
onMounted(() => {
    timer = window.setInterval(() => {
        now.value = new Date();
    }, 1000);
});

onUnmounted(() => {
    window.clearInterval(timer);
});
</script>

<template>
    <div v-if="collapsed" class="flex w-full flex-col items-center gap-2">
        <UTooltip v-if="loginAccount" :text="accountLabel">
            <div class="flex items-center justify-center rounded-full border border-default bg-elevated/50 p-1">
                <UAvatar v-if="avatarSrc" :src="avatarSrc" :alt="accountLabel" size="md" />
                <span
                    v-else
                    class="inline-flex size-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
                >
                    {{ avatarFallback }}
                </span>
            </div>
        </UTooltip>

        <UTooltip :text="loginAccount ? `剩余 ${distance}` : '登录公众号'">
            <UButton
                :icon="loginAccount ? 'i-lucide:log-out' : 'i-lucide:log-in'"
                square
                :loading="logoutBtnLoading"
                :color="loginAccount ? 'neutral' : 'primary'"
                :variant="loginAccount ? 'ghost' : 'soft'"
                @click="loginAccount ? logout() : login()"
            />
        </UTooltip>
    </div>

    <div v-else class="w-full rounded-lg border border-default bg-elevated/30 p-3">
        <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
                <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Session</p>
                <p class="mt-1 text-sm font-semibold text-highlighted">
                    {{ loginAccount ? '公众号登录状态' : '连接公众号账号' }}
                </p>
            </div>

            <UBadge :color="loginAccount ? (warning ? 'warning' : 'success') : 'neutral'" variant="subtle" size="sm">
                {{ sessionStatus }}
            </UBadge>
        </div>

        <div class="mt-3 flex flex-col gap-3">
            <template v-if="loginAccount">
                <div class="flex items-center gap-3">
                    <div class="shrink-0">
                        <UAvatar v-if="avatarSrc" :src="avatarSrc" :alt="accountLabel" size="lg" />
                        <span
                            v-else
                            class="inline-flex size-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
                        >
                            {{ avatarFallback }}
                        </span>
                    </div>

                    <div class="min-w-0 flex-1">
                        <UTooltip :content="{ side: 'top', align: 'start', sideOffset: 12 }">
                            <template #content>
                                <span>{{ accountLabel }}</span>
                            </template>

                            <p class="truncate text-sm font-semibold text-highlighted">
                                {{ accountLabel }}
                            </p>
                        </UTooltip>

                        <p class="mt-1 text-xs leading-5 text-muted">扫码登录后，当前工作区会继续复用同一份登录态。</p>
                    </div>
                </div>

                <div
                    class="flex items-center justify-between gap-3 rounded-md border border-default bg-default/70 px-3 py-2"
                >
                    <span class="text-sm text-muted">登录信息剩余</span>
                    <span
                        class="font-mono text-sm font-semibold"
                        :class="
                            warning ? 'text-amber-600 dark:text-amber-300' : 'text-emerald-600 dark:text-emerald-300'
                        "
                    >
                        {{ distance }}
                    </span>
                </div>

                <UButton
                    icon="i-lucide:log-out"
                    color="neutral"
                    variant="outline"
                    :loading="logoutBtnLoading"
                    block
                    @click="logout"
                >
                    退出登录
                </UButton>
            </template>

            <template v-else>
                <p class="text-sm leading-6 text-muted">登录公众号后可以搜索账号、同步文章，并管理长期下载任务。</p>

                <UButton icon="i-lucide:log-in" color="primary" variant="soft" block @click="login">
                    登录公众号
                </UButton>
            </template>
        </div>
    </div>
</template>
