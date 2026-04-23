<script setup lang="ts">
import { getAddableWatchAccountCandidates } from '#shared/utils/watch-accounts';
import { fetchServerArticleAccounts, type ServerArticleAccountRow } from '~/apis/server';
import ColumnVisibilityPopover from '~/components/table/ColumnVisibilityPopover.vue';
import toastFactory from '~/composables/toast';
import { dashboardStatCardClass, dashboardTableCardUi, dashboardToolbarUi } from '~/utils/dashboard-ui';
import {
    type ColumnVisibilityState,
    createColumnVisibilityState,
    type DisplayColumn,
    getVisibleTableColumns,
} from '~/utils/table-columns';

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
const addLoading = ref(false);
const candidateLoading = ref(false);
const toggleLoading = ref<string | null>(null);
const addOpen = ref(false);
const editOpen = ref(false);
const candidates = ref<ServerArticleAccountRow[]>([]);
const selectedAddFakeid = ref('');
const addForm = reactive({
    crawl_cron: '0 20 * * *',
    analyze_cron: '0 22 * * *',
});
const editForm = reactive({
    fakeid: '',
    nickname: '',
    crawl_cron: '',
    analyze_cron: '',
});
const toast = toastFactory();

const tableColumns: DisplayColumn[] = [
    { key: 'nickname', label: '公众号', required: true },
    { key: 'crawl_cron', label: '爬取周期' },
    { key: 'analyze_cron', label: '分析周期' },
    { key: 'enabled', label: '状态' },
    { key: 'actions', label: '操作', required: true },
];
const columnVisibility = useLocalStorage<ColumnVisibilityState>(
    'tableColumnVisibility-watch-accounts',
    createColumnVisibilityState(tableColumns)
);
const visibleColumns = computed(() => getVisibleTableColumns(tableColumns, columnVisibility.value));
const enabledCount = computed(() => accounts.value.filter(account => account.enabled === 1).length);
const disabledCount = computed(() => accounts.value.length - enabledCount.value);

const addableCandidates = computed(() => getAddableWatchAccountCandidates(candidates.value, accounts.value));
const selectedAddAccount = computed(() =>
    addableCandidates.value.find(account => account.fakeid === selectedAddFakeid.value)
);
const addAccountOptions = computed(() =>
    addableCandidates.value.map(account => ({
        label: `${account.nickname || account.fakeid}${account.article_count ? `（${account.article_count} 篇）` : ''}${account.latest_title ? ` - ${account.latest_title}` : ''}`,
        value: account.fakeid,
        avatar: account.round_head_img ? { src: account.round_head_img } : undefined,
    }))
);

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

async function loadCandidates() {
    candidateLoading.value = true;
    try {
        const res = await fetchServerArticleAccounts();
        candidates.value = res.accounts;

        if (!addableCandidates.value.some(account => account.fakeid === selectedAddFakeid.value)) {
            selectedAddFakeid.value = addableCandidates.value[0]?.fakeid || '';
        }
    } catch (e: any) {
        console.error('Failed to load watch account candidates:', e);
        toast.error('加载失败', e?.data?.statusMessage || e?.message || '获取可添加公众号失败');
    } finally {
        candidateLoading.value = false;
    }
}

async function openAddModal() {
    addOpen.value = true;
    addForm.crawl_cron = '0 20 * * *';
    addForm.analyze_cron = '0 22 * * *';
    await loadCandidates();
}

