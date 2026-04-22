<script setup lang="ts">
import { formatDistance } from 'date-fns';
import { request } from '#shared/utils/request';
import LoginModal from '~/components/modal/Login.vue';
import StorageUsage from '~/components/StorageUsage.vue';
import { IMAGE_PROXY } from '~/config';
import type { LogoutResponse } from '~/types/types';

const loginAccount = useLoginAccount();
const modal = useModal();

const now = ref(new Date());
const distance = computed(() => {
  return (
    loginAccount.value &&
    formatDistance(new Date(loginAccount.value.expires), now.value, {
      includeSeconds: true,
      locale: {
        formatDistance: function (token, count, options) {
          if (now.value >= new Date(loginAccount.value.expires)) {
            window.clearInterval(timer);
            setTimeout(() => {
              loginAccount.value = null;
            }, 0);
            return '已过期';
          }

          switch (token) {
            case 'aboutXHours':
              return '大约' + count + '个小时';
            case 'aboutXMonths':
              return '大约' + count + '个月';
            case 'aboutXWeeks':
              return '大约' + count + '周';
            case 'aboutXYears':
              return '大约' + count + '年';
            case 'lessThanXMinutes':
              return '小于' + count + '分钟';
            case 'almostXYears':
              return '接近' + count + '年';
            case 'halfAMinute':
              return '半分钟';
            case 'lessThanXSeconds':
              return '小于' + count + '秒';
            case 'overXYears':
              return '超过' + count + '年';
            case 'xDays':
              return count + '天';
            case 'xHours':
              return count + '个小时';
            case 'xMinutes':
              return count + '分钟';
            case 'xMonths':
              return count + '个月';
            case 'xSeconds':
              return count + '秒';
            case 'xWeeks':
              return count + '周';
            case 'xYears':
              return count + '年';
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
  return value === '已过期' || value.includes('分钟') || value.includes('秒');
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
  <footer class="flex flex-col gap-2 rounded-[22px] border border-white/10 bg-white/5 p-3">
    <div v-if="loginAccount" class="space-y-3">
      <div class="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
        <img
          v-if="loginAccount.avatar"
          :src="IMAGE_PROXY + loginAccount.avatar"
          alt=""
          class="size-10 rounded-full ring-2 ring-sky-400/30"
        />
        <UTooltip
          v-if="loginAccount.nickname"
          class="flex-1 overflow-hidden"
          :popper="{ placement: 'top-start', offsetDistance: 16 }"
        >
          <template #text>
            <span>{{ loginAccount.nickname }}</span>
          </template>
          <span class="overflow-hidden text-ellipsis whitespace-nowrap font-medium text-slate-100">
            {{ loginAccount.nickname }}
          </span>
        </UTooltip>

        <UButton
          icon="i-heroicons-arrow-left-start-on-rectangle-16-solid"
          :loading="logoutBtnLoading"
          class="rounded-full bg-white/10 text-white hover:bg-rose-500 disabled:bg-rose-500"
          @click="logout"
          >退出
        </UButton>
      </div>

      <div class="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm">
        <span class="text-slate-400">登录信息剩余</span>
        <span class="font-mono font-semibold" :class="warning ? 'text-rose-400' : 'text-emerald-300'">
          {{ distance }}
        </span>
      </div>
    </div>

    <div v-else class="space-y-2">
      <p class="text-xs font-semibold uppercase tracking-[0.28em] text-slate-500">Session</p>
      <UButton color="white" variant="solid" class="w-full justify-center rounded-full text-slate-950" @click="login">
        登录公众号
      </UButton>
    </div>

    <div class="rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5">
      <StorageUsage />
    </div>
  </footer>
</template>
