<script setup lang="ts">
import ColumnVisibilityPopover from '~/components/table/ColumnVisibilityPopover.vue';
import { dashboardTableCardUi, dashboardToolbarUi } from '~/utils/dashboard-ui';
import {
    type ColumnVisibilityState,
    createColumnVisibilityState,
    type DisplayColumn,
    getVisibleTableColumns,
} from '~/utils/table-columns';

interface TaskRun {
    id: number;
    fakeid: string;
    type: 'crawl' | 'analyze';
    status: 'pending' | 'running' | 'completed' | 'failed';
    started_at: number;
    finished_at: number | null;
    result: string | null;
    error: string | null;
}

const tasks = ref<TaskRun[]>([]);
const loading = ref(false);
const filterType = ref('');

const tableColumns: DisplayColumn[] = [
    { key: 'id', label: 'ID', required: true },
    { key: 'fakeid', label: '公众号' },
    { key: 'type', label: '类型' },
    { key: 'status', label: '状态' },
    { key: 'started_at', label: '开始时间' },
    { key: 'finished_at', label: '结束时间' },
    { key: 'detail', label: '详情' },
];
const columnVisibility = useLocalStorage<ColumnVisibilityState>(
    'tableColumnVisibility-task-history',
    createColumnVisibilityState(tableColumns)
);
const visibleColumns = computed(() => getVisibleTableColumns(tableColumns, columnVisibility.value));

const typeOptions = [
    { label: '全部', value: '' },
    { label: '爬取', value: 'crawl' },
    { label: '分析', value: 'analyze' },
];

const statusColorMap: Record<string, 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'> = {
    pending: 'warning',
    running: 'info',
    completed: 'success',
    failed: 'error',
};

const statusLabelMap: Record<string, string> = {
    pending: '等待中',
    running: '运行中',
    completed: '已完成',
    failed: '失败',
};

const typeLabelMap: Record<string, string> = {
    crawl: '爬取',
    analyze: '分析',
};

async function loadTasks() {
    loading.value = true;
    try {
        const query: Record<string, string> = { limit: '100' };
        if (filterType.value) query.type = filterType.value;

        const res = await $fetch<{ tasks: TaskRun[] }>('/api/watch/tasks', { query });
        tasks.value = res.tasks;
    } catch (e) {
        console.error('Failed to load tasks:', e);
    } finally {
        loading.value = false;
    }
}

function formatTime(ts: number | null) {
    if (!ts) return '-';
    return new Date(ts * 1000).toLocaleString('zh-CN');
}

function parseResult(result: string | null): string {
    if (!result) return '-';
    try {
        const parsed = JSON.parse(result);
        const newCandidates = parsed.newCandidates ?? parsed.new_candidates;
        if (newCandidates !== undefined) {
            return `新候选: ${newCandidates}`;
        }
        // Legacy format from before curation workflow
        const newArticles = parsed.newArticles ?? parsed.new_articles;
        if (newArticles !== undefined) {
            const newHtml = parsed.newHtml ?? parsed.new_html ?? 0;
            return `新文章: ${newArticles}, HTML: ${newHtml}`;
        }
        if (parsed.analyzed !== undefined) {
            const stoppedDueToQuota = parsed.stoppedDueToQuota ?? parsed.stopped_due_to_quota;
            const suffix = stoppedDueToQuota ? '（因额度停止）' : '';
            return `已分析: ${parsed.analyzed}, 错误: ${parsed.errors || 0}${suffix}`;
        }
        return result;
    } catch {
        return result;
    }
}

watch(filterType, () => loadTasks());
onMounted(() => loadTasks());
</script>

<template>
    <div class="flex min-h-0 flex-1 flex-col">
        <UCard variant="outline" :ui="dashboardTableCardUi">
            <UDashboardToolbar :ui="dashboardToolbarUi">
                <template #left>
                    <span class="text-sm text-muted">类型筛选:</span>
                    <UButton
                        v-for="opt in typeOptions"
                        :key="opt.value"
                        size="sm"
                        color="neutral"
                        :variant="filterType === opt.value ? 'solid' : 'ghost'"
                        @click="filterType = opt.value"
                    >
                        {{ opt.label }}
                    </UButton>
                </template>
                <template #right>
                    <ColumnVisibilityPopover v-model="columnVisibility" :columns="tableColumns" />
                    <UButton
                        icon="i-lucide-refresh-cw"
                        size="sm"
                        color="neutral"
                        variant="ghost"
                        :loading="loading"
                        @click="loadTasks"
                    >
                        刷新
                    </UButton>
                </template>
            </UDashboardToolbar>

            <div class="min-h-0 flex-1 overflow-auto">
                <UTable
                    sticky
                    :columns="visibleColumns"
                    :rows="tasks"
                    :loading="loading"
                    :empty-state="{ icon: 'i-lucide:list-x', label: '暂无任务记录' }"
                >
                    <template #id-data="{ row }">
                        <span class="font-mono text-xs text-muted">{{ row.id }}</span>
                    </template>

                    <template #fakeid-data="{ row }">
                        <span class="font-mono text-xs text-muted">{{ row.fakeid.slice(0, 12) }}...</span>
                    </template>

                    <template #type-data="{ row }">
                        <UBadge :color="row.type === 'crawl' ? 'primary' : 'secondary'" variant="subtle">
                            {{ typeLabelMap[row.type] || row.type }}
                        </UBadge>
                    </template>

                    <template #status-data="{ row }">
                        <UBadge :color="statusColorMap[row.status] || 'neutral'" variant="subtle">
                            {{ statusLabelMap[row.status] || row.status }}
                        </UBadge>
                    </template>

                    <template #started_at-data="{ row }">
                        <span class="font-mono text-xs text-muted">{{ formatTime(row.started_at) }}</span>
                    </template>

                    <template #finished_at-data="{ row }">
                        <span class="font-mono text-xs text-muted">{{ formatTime(row.finished_at) }}</span>
                    </template>

                    <template #detail-data="{ row }">
                        <span v-if="row.error" class="text-xs text-error">{{ row.error }}</span>
                        <span v-else class="text-xs text-muted">{{ parseResult(row.result) }}</span>
                    </template>
                </UTable>
            </div>
        </UCard>
    </div>
</template>