async function addAccount() {
    if (!selectedAddAccount.value) {
        toast.info('提示', '请选择要添加监控的公众号');
        return;
    }

    addLoading.value = true;
    try {
        const account = selectedAddAccount.value;
        const res = await $fetch<{ success: boolean; account: WatchAccount }>('/api/watch/accounts', {
            method: 'POST',
            body: {
                fakeid: account.fakeid,
                nickname: account.nickname || account.fakeid,
                round_head_img: account.round_head_img || '',
                crawl_cron: addForm.crawl_cron,
                analyze_cron: addForm.analyze_cron,
                enabled: true,
            },
        });
        replaceAccount(res.account);
        addOpen.value = false;
        selectedAddFakeid.value = '';
        toast.success('添加成功', `已添加【${res.account.nickname}】为监控公众号`);
        await loadCandidates();
    } catch (e: any) {
        console.error('Add watch account failed:', e);
        toast.error('添加失败', e?.data?.statusMessage || e?.message || '添加监控公众号时出错');
    } finally {
        addLoading.value = false;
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
        const res = await $fetch<{ success: boolean; account: WatchAccount }>(
            `/api/watch/accounts/${editForm.fakeid}`,
            {
                method: 'PATCH',
                body: {
                    crawl_cron: editForm.crawl_cron,
                    analyze_cron: editForm.analyze_cron,
                },
            }
        );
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
        <UCard variant="outline" :ui="dashboardTableCardUi">
            <template #header>
                <div class="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div>
                        <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Watch Accounts</p>
                        <h3 class="mt-1 text-base font-semibold text-highlighted">监控公众号与定时策略</h3>
                        <p class="mt-1 text-sm text-muted">维护自动爬取与自动分析的 cron 配置，快速查看启停状态。</p>
                    </div>

                    <div class="grid gap-3 sm:grid-cols-3">
                        <div :class="dashboardStatCardClass">
                            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Accounts</p>
                            <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">
                                {{ accounts.length }}
                            </p>
                        </div>
                        <div :class="dashboardStatCardClass">
                            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Enabled</p>
                            <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">
                                {{ enabledCount }}
                            </p>
                        </div>
                        <div :class="dashboardStatCardClass">
                            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Disabled</p>
                            <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">
                                {{ disabledCount }}
                            </p>
                        </div>
                    </div>
                </div>
            </template>

            <UDashboardToolbar :ui="dashboardToolbarUi">
                <template #left>
                    <p class="text-sm text-muted">共 {{ accounts.length }} 个监控公众号</p>
                </template>
                <template #right>
                    <ColumnVisibilityPopover v-model="columnVisibility" :columns="tableColumns" />
                    <UButton
                        icon="i-lucide-plus"
                        size="sm"
                        color="primary"
                        :loading="candidateLoading"
                        @click="openAddModal"
                    >
                        添加监控公众号
                    </UButton>
                    <UButton
                        icon="i-lucide-refresh-cw"
                        size="sm"
                        color="neutral"
                        variant="ghost"
                        :loading="loading"
                        @click="loadAccounts"
                    >
                        刷新
                    </UButton>
                </template>
            </UDashboardToolbar>

            <div class="min-h-0 flex-1 overflow-auto">
                <UTable
                    sticky
                    :columns="visibleColumns"
                    :rows="accounts"
                    :loading="loading"
                    :empty-state="{ icon: 'i-lucide:eye-off', label: '暂无监控公众号' }"
                >
                    <template #nickname-data="{ row }">
                        <div class="flex items-center gap-2">
                            <img
                                v-if="row.round_head_img"
                                :src="row.round_head_img"
                                class="h-6 w-6 rounded-full border border-muted"
                                alt=""
                            />
                            <span class="font-medium text-highlighted">{{ row.nickname }}</span>
                        </div>
                    </template>

                    <template #crawl_cron-data="{ row }">
                        <code class="rounded-md bg-elevated px-1.5 py-0.5 text-xs text-toned">{{
                            row.crawl_cron
                        }}</code>
                    </template>

                    <template #analyze_cron-data="{ row }">
                        <code class="rounded-md bg-elevated px-1.5 py-0.5 text-xs text-toned">{{
                            row.analyze_cron
                        }}</code>
                    </template>

                    <template #enabled-data="{ row }">
                        <div class="flex items-center gap-2">
                            <UToggle
                                :model-value="row.enabled === 1"
                                size="sm"
                                :loading="toggleLoading === row.fakeid"
                                @update:model-value="value => updateEnabled(row, value === true)"
                            />
                            <UBadge :color="row.enabled ? 'success' : 'neutral'" variant="subtle">
                                {{ row.enabled ? '启用' : '停用' }}
                            </UBadge>
                        </div>
                    </template>

                    <template #actions-data="{ row }">
                        <div class="flex items-center gap-1">
                            <UButton
                                size="xs"
                                variant="ghost"
                                color="neutral"
                                icon="i-lucide-pencil"
                                @click="openEditModal(row)"
                            >
                                编辑
                            </UButton>
                            <UButton
                                size="xs"
                                variant="ghost"
                                color="primary"
                                icon="i-lucide-play"
                                :loading="triggerLoading === row.fakeid"
                                @click="triggerCrawl(row.fakeid)"
                            >
                                爬取
                            </UButton>
                            <UButton
                                size="xs"
                                variant="ghost"
                                color="error"
                                icon="i-lucide-trash-2"
                                @click="removeAccount(row.fakeid)"
                            >
                                移除
                            </UButton>
                        </div>
                    </template>
                </UTable>
            </div>
        </UCard>

        <UModal v-model:open="addOpen">
            <template #content>
                <UCard variant="outline" :ui="{ root: 'rounded-lg' }">
                    <template #header>
                        <div>
                            <h3 class="text-base font-semibold text-highlighted">添加监控公众号</h3>
                            <p class="text-xs text-muted">从已同步文章目录的公众号中选择一个加入定时监控</p>
                        </div>
                    </template>

                    <div class="space-y-4">
                        <UAlert
                            v-if="!candidateLoading && addableCandidates.length === 0"
                            color="warning"
                            variant="soft"
                            icon="i-lucide:info"
                            title="暂无可添加公众号"
                            description="请先在“已同步文章目录”中保留至少一个未加入监控的公众号，或先同步公众号消息列表。"
                        />

                        <UFormGroup label="公众号" name="fakeid">
                            <USelectMenu
                                v-model="selectedAddFakeid"
                                :items="addAccountOptions"
                                value-key="value"
                                label-key="label"
                                :search-input="false"
                                placeholder="选择公众号"
                                :loading="candidateLoading"
                                :disabled="addableCandidates.length === 0"
                            />
                            <template v-if="selectedAddAccount" #help>
                                <span class="block">fakeid: {{ selectedAddAccount.fakeid }}</span>
                                <span v-if="selectedAddAccount.latest_title" class="block">
                                    最近文章：{{ selectedAddAccount.latest_title }}
                                </span>
                                <span v-if="selectedAddAccount.latest_author_name" class="block">
                                    作者标识：{{ selectedAddAccount.latest_author_name }}
                                </span>
                            </template>
                        </UFormGroup>

                        <UFormGroup label="爬取周期" name="crawl_cron" help="标准 cron 表达式，例如 0 20 * * *">
                            <UInput v-model="addForm.crawl_cron" placeholder="0 20 * * *" />
                        </UFormGroup>
                        <UFormGroup label="分析周期" name="analyze_cron" help="标准 cron 表达式，例如 0 22 * * *">
                            <UInput v-model="addForm.analyze_cron" placeholder="0 22 * * *" />
                        </UFormGroup>
                    </div>

                    <template #footer>
                        <div class="flex justify-end gap-3">
                            <UButton color="neutral" variant="soft" @click="addOpen = false">取消</UButton>
                            <UButton
                                color="primary"
                                :loading="addLoading"
                                :disabled="!selectedAddAccount || candidateLoading"
                                @click="addAccount"
                            >
                                添加
                            </UButton>
                        </div>
                    </template>
                </UCard>
            </template>
        </UModal>

        <UModal v-model:open="editOpen">
            <template #content>
                <UCard variant="outline" :ui="{ root: 'rounded-lg' }">
                    <template #header>
                        <div class="flex items-center justify-between gap-3">
                            <div>
                                <h3 class="text-base font-semibold text-highlighted">编辑监控配置</h3>
                                <p class="text-xs text-muted">{{ editForm.nickname }}</p>
                            </div>
                            <code class="rounded bg-elevated px-2 py-1 text-xs text-toned">{{ editForm.fakeid }}</code>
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
                            <UButton color="neutral" variant="soft" @click="editOpen = false">取消</UButton>
                            <UButton color="primary" :loading="saveLoading" @click="saveAccount">保存</UButton>
                        </div>
                    </template>
                </UCard>
            </template>
        </UModal>
    </div>
</template>
