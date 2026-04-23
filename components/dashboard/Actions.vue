<script setup lang="ts">
import CredentialsDialog, { type CredentialState } from '~/components/global/CredentialsDialog.vue';
import { docsWebSite } from '~/config';
import { gotoLink } from '~/utils';

const credentialsDialogOpen = ref(false);
const credentialState = ref<CredentialState>('inactive');
const credentialPendingCount = ref(0);

const credentialBadgeText = computed(() => {
  const count = credentialPendingCount.value;
  if (count <= 0) return '';

  return count > 9 ? '+' : `${count}`;
});

const isCredentialActive = computed(() => credentialState.value === 'active');
const credentialLabel = computed(() => (isCredentialActive.value ? 'Credentials 已连接' : '抓取 Credentials'));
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
        icon="i-lucide:dog"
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

    <UTooltip text="开发文档">
      <UButton icon="i-lucide:book-open" color="neutral" variant="ghost" class="rounded-full" @click="gotoLink(docsWebSite)">
        <span class="hidden text-sm sm:inline">开发文档</span>
      </UButton>
    </UTooltip>
  </div>
</template>
