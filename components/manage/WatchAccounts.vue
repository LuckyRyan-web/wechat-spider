<script setup lang="ts">
interface WatchAccount {
  fakeid: string;
  nickname: string;
  round_head_img: string;
  enabled: number;
  crawl_cron: string;
  analyze_cron: string;
  created_at: number;
  updated_at: number;
}

const accounts = ref<WatchAccount[]>([]);
const loading = ref(false);
const triggerLoading = ref<string | null>(null);

const columns = [
  { key: 'nickname', label: '公众号' },
  { key: 'crawl_cron', label: '爬取周期' },
  { key: 'analyze_cron', label: '分析周期' },
  { key: 'enabled', label: '状态' },
  { key: 'actions', label: '操作' },
];

async function loadAccounts() {
  loading.value = true;
  try {
    const res = await $fetch<{ accounts: WatchAccount[] }>('/api/watch/accounts');
    accounts.value = res.accounts;
  } catch (e) {
    console.error('Failed to load watch accounts:', e);
  } finally {
    loading.value = false;
  }
}

async function triggerCrawl(fakeid: string) {
  triggerLoading.value = fakeid;
  try {
    await $fetch('/api/watch/trigger', {
      method: 'POST',
      body: { fakeid },
    });
  } catch (e: any) {
    console.error('Trigger crawl failed:', e);
    alert(e?.data?.statusMessage || e?.message || '触发爬取失败');
  } finally {
    triggerLoading.value = null;
  }
}

async function removeAccount(fakeid: string) {
  if (!confirm('确定要移除该监控公众号吗？')) return;
  try {
    await $fetch(`/api/watch/accounts/${fakeid}`, { method: 'DELETE' });
    accounts.value = accounts.value.filter(a => a.fakeid !== fakeid);
  } catch (e) {
    console.error('Delete failed:', e);
  }
}

function formatTime(ts: number) {
  if (!ts) return '-';
  return new Date(ts * 1000).toLocaleString('zh-CN');
}

onMounted(() => loadAccounts());
</script>

<template>
  <div>
    <div class="flex items-center justify-between mb-4">
      <p class="text-sm text-gray-500">
        共 {{ accounts.length }} 个监控公众号
      </p>
      <UButton icon="i-lucide:refresh-cw" size="xs" variant="ghost" :loading="loading" @click="loadAccounts">
        刷新
      </UButton>
    </div>

    <UTable :columns="columns" :rows="accounts" :loading="loading" :empty-state="{ icon: 'i-lucide:eye-off', label: '暂无监控公众号' }">
      <template #nickname-data="{ row }">
        <div class="flex items-center gap-2">
          <img
            v-if="row.round_head_img"
            :src="row.round_head_img"
            class="w-6 h-6 rounded-full border border-gray-200"
            alt=""
          />
          <span class="font-medium">{{ row.nickname }}</span>
        </div>
      </template>

      <template #crawl_cron-data="{ row }">
        <code class="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">{{ row.crawl_cron }}</code>
      </template>

      <template #analyze_cron-data="{ row }">
        <code class="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">{{ row.analyze_cron }}</code>
      </template>

      <template #enabled-data="{ row }">
        <UBadge :color="row.enabled ? 'green' : 'gray'" variant="subtle">
          {{ row.enabled ? '启用' : '停用' }}
        </UBadge>
      </template>

      <template #actions-data="{ row }">
        <div class="flex items-center gap-1">
          <UButton
            size="xs"
            variant="ghost"
            icon="i-lucide:play"
            :loading="triggerLoading === row.fakeid"
            @click="triggerCrawl(row.fakeid)"
          >
            爬取
          </UButton>
          <UButton
            size="xs"
            variant="ghost"
            color="red"
            icon="i-lucide:trash-2"
            @click="removeAccount(row.fakeid)"
          >
            移除
          </UButton>
        </div>
      </template>
    </UTable>
  </div>
</template>
