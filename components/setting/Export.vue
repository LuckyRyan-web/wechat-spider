<template>
    <UCard variant="outline" :ui="dashboardCardUi">
        <template #header>
            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Export Options</p>
            <h3 class="mt-1 text-base font-semibold text-highlighted">导出选项</h3>
            <p class="mt-1 text-sm text-muted">配置文章的导出选项</p>
        </template>

        <div class="flex flex-col space-y-5">
            <div>
                <p class="mb-2 flex items-center gap-3 text-sm font-medium text-highlighted">
                    <span>导出目录名:</span>
                    <span class="inline-block w-8">
                        <UPopover mode="hover" :content="{ side: 'right' }">
                            <UButton
                                color="neutral"
                                variant="soft"
                                size="sm"
                                trailing-icon="i-heroicons:variable-16-solid"
                            />

                            <template #content>
                                <div class="p-4">
                                    <p class="my-2 font-medium text-highlighted">支持的变量：</p>
                                    <table class="w-full border-collapse border border-muted text-sm">
                                        <tbody>
                                            <tr>
                                                <th class="w-20">变量</th>
                                                <th class="w-32">含义</th>
                                                <th class="w-20">变量</th>
                                                <th class="w-32">含义</th>
                                            </tr>
                                            <tr v-for="(item, idx) in variables" :key="idx">
                                                <td class="text-center">{{ item[0].name }}</td>
                                                <td class="text-center">{{ item[0].description }}</td>
                                                <td class="text-center">{{ item[1].name }}</td>
                                                <td class="text-center">{{ item[1].description }}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </template>
                        </UPopover>
                    </span>
                </p>
                <p class="mb-2 text-sm text-muted">
                    影响 <span class="font-mono">html/txt/markdown/word/pdf</span> 的导出
                </p>
                <UInput
                    placeholder="目录名格式"
                    class="w-full max-w-[600px] font-mono"
                    name="dirname"
                    v-model="preferences.exportConfig.dirname"
                />
            </div>
            <div>
                <p class="mb-2 flex items-center gap-3 text-sm font-medium text-highlighted">
                    <span>目录名最大长度:</span>
                    <span class="text-xs text-muted">(0表示不限制)</span>
                    <UInput
                        class="w-32"
                        placeholder="目录名最大长度"
                        v-model="preferences.exportConfig.maxlength"
                        type="number"
                        min="0"
                    />
                </p>
            </div>
            <div>
                <UCheckbox
                    v-model="preferences.exportConfig.exportExcelIncludeContent"
                    name="exportExcelIncludeContent"
                    label="导出 Excel 中包含文章内容"
                />
            </div>
            <div>
                <UCheckbox
                    v-model="preferences.exportConfig.exportJsonIncludeContent"
                    name="exportJsonIncludeContent"
                    label="导出 JSON 中包含文章内容"
                />
                <UCheckbox
                    v-model="preferences.exportConfig.exportJsonIncludeComments"
                    name="exportJsonIncludeComments"
                    label="导出 JSON 中包含留言数据"
                />
            </div>
            <div>
                <UCheckbox
                    v-model="preferences.exportConfig.exportHtmlIncludeComments"
                    name="exportHtmlIncludeComments"
                    label="导出 HTML 中包含留言数据"
                />
            </div>
        </div>
    </UCard>
</template>

<script setup lang="ts">
import type { Preferences } from '~/types/preferences';
import { dashboardCardUi } from '~/utils/dashboard-ui';

const preferences: Ref<Preferences> = usePreferences() as unknown as Ref<Preferences>;

const _variables = [
    { name: 'account', description: '公众号名称' },
    { name: 'title', description: '文章标题' },
    { name: 'aid', description: '文章id' },
    { name: 'author', description: '作者' },
    { name: 'YYYY', description: '年' },
    { name: 'MM', description: '月' },
    { name: 'DD', description: '日' },
    { name: 'HH', description: '时' },
    { name: 'mm', description: '分' },
];
const variables = Array.from({ length: Math.ceil(_variables.length / 2) }, (_, i) => [
    _variables[i * 2] ?? {},
    _variables[i * 2 + 1] ?? {},
]);
</script>

<style scoped>
table th {
    padding: 0.5rem 0.25rem;
}
table td {
    border: 1px solid var(--ui-border-muted);
    padding: 0.25rem 0.5rem;
}

td:first-child,
th:first-child {
    border-left: none;
}

td:last-child,
th:last-child {
    border-right: none;
}

th {
    border: 1px solid var(--ui-border-muted);
    border-top: none;
    color: var(--ui-text-muted);
}

tr:nth-child(even) {
    background-color: color-mix(in oklab, var(--ui-bg-elevated) 55%, transparent);
}

tr:hover {
    background-color: var(--ui-bg-elevated);
}
</style>
