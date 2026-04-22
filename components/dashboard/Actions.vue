<script setup lang="ts">
import CredentialsDialog, { type CredentialState } from '~/components/global/CredentialsDialog.vue';
import QQGroupModal from '~/components/modal/QQGroup.vue';
import { docsWebSite } from '~/config';
import { gotoLink } from '~/utils';

const modal = useModal();

// CredentialDialog 相关变量
const credentialsDialogOpen = ref(false);
const credentialState = ref<CredentialState>('inactive');
const credentialPendingCount = ref(0);
const credentialBadgeText = computed(() => {
  const count = credentialPendingCount.value;
  if (count <= 0) return '';
  return count > 9 ? '+' : `${count}`;
});
const isCredentialActive = computed(() => credentialState.value === 'active');
</script>

<template>
  <ul class="hidden items-center gap-3 md:flex">
    <li>
      <CredentialsDialog v-model:open="credentialsDialogOpen" v-model:state="credentialState"
        @update:pending-count="credentialPendingCount = $event" />
      <UTooltip :text="isCredentialActive ? 'Credentials 已激活' : '抓取 Credentials'">
        <button
          class="action-pill"
          :class="isCredentialActive ? 'action-pill--active' : ''"
          @click="credentialsDialogOpen = true"
        >
          <UIcon name="i-lucide:dog" class="size-5" />
          <span class="text-sm font-medium">{{ isCredentialActive ? 'Credentials 已连接' : '抓取 Credentials' }}</span>
          <span
            v-if="credentialBadgeText"
            class="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white"
          >
            {{ credentialBadgeText }}
          </span>
        </button>
      </UTooltip>
    </li>

    <li>
      <UTooltip text="文档">
        <button class="action-pill" @click="gotoLink(docsWebSite)">
          <UIcon name="i-lucide:book-open" class="size-5" />
          <span class="text-sm font-medium">开发文档</span>
        </button>
      </UTooltip>
    </li>
  </ul>
</template>

<style scoped>
.action-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  border: 1px solid rgba(203, 213, 225, 0.9);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.78);
  padding: 0.7rem 1rem;
  color: #475569;
  transition:
    border-color 180ms ease,
    background-color 180ms ease,
    color 180ms ease,
    transform 180ms ease;
}

.action-pill:hover {
  transform: translateY(-1px);
  border-color: #cbd5e1;
  background: rgba(255, 255, 255, 0.95);
  color: #0f172a;
}

.action-pill--active {
  border-color: rgba(14, 165, 233, 0.25);
  background: rgba(224, 242, 254, 0.9);
  color: #0369a1;
}
</style>
