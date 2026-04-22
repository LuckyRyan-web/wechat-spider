<script setup lang="ts">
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
const completedCount = computed(() => tasks.value.filter(task => task.status === 'completed').length);
const runningCount = computed(() => tasks.value.filter(task => task.status === 'running').length);
const failedCount = computed(() => tasks.value.filter(task => task.status === 'failed').length);

const typeOptions = [
  { label: '全部', value: '' },
  { label: '爬取', value: 'crawl' },
  { label: '分析', value: 'analyze' },
];

const statusColorMap: Record<string, string> = {
  pending: 'yellow',
  running: 'blue',
  completed: 'green',
  failed: 'red',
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
    const newArticles = parsed.newArticles ?? parsed.new_articles;
    const newHtml = parsed.newHtml ?? parsed.new_html;
    if (newArticles !== undefined) {
      return `新文章: ${newArticles}, HTML: ${newHtml || 0}`;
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
  <div>
    <section class="rounded-[28px] border border-slate-200/80 bg-white/95 shadow-[0_18px_45px_rgba(15,23,42,0.05)]">
      <div class="border-b border-slate-200/80 px-5 py-4">
        <div class="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.28em] text-sky-700">Task Timeline</p>
            <h3 class="mt-2 text-lg font-semibold text-slate-950">爬取与分析任务历史</h3>
            <p class="mt-2 text-sm text-slate-500">快速查看最近一次执行的状态、时间区间和结果摘要。</p>
          </div>

          <div class="grid gap-3 sm:grid-cols-3">
            <div class="rounded-2xl border border-slate-200 bg-slate-50/90 px-4 py-3">
              <p class="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">Completed</p>
              <p class="mt-2 text-2xl font-semibold tracking-[-0.04em] text-slate-950">{{ completedCount }}</p>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-slate-50/90 px-4 py-3">
              <p class="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">Running</p>
              <p class="mt-2 text-2xl font-semibold tracking-[-0.04em] text-slate-950">{{ runningCount }}</p>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-slate-50/90 px-4 py-3">
              <p class="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">Failed</p>
              <p class="mt-2 text-2xl font-semibold tracking-[-0.04em] text-slate-950">{{ failedCount }}</p>
            </div>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 px-5 py-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-slate-500">类型筛选:</span>
          <UButton
            v-for="opt in typeOptions"
            :key="opt.value"
            size="xs"
            :variant="filterType === opt.value ? 'solid' : 'ghost'"
            @click="filterType = opt.value"
          >
            {{ opt.label }}
          </UButton>
        </div>
        <div class="flex items-center gap-2">
          <ColumnVisibilityPopover v-model="columnVisibility" :columns="tableColumns" />
          <UButton icon="i-lucide:refresh-cw" size="xs" variant="ghost" :loading="loading" @click="loadTasks">
            刷新
          </UButton>
        </div>
      </div>

      <div class="p-4">
        <UTable
          :columns="visibleColumns"
          :rows="tasks"
          :loading="loading"
          :empty-state="{ icon: 'i-lucide:list-x', label: '暂无任务记录' }"
        >
          <template #id-data="{ row }">
            <span class="font-mono text-xs">{{ row.id }}</span>
          </template>

          <template #fakeid-data="{ row }">
            <span class="font-mono text-xs">{{ row.fakeid.slice(0, 12) }}...</span>
          </template>

          <template #type-data="{ row }">
            <UBadge :color="row.type === 'crawl' ? 'blue' : 'purple'" variant="subtle">
              {{ typeLabelMap[row.type] || row.type }}
            </UBadge>
          </template>

          <template #status-data="{ row }">
            <UBadge :color="statusColorMap[row.status] || 'gray'" variant="subtle">
              {{ statusLabelMap[row.status] || row.status }}
            </UBadge>
          </template>

          <template #started_at-data="{ row }">
            <span class="font-mono text-xs">{{ formatTime(row.started_at) }}</span>
          </template>

          <template #finished_at-data="{ row }">
            <span class="font-mono text-xs">{{ formatTime(row.finished_at) }}</span>
          </template>

          <template #detail-data="{ row }">
            <span v-if="row.error" class="text-xs text-red-500">{{ row.error }}</span>
            <span v-else class="text-xs text-gray-600 dark:text-gray-400">{{ parseResult(row.result) }}</span>
          </template>
        </UTable>
      </div>
    </section>
  </div>
</template>
