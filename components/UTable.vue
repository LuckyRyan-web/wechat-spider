<script setup lang="ts">
import { defu } from 'defu';
import { computed, h, ref, useSlots, watch } from 'vue';
import { dashboardTableUi } from '~/utils/dashboard-ui';
import NuxtUiCheckbox from '../node_modules/@nuxt/ui/dist/runtime/components/Checkbox.vue';
import NuxtUiIcon from '../node_modules/@nuxt/ui/dist/runtime/components/Icon.vue';
import NuxtUiTable from '../node_modules/@nuxt/ui/dist/runtime/components/Table.vue';

defineOptions({
    inheritAttrs: false,
});

interface LegacyColumn {
    key?: string;
    label?: string;
    id?: string;
    accessorKey?: string;
    header?: any;
    [key: string]: any;
}

interface EmptyState {
    icon?: string;
    label?: string;
}

interface Props {
    rows?: Record<string, any>[];
    data?: Record<string, any>[];
    columns?: LegacyColumn[];
    modelValue?: Record<string, any>[];
    by?: string | ((row: Record<string, any>, index: number) => string | number);
    empty?: string;
    emptyState?: EmptyState;
    ui?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
    rows: () => [],
    data: undefined,
    columns: () => [],
    modelValue: () => [],
    by: undefined,
    empty: undefined,
    emptyState: undefined,
    ui: undefined,
});

const emit = defineEmits<{
    'update:modelValue': [value: Record<string, any>[]];
}>();

const slots = useSlots();
const rowSelection = ref<Record<string, boolean>>({});

const tableRows = computed(() => props.data ?? props.rows ?? []);

function resolveRowId(row: Record<string, any>, index: number) {
    if (typeof props.by === 'function') {
        return String(props.by(row, index));
    }

    if (typeof props.by === 'string') {
        const value = row?.[props.by];
        if (value !== undefined && value !== null && value !== '') {
            return String(value);
        }
    }

    return String(index);
}

function resolveModelRowId(row: Record<string, any>) {
    if (typeof props.by === 'function') {
        const index = tableRows.value.findIndex(item => item === row);
        return String(props.by(row, Math.max(index, 0)));
    }

    if (typeof props.by === 'string') {
        const value = row?.[props.by];
        if (value !== undefined && value !== null && value !== '') {
            return String(value);
        }
    }

    const index = tableRows.value.findIndex(item => item === row);
    return String(Math.max(index, 0));
}

function buildSelectionMap(rows: Record<string, any>[]) {
    return rows.reduce<Record<string, boolean>>((state, row) => {
        state[resolveModelRowId(row)] = true;
        return state;
    }, {});
}

function sameSelection(a: Record<string, boolean>, b: Record<string, boolean>) {
    const selectedA = Object.keys(a).filter(key => a[key]);
    const selectedB = Object.keys(b).filter(key => b[key]);

    if (selectedA.length !== selectedB.length) {
        return false;
    }

    return selectedA.every(key => b[key]);
}

watch(
    [tableRows, () => props.modelValue],
    () => {
        const nextSelection = buildSelectionMap(props.modelValue ?? []);
        if (!sameSelection(rowSelection.value, nextSelection)) {
            rowSelection.value = nextSelection;
        }
    },
    { immediate: true, deep: true }
);

watch(
    rowSelection,
    value => {
        const selected = tableRows.value.filter((row, index) => value[resolveRowId(row, index)]);
        const nextSelection = buildSelectionMap(selected);
        const currentSelection = buildSelectionMap(props.modelValue ?? []);

        if (!sameSelection(nextSelection, currentSelection)) {
            emit('update:modelValue', selected);
        }
    },
    { deep: true }
);

const mergedUi = computed(() => defu(props.ui, dashboardTableUi));

