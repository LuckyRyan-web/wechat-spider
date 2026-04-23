<script setup lang="ts">
import CodeSegment from '~/components/api/CodeSegment.vue';
import { dashboardCardUi } from '~/utils/dashboard-ui';

interface TParam {
    name: string;
    location: string;
    label: string;
    required: boolean;
    default: string;
    type: string;
    remark: string;
}

interface Props {
    index: number;
    name: string;
    description: string;
    url: string;
    method: string;
    params: TParam[];
    responseSample: any;
    remark?: string;
}
defineProps<Props>();

const open = ref(false);

const host = window.location.protocol + '//' + window.location.host;
</script>

<template>
    <UCard variant="outline" :ui="{ ...dashboardCardUi, body: 'space-y-4 p-4 sm:p-5' }">
        <template #header>
            <div class="flex flex-wrap items-center justify-between gap-3">
                <h2 class="flex items-center gap-3 text-base font-semibold text-highlighted">
                    <span>{{ index }}. {{ name }}</span>
                </h2>
                <ApiDebugModal :initial-selected="name" />
            </div>
        </template>

        <div>
            <p class="mb-2 font-semibold text-highlighted">简要描述</p>
            <p class="text-toned">{{ description }}</p>
        </div>
        <div v-if="remark">
            <p class="mb-2 font-semibold text-highlighted">备注:</p>
            <p class="text-error">{{ remark }}</p>
        </div>
        <div>
            <p class="mb-2 font-semibold text-highlighted">请求 URL:</p>
            <p class="rounded-lg border border-muted bg-elevated p-3 font-mono text-sm">
                <span class="text-muted">{{ host }}</span>
                <span class="font-semibold">{{ url }}</span>
            </p>
        </div>
        <div>
            <p class="mb-2 font-semibold text-highlighted">请求方式:</p>
            <p class="w-fit rounded-lg border border-muted bg-elevated p-3 font-mono text-sm">{{ method }}</p>
        </div>
        <div>
            <p class="mb-2 font-semibold text-highlighted">参数:</p>
            <div class="overflow-hidden rounded-lg border border-muted">
                <table class="font-mono">
                    <thead>
                        <tr>
                            <th>参数名</th>
                            <th>参数位置</th>
                            <th>强制</th>
                            <th>默认值</th>
                            <th>类型</th>
                            <th>说明</th>
                            <th>备注</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="p in params" :key="p.name">
                            <td>{{ p.name }}</td>
                            <td>{{ p.location }}</td>
                            <td>{{ p.required ? '是' : '否' }}</td>
                            <td>{{ p.default }}</td>
                            <td>{{ p.type }}</td>
                            <td>{{ p.label }}</td>
                            <td>{{ p.remark }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
        <div>
            <p class="mb-2 flex items-center font-semibold text-highlighted">
                <span class="mr-3">返回示例:</span>
                <UToggle v-model="open" color="primary" on-icon="i-heroicons:eye" off-icon="i-heroicons:eye-slash" />
            </p>
            <CodeSegment v-if="open" :code="responseSample" lang="json" />
        </div>
    </UCard>
</template>

<style scoped>
table {
    width: 100%;
    border-collapse: collapse;
}
th,
td {
    border: 1px solid var(--ui-border-muted);
    padding: 8px;
    text-align: center;
}
thead {
    background-color: var(--ui-bg-elevated);
}
tr:nth-child(even) {
    background-color: color-mix(in oklab, var(--ui-bg-elevated) 55%, transparent);
}
</style>
