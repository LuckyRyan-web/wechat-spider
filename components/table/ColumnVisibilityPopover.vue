<script setup lang="ts">
import type { ColumnVisibilityState, DisplayColumn } from '~/utils/table-columns';

interface Props {
    columns: DisplayColumn[];
    modelValue: ColumnVisibilityState;
}

const props = defineProps<Props>();

const emit = defineEmits<{
    'update:modelValue': [value: ColumnVisibilityState];
}>();

function updateColumnVisibility(key: string, value: boolean) {
    const nextState = {
        ...props.modelValue,
        [key]: value,
    };

    emit('update:modelValue', nextState);
}
</script>

<template>
    <UPopover :content="{ side: 'bottom', align: 'end' }">
        <UButton color="neutral" variant="soft" size="sm" icon="i-lucide:columns-3" label="显示字段" />

        <template #content>
            <div class="w-64 space-y-3 p-4">
                <div>
                    <p class="text-sm font-semibold text-highlighted">显示字段</p>
                    <p class="mt-1 text-xs text-muted">勾选后会在表格中显示，对必选字段不允许隐藏。</p>
                </div>

                <div class="space-y-2">
                    <div
                        v-for="column in columns"
                        :key="column.key"
                        class="flex items-center justify-between gap-3 rounded-xl border border-muted bg-default px-3 py-2"
                    >
                        <div class="min-w-0">
                            <p class="truncate text-sm font-medium text-toned">{{ column.label }}</p>
                            <p v-if="column.required" class="text-[11px] text-muted">必选字段</p>
                        </div>

                        <UCheckbox
                            :model-value="column.required ? true : modelValue[column.key] !== false"
                            :disabled="column.required"
                            @update:model-value="value => updateColumnVisibility(column.key, value === true)"
                        />
                    </div>
                </div>
            </div>
        </template>
    </UPopover>
</template>