function createSelectColumn(column: LegacyColumn) {
    return {
        id: column.id ?? column.key ?? 'select',
        header: ({ table }: { table: any }) =>
            h(NuxtUiCheckbox, {
                modelValue: table.getIsSomePageRowsSelected() ? 'indeterminate' : table.getIsAllPageRowsSelected(),
                disabled: table.getRowModel().rows.length === 0,
                'aria-label': table.getIsAllPageRowsSelected() ? '取消全选当前页' : '全选当前页',
                title: table.getIsAllPageRowsSelected() ? '取消全选当前页' : '全选当前页',
                ui: {
                    root: 'inline-flex',
                    base: 'rounded-md border-muted bg-default shadow-none',
                },
                'onUpdate:modelValue': (value: unknown) => {
                    table.toggleAllPageRowsSelected(Boolean(value));
                },
            }),
        cell: ({ row }: { row: any }) =>
            h(NuxtUiCheckbox, {
                modelValue: row.getIsSelected(),
                'aria-label': row.getIsSelected() ? '取消选择当前行' : '选择当前行',
                ui: {
                    root: 'inline-flex',
                    base: 'rounded-md border-muted bg-default shadow-none',
                },
                'onUpdate:modelValue': (value: unknown) => {
                    row.toggleSelected(Boolean(value));
                },
            }),
        enableSorting: false,
        enableHiding: false,
        meta: {
            class: {
                th: 'w-16',
                td: 'w-16',
            },
        },
    };
}

function normalizeColumn(column: LegacyColumn, index: number) {
    const key = column.id ?? column.key ?? column.accessorKey ?? `column-${index}`;

    if (key === 'select') {
        return createSelectColumn(column);
    }

    if ('header' in column || 'accessorKey' in column) {
        return {
            ...column,
            id: column.id ?? key,
            accessorKey: column.accessorKey ?? key,
        };
    }

    const normalized = {
        ...column,
        id: key,
        accessorKey: key,
        header: column.label ?? key,
    };

    delete normalized.key;
    delete normalized.label;
    return normalized;
}

const normalizedColumns = computed(() => (props.columns ?? []).map((column, index) => normalizeColumn(column, index)));

function hasSlot(name: string) {
    return Boolean(slots[name]);
}

const slotColumnIds = computed(() =>
    normalizedColumns.value
        .map(column => String(column.id ?? column.accessorKey ?? ''))
        .filter(Boolean)
        .filter(id => hasSlot(`${id}-cell`) || hasSlot(`${id}-data`) || hasSlot(`${id}-header`))
);

function toLegacySlotProps(slotProps: Record<string, any>) {
    const row = slotProps?.row?.original ?? slotProps?.row;
    return {
        ...slotProps,
        row,
        index: slotProps?.row?.index,
    };
}

const emptyLabel = computed(() => props.emptyState?.label || props.empty || '暂无数据');
</script>

<template>
    <NuxtUiTable
        v-bind="$attrs"
        v-model:row-selection="rowSelection"
        :data="tableRows"
        :columns="normalizedColumns"
        :empty="emptyLabel"
        :get-row-id="resolveRowId"
        :ui="mergedUi"
    >
        <template v-if="$slots.empty" #empty="slotProps">
            <slot name="empty" v-bind="slotProps" />
        </template>

        <template v-else #empty>
            <div class="flex flex-col items-center gap-2 py-5 text-center">
                <NuxtUiIcon v-if="emptyState?.icon" :name="emptyState.icon" class="size-5 text-muted" />
                <span>{{ emptyLabel }}</span>
            </div>
        </template>

        <template v-for="columnId in slotColumnIds" :key="`${columnId}-header`" #[`${columnId}-header`]="slotProps">
            <slot v-if="$slots[`${columnId}-header`]" :name="`${columnId}-header`" v-bind="slotProps" />
        </template>

        <template v-for="columnId in slotColumnIds" :key="`${columnId}-cell`" #[`${columnId}-cell`]="slotProps">
            <slot v-if="$slots[`${columnId}-cell`]" :name="`${columnId}-cell`" v-bind="slotProps" />
            <slot
                v-else-if="$slots[`${columnId}-data`]"
                :name="`${columnId}-data`"
                v-bind="toLegacySlotProps(slotProps)"
            />
        </template>
    </NuxtUiTable>
</template>
