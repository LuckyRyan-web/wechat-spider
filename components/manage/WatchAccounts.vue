<script setup lang="ts">
import toastFactory from '~/composables/toast';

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
const saveLoading = ref(false);
const toggleLoading = ref<string | null>(null);
const editOpen = ref(false);
const editForm = reactive({
  fakeid: '',
  nickname: '',
  crawl_cron: '',
  analyze_cron: '',
});
const toast = toastFactory();

const columns = [
  { key: 'nickname', label: '公众号' },
  { key: 'crawl_cron', label: '爬取周期' },
  { key: 'analyze_cron', label: '分析周期' },
  { key: 'enabled', label: '状态' },
  { key: 'actions', label: '操作' },
];

function replaceAccount(nextAccount: WatchAccount) {
  const index = accounts.value.findIndex(account => account.fakeid === nextAccount.fakeid);
  if (index === -1) {
    accounts.value.unshift(nextAccount);
    return;
  }

  accounts.value[index] = nextAccount;
}

async function loadAccounts() {
  loading.value = true;
  try {
    const res = await $fetch<{ accounts: WatchAccount[] }>('/api/watch/accounts');
    accounts.value = res.accounts;
  } catch (e) {
    console.error('Failed to load watch accounts:', e);
    toast.error('加载失败', '获取监控公众号列表失败');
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
    toast.success('已触发爬取', '任务已提交到服务端执行');
  } catch (e: any) {
    console.error('Trigger crawl failed:', e);
    toast.error('触发爬取失败', e?.data?.statusMessage || e?.message || '未知错误');
  } finally {
    triggerLoading.value = null;
  }
}

function openEditModal(account: WatchAccount) {
  editForm.fakeid = account.fakeid;
  editForm.nickname = account.nickname;
  editForm.crawl_cron = account.crawl_cron;
  editForm.analyze_cron = account.analyze_cron;
  editOpen.value = true;
}

async function saveAccount() {
  saveLoading.value = true;
  try {
    const res = await $fetch<{ success: boolean; account: WatchAccount }>(`/api/watch/accounts/${editForm.fakeid}`, {
      method: 'PATCH',
      body: {
        crawl_cron: editForm.crawl_cron,
        analyze_cron: editForm.analyze_cron,
      },
    });
    replaceAccount(res.account);
    editOpen.value = false;
    toast.success('保存成功', `已更新【${res.account.nickname}】的监控配置`);
  } catch (e: any) {
    console.error('Save watch account failed:', e);
    toast.error('保存失败', e?.data?.statusMessage || e?.message || '未知错误');
  } finally {
    saveLoading.value = false;
  }
}

async function updateEnabled(account: WatchAccount, enabled: boolean) {
  toggleLoading.value = account.fakeid;
  try {
    const res = await $fetch<{ success: boolean; account: WatchAccount }>(`/api/watch/accounts/${account.fakeid}`, {
      method: 'PATCH',
      body: {
        enabled,
      },
    });
    replaceAccount(res.account);
    toast.success(enabled ? '已启用监控' : '已停用监控', `【${res.account.nickname}】的定时任务已更新`);
  } catch (e: any) {
    console.error('Toggle watch account failed:', e);
    toast.error('更新状态失败', e?.data?.statusMessage || e?.message || '未知错误');
  } finally {
    toggleLoading.value = null;
  }
}

async function removeAccount(fakeid: string) {
  if (!confirm('确定要移除该监控公众号吗？')) return;
  try {
    await $fetch(`/api/watch/accounts/${fakeid}`, { method: 'DELETE' });
    accounts.value = accounts.value.filter(a => a.fakeid !== fakeid);
    toast.success('移除成功', '监控公众号已移除');
  } catch (e) {
    console.error('Delete failed:', e);
    toast.error('移除失败', '删除监控公众号时出错');
  }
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
        <div class="flex items-center gap-2">
          <UToggle
            :model-value="row.enabled === 1"
            size="sm"
            :loading="toggleLoading === row.fakeid"
            @update:model-value="value => updateEnabled(row, value === true)"
          />
          <UBadge :color="row.enabled ? 'green' : 'gray'" variant="subtle">
            {{ row.enabled ? '启用' : '停用' }}
          </UBadge>
        </div>
      </template>

      <template #actions-data="{ row }">
        <div class="flex items-center gap-1">
          <UButton
            size="xs"
            variant="ghost"
            icon="i-lucide:pencil"
            @click="openEditModal(row)"
          >
            编辑
          </UButton>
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

    <UModal v-model="editOpen">
      <UCard>
        <template #header>
          <div class="flex items-center justify-between gap-3">
            <div>
              <h3 class="text-base font-semibold">编辑监控配置</h3>
              <p class="text-xs text-gray-500">{{ editForm.nickname }}</p>
            </div>
            <code class="text-xs bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">{{ editForm.fakeid }}</code>
          </div>
        </template>

        <div class="space-y-4">
          <UFormGroup label="爬取周期" name="crawl_cron" help="标准 cron 表达式，例如 0 20 * * *">
            <UInput v-model="editForm.crawl_cron" placeholder="0 20 * * *" />
          </UFormGroup>
          <UFormGroup label="分析周期" name="analyze_cron" help="标准 cron 表达式，例如 0 22 * * *">
            <UInput v-model="editForm.analyze_cron" placeholder="0 22 * * *" />
          </UFormGroup>
        </div>

        <template #footer>
          <div class="flex justify-end gap-3">
            <UButton color="white" @click="editOpen = false">取消</UButton>
            <UButton color="black" :loading="saveLoading" @click="saveAccount">保存</UButton>
          </div>
        </template>
      </UCard>
    </UModal>
  </div>
</template>
